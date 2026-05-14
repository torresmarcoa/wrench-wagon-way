import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Body {
  paymentId: string;
  triggerEvent: string; // matches stage.trigger_event
  environment: StripeEnv;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Missing Authorization", 401);
    const { data: { user } } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return jsonError("Unauthorized", 401);

    const body = (await req.json()) as Body;
    if (!body.paymentId || !body.triggerEvent || !body.environment) return jsonError("Missing fields", 400);

    // Authorization: caller must be admin/super_admin OR the assigned provider's user
    const { data: payment } = await supabase
      .from("payments")
      .select("id, client_id, provider_id, stripe_customer_id, currency, environment, status")
      .eq("id", body.paymentId)
      .maybeSingle();
    if (!payment) return jsonError("Payment not found", 404);

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const isAdmin = (roles ?? []).some((r) => r.role === "admin" || r.role === "super_admin");
    let allowed = isAdmin;
    if (!allowed && payment.provider_id) {
      const { data: prov } = await supabase
        .from("providers").select("user_id").eq("id", payment.provider_id).maybeSingle();
      allowed = prov?.user_id === user.id;
    }
    if (!allowed) return jsonError("Forbidden", 403);

    // Find pending stage with matching trigger
    const { data: stage } = await supabase
      .from("payment_stages")
      .select("*")
      .eq("payment_id", body.paymentId)
      .eq("trigger_event", body.triggerEvent)
      .eq("status", "pending")
      .order("stage_number")
      .limit(1)
      .maybeSingle();
    if (!stage) {
      // Not an error: this client_type may simply not have a stage for this trigger
      // (e.g. persona_fisica only has service_confirmed + service_completed).
      return new Response(JSON.stringify({ ok: true, skipped: true, reason: "no_matching_stage" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase.from("payment_stages").update({ status: "processing" }).eq("id", stage.id);

    const stripe = createStripeClient(body.environment);
    // Find default payment method on customer
    const customer = await stripe.customers.retrieve(payment.stripe_customer_id!);
    const defaultPm = (customer as any)?.invoice_settings?.default_payment_method
      || (await stripe.paymentMethods.list({ customer: payment.stripe_customer_id!, type: "card", limit: 1 })).data[0]?.id;
    if (!defaultPm) {
      await supabase.from("payment_stages").update({ status: "failed", failure_reason: "No payment method on file" }).eq("id", stage.id);
      return jsonError("No saved payment method", 400);
    }

    try {
      const intent = await stripe.paymentIntents.create({
        amount: stage.amount_cents,
        currency: payment.currency.toLowerCase(),
        customer: payment.stripe_customer_id!,
        payment_method: typeof defaultPm === "string" ? defaultPm : (defaultPm as any).id,
        off_session: true,
        confirm: true,
        metadata: {
          payment_id: payment.id,
          stage_number: String(stage.stage_number),
        },
      });

      await supabase.from("payment_stages").update({
        status: intent.status === "succeeded" ? "succeeded" : "processing",
        stripe_payment_intent_id: intent.id,
        captured_at: intent.status === "succeeded" ? new Date().toISOString() : null,
      }).eq("id", stage.id);

      // Recompute payment status
      await refreshPaymentStatus(payment.id);

      return new Response(JSON.stringify({ ok: true, status: intent.status }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err: any) {
      await supabase.from("payment_stages").update({
        status: "failed",
        failure_reason: err.message ?? String(err),
      }).eq("id", stage.id);
      await refreshPaymentStatus(payment.id);
      return jsonError(err.message ?? "Capture failed", 402);
    }
  } catch (e) {
    console.error("capture-payment-stage error", e);
    return jsonError(String((e as Error).message ?? e), 500);
  }
});

async function refreshPaymentStatus(paymentId: string) {
  const { data: stages } = await supabase.from("payment_stages").select("status").eq("payment_id", paymentId);
  if (!stages?.length) return;
  const allSuccess = stages.every((s) => s.status === "succeeded");
  const anyFailed = stages.some((s) => s.status === "failed");
  const anySucceeded = stages.some((s) => s.status === "succeeded");
  let status = "pending";
  if (allSuccess) status = "captured";
  else if (anyFailed && anySucceeded) status = "partially_captured";
  else if (anySucceeded) status = "partially_captured";
  else if (anyFailed) status = "failed";
  await supabase.from("payments").update({ status }).eq("id", paymentId);
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
