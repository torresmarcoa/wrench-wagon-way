import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, computeStages, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface RequestBody {
  serviceKey: string;        // e.g. 'librador_crucero'
  requestId?: string;        // service_requests.id
  providerId?: string;       // providers.id (optional, may be assigned later)
  returnUrl: string;
  environment: StripeEnv;
  // Optional override of computed price (for grúa quotes etc.)
  overrideAmountCents?: number;
}

async function resolveOrCreateCustomer(stripe: ReturnType<typeof createStripeClient>, options: { email?: string; userId: string }): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error("Invalid userId");
  // Try search (requires search index, may not be available on new accounts)
  try {
    const found = await stripe.customers.search({ query: `metadata['userId']:'${options.userId}'`, limit: 1 });
    if (found?.data?.length) return found.data[0].id;
  } catch (e) {
    console.warn("customers.search unavailable, falling back to list", (e as Error).message);
  }
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing?.data?.length) {
      const c = existing.data[0];
      if (c.metadata?.userId !== options.userId) {
        await stripe.customers.update(c.id, { metadata: { ...c.metadata, userId: options.userId } });
      }
      return c.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    metadata: { userId: options.userId },
  });
  return created.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Missing Authorization", 401);
    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authErr || !user) return jsonError("Unauthorized", 401);

    const body = (await req.json()) as RequestBody;
    if (!body.serviceKey || !body.returnUrl || !body.environment) return jsonError("Missing fields", 400);

    // Load profile (client_type, stripe_customer_id)
    const { data: profile } = await supabase
      .from("profiles")
      .select("client_type, stripe_customer_id")
      .eq("id", user.id)
      .maybeSingle();
    const clientType = (profile?.client_type ?? "persona_fisica") as "persona_fisica" | "persona_moral";

    // Load price config
    const { data: pricing } = await supabase
      .from("pricing_config")
      .select("base_price_cents, currency, description")
      .eq("service_key", body.serviceKey)
      .eq("active", true)
      .maybeSingle();
    if (!pricing) return jsonError("Service not configured", 400);

    let baseCents = body.overrideAmountCents ?? pricing.base_price_cents;

    // Apply discount rules for client_type
    const { data: discounts } = await supabase
      .from("discount_rules")
      .select("discount_pct")
      .eq("active", true)
      .eq("applies_to", "client_type")
      .eq("client_type", clientType);
    const totalDiscountPct = (discounts ?? []).reduce((s, d) => s + Number(d.discount_pct), 0);
    const discountCents = Math.floor((baseCents * totalDiscountPct) / 100);
    const totalCents = baseCents - discountCents;

    // Provider commission
    let commissionPct = 15.0;
    if (body.providerId) {
      const { data: provider } = await supabase
        .from("providers")
        .select("commission_pct")
        .eq("id", body.providerId)
        .maybeSingle();
      if (provider) commissionPct = Number(provider.commission_pct);
    }
    const commissionCents = Math.floor((totalCents * commissionPct) / 100);

    // Stripe customer
    const stripe = createStripeClient(body.environment);
    const customerId = await resolveOrCreateCustomer(stripe, { email: user.email ?? undefined, userId: user.id });

    if (profile?.stripe_customer_id !== customerId) {
      await supabase.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
    }

    // Create payment row
    const { data: paymentRow, error: pErr } = await supabase.from("payments").insert({
      client_id: user.id,
      provider_id: body.providerId ?? null,
      request_id: body.requestId ?? null,
      service_key: body.serviceKey,
      client_type: clientType,
      total_amount_cents: totalCents,
      discount_cents: discountCents,
      commission_pct: commissionPct,
      commission_cents: commissionCents,
      currency: pricing.currency,
      status: "pending",
      stripe_customer_id: customerId,
      environment: body.environment,
    }).select("id").single();
    if (pErr || !paymentRow) return jsonError("Failed to create payment: " + pErr?.message, 500);

    // Create stages
    const stages = computeStages(totalCents, clientType);
    const stageRows = stages.map((s) => ({
      payment_id: paymentRow.id,
      stage_number: s.number,
      stage_label: s.label,
      amount_cents: s.amount,
      trigger_event: s.trigger,
      status: "pending",
    }));
    await supabase.from("payment_stages").insert(stageRows);

    if (body.requestId) {
      await supabase.from("service_requests").update({ payment_id: paymentRow.id }).eq("id", body.requestId);
    }

    // Embedded Checkout: payment mode for the FIRST stage, save card for off-session future stages.
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded_page",
      customer: customerId,
      return_url: body.returnUrl,
      payment_intent_data: {
        setup_future_usage: "off_session",
        metadata: {
          payment_id: paymentRow.id,
          stage_number: "1",
          userId: user.id,
        },
      },
      line_items: [{
        price_data: {
          currency: pricing.currency.toLowerCase(),
          product_data: { name: `${pricing.description} — Etapa 1 de ${stages.length}` },
          unit_amount: stages[0].amount,
        },
        quantity: 1,
      }],
      metadata: {
        payment_id: paymentRow.id,
        userId: user.id,
        service_key: body.serviceKey,
      },
    });

    return new Response(JSON.stringify({ clientSecret: session.client_secret, paymentId: paymentRow.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("create-service-checkout error", e);
    return jsonError(String((e as Error).message ?? e), 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
