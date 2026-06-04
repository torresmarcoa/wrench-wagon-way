import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Body { environment: StripeEnv }

async function resolveCustomerId(userId: string, env: StripeEnv): Promise<string | null> {
  const { data: m } = await supabase
    .from("memberships")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .eq("environment", env)
    .not("stripe_customer_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (m?.stripe_customer_id) return m.stripe_customer_id as string;
  const { data: p } = await supabase.from("profiles").select("stripe_customer_id").eq("id", userId).maybeSingle();
  return (p as any)?.stripe_customer_id ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonErr("Method not allowed", 405);

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return jsonErr("Missing Authorization", 401);
    const { data: { user }, error } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    if (error || !user) return jsonErr("Unauthorized", 401);

    const body = (await req.json()) as Body;
    if (!body.environment) return jsonErr("Missing environment", 400);

    const customerId = await resolveCustomerId(user.id, body.environment);
    if (!customerId) {
      // No customer yet -> return empty (and clear stale local rows for this env)
      await supabase.from("payment_methods").delete().eq("user_id", user.id).eq("environment", body.environment);
      return ok({ methods: [] });
    }

    const stripe = createStripeClient(body.environment);
    const [pmList, customer] = await Promise.all([
      stripe.paymentMethods.list({ customer: customerId, type: "card", limit: 50 }),
      stripe.customers.retrieve(customerId),
    ]);
    const defaultPm = (customer as any)?.invoice_settings?.default_payment_method as string | null | undefined;

    // Build upsert payload
    const rows = (pmList?.data ?? []).map((pm) => ({
      user_id: user.id,
      environment: body.environment,
      stripe_customer_id: customerId,
      stripe_payment_method_id: pm.id,
      brand: pm.card?.brand ?? null,
      last4: pm.card?.last4 ?? null,
      exp_month: pm.card?.exp_month ?? null,
      exp_year: pm.card?.exp_year ?? null,
      is_default: defaultPm ? pm.id === defaultPm : false,
    }));

    // Replace local rows for this user/env to keep in sync
    await supabase.from("payment_methods").delete().eq("user_id", user.id).eq("environment", body.environment);
    if (rows.length > 0) {
      await supabase.from("payment_methods").insert(rows);
    }

    return ok({ methods: rows });
  } catch (e) {
    console.error("sync-payment-methods error", e);
    return jsonErr(String((e as Error).message ?? e), 500);
  }
});

function ok(data: unknown) {
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function jsonErr(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
