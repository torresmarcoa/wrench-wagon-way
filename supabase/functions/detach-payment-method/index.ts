import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Body { environment: StripeEnv; paymentMethodId: string }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonErr("Method not allowed", 405);

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return jsonErr("Missing Authorization", 401);
    const { data: { user }, error } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    if (error || !user) return jsonErr("Unauthorized", 401);

    const body = (await req.json()) as Body;
    if (!body.environment || !body.paymentMethodId) return jsonErr("Missing fields", 400);

    // Verify ownership: row must belong to caller
    const { data: row } = await supabase
      .from("payment_methods")
      .select("id, user_id, stripe_payment_method_id")
      .eq("user_id", user.id)
      .eq("environment", body.environment)
      .eq("stripe_payment_method_id", body.paymentMethodId)
      .maybeSingle();
    if (!row) return jsonErr("Payment method not found", 404);

    const stripe = createStripeClient(body.environment);
    try {
      await stripe.paymentMethods.detach(body.paymentMethodId);
    } catch (e) {
      // If already detached on Stripe, continue to remove local row.
      console.warn("detach failed (continuing):", (e as Error).message);
    }

    await supabase.from("payment_methods").delete().eq("id", row.id);

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("detach-payment-method error", e);
    return jsonErr(String((e as Error).message ?? e), 500);
  }
});

function jsonErr(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
