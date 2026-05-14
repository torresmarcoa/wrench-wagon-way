import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, verifyWebhook, createStripeClient } from "../_shared/stripe.ts";

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
  }
  return _supabase;
}

async function handleCheckoutCompleted(session: any, env: StripeEnv) {
  const paymentId = session.metadata?.payment_id;
  if (!paymentId) return;
  const supa = getSupabase();

  // Mark first stage as succeeded with the payment_intent
  if (session.payment_intent) {
    await supa.from("payment_stages")
      .update({
        status: "succeeded",
        stripe_payment_intent_id: session.payment_intent,
        captured_at: new Date().toISOString(),
      })
      .eq("payment_id", paymentId)
      .eq("stage_number", 1);
  }

  // Save the payment method for off-session reuse
  if (session.customer && session.payment_intent) {
    try {
      const stripe = createStripeClient(env);
      const intent = await stripe.paymentIntents.retrieve(session.payment_intent as string);
      const pmId = intent.payment_method as string | null;
      if (pmId) {
        await stripe.paymentMethods.attach(pmId, { customer: session.customer as string }).catch(() => {});
        await stripe.customers.update(session.customer as string, {
          invoice_settings: { default_payment_method: pmId },
        });
        const pm = await stripe.paymentMethods.retrieve(pmId);
        const userId = session.metadata?.userId;
        if (userId && pm.card) {
          await supa.from("payment_methods").upsert({
            user_id: userId,
            stripe_customer_id: session.customer as string,
            stripe_payment_method_id: pmId,
            brand: pm.card.brand,
            last4: pm.card.last4,
            exp_month: pm.card.exp_month,
            exp_year: pm.card.exp_year,
            environment: env,
          }, { onConflict: "user_id,stripe_payment_method_id" });
        }
      }
    } catch (e) {
      console.error("attach pm failed", e);
    }
  }

  // Update payment status
  const { data: stages } = await supa.from("payment_stages").select("status").eq("payment_id", paymentId);
  const allSucceeded = (stages ?? []).every((s: any) => s.status === "succeeded");
  await supa.from("payments").update({ status: allSucceeded ? "captured" : "partially_captured" }).eq("id", paymentId);
}

async function handlePIFailed(intent: any) {
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "failed",
    failure_reason: intent.last_payment_error?.message ?? "Payment failed",
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
}

async function handlePISucceeded(intent: any) {
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "succeeded",
    stripe_payment_intent_id: intent.id,
    captured_at: new Date().toISOString(),
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const rawEnv = new URL(req.url).searchParams.get("env");
  if (rawEnv !== "sandbox" && rawEnv !== "live") {
    return new Response(JSON.stringify({ received: true, ignored: "invalid env" }), { status: 200 });
  }
  const env: StripeEnv = rawEnv;
  try {
    const event = await verifyWebhook(req, env);
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object, env);
        break;
      case "payment_intent.succeeded":
        await handlePISucceeded(event.data.object);
        break;
      case "payment_intent.payment_failed":
        await handlePIFailed(event.data.object);
        break;
      default:
        console.log("Unhandled event:", event.type);
    }
    return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("Webhook error:", e);
    return new Response("Webhook error", { status: 400 });
  }
});
