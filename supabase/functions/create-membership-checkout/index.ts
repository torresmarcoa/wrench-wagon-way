import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Body {
  priceId: string;
  returnUrl: string;
  environment: StripeEnv;
}

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  opts: { email?: string; userId: string },
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(opts.userId)) throw new Error("Invalid userId");
  try {
    const found = await stripe.customers.search({
      query: `metadata['userId']:'${opts.userId}'`,
      limit: 1,
    });
    if (found?.data?.length) return found.data[0].id;
  } catch (_) { /* search may be unavailable */ }
  if (opts.email) {
    const list = await stripe.customers.list({ email: opts.email, limit: 1 });
    if (list.data.length) {
      const c = list.data[0];
      if (c.metadata?.userId !== opts.userId) {
        await stripe.customers.update(c.id, { metadata: { ...c.metadata, userId: opts.userId } });
      }
      return c.id;
    }
  }
  const created = await stripe.customers.create({
    ...(opts.email && { email: opts.email }),
    metadata: { userId: opts.userId },
  });
  return created.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonErr("Missing Authorization", 401);
    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authErr || !user) return jsonErr("Unauthorized", 401);

    const body = (await req.json()) as Body;
    if (!body.priceId || !body.returnUrl || !body.environment) return jsonErr("Missing fields", 400);
    if (!/^[a-zA-Z0-9_]+$/.test(body.priceId)) return jsonErr("Invalid priceId", 400);

    // Validate priceId belongs to a known plan
    const { data: plan } = await supabase
      .from("membership_plans")
      .select("id, key, audience")
      .eq("stripe_price_id", body.priceId)
      .eq("active", true)
      .maybeSingle();
    if (!plan) return jsonErr("Plan not found", 404);

    const stripe = createStripeClient(body.environment);
    const prices = await stripe.prices.list({ lookup_keys: [body.priceId], limit: 1 });
    if (!prices.data.length) return jsonErr("Stripe price not found", 404);
    const stripePrice = prices.data[0];

    const customerId = await resolveOrCreateCustomer(stripe, {
      email: user.email ?? undefined,
      userId: user.id,
    });

    // Update profile with stripe_customer_id if needed
    await supabase.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ui_mode: "embedded_page",
      customer: customerId,
      return_url: body.returnUrl,
      line_items: [{ price: stripePrice.id, quantity: 1 }],
      metadata: {
        userId: user.id,
        plan_key: plan.key,
        kind: "membership",
      },
      subscription_data: {
        metadata: {
          userId: user.id,
          plan_key: plan.key,
          kind: "membership",
        },
      },
    });

    return new Response(JSON.stringify({ clientSecret: session.client_secret }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("create-membership-checkout error", e);
    return jsonErr(String((e as Error).message ?? e), 500);
  }
});

function jsonErr(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
