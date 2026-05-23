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

async function logWebhookEvent(
  stripeEventId: string,
  eventType: string,
  env: StripeEnv,
  payload: any,
  result: "ok" | "error",
  errorMessage?: string,
  paymentId?: string,
) {
  try {
    await getSupabase().from("webhook_events").insert({
      stripe_event_id: stripeEventId,
      event_type: eventType,
      environment: env,
      payment_id: paymentId ?? null,
      result,
      error_message: errorMessage ?? null,
      payload,
    });
  } catch (e) {
    console.error("Failed to log webhook event:", e);
  }
}

function extractPaymentId(obj: any): string | undefined {
  return obj.metadata?.payment_id ?? obj.payment_intent?.metadata?.payment_id ?? undefined;
}

async function refreshPaymentStatus(paymentId: string) {
  const supa = getSupabase();
  const { data: stages } = await supa.from("payment_stages").select("status").eq("payment_id", paymentId);
  if (!stages?.length) return;
  const allSuccess = stages.every((s: any) => s.status === "succeeded");
  const anyFailed = stages.some((s: any) => s.status === "failed");
  const anySucceeded = stages.some((s: any) => s.status === "succeeded");
  const anyRefunded = stages.some((s: any) => s.status === "refunded");
  let status = "pending";
  if (allSuccess) status = "captured";
  else if (anySucceeded && anyFailed) status = "partially_captured";
  else if (anySucceeded) status = "partially_captured";
  else if (anyFailed) status = "failed";
  if (anyRefunded && !anySucceeded) status = "refunded";
  await supa.from("payments").update({ status, updated_at: new Date().toISOString() }).eq("id", paymentId);
}

async function handleCheckoutCompleted(session: any, env: StripeEnv) {
  const paymentId = session.metadata?.payment_id;
  if (!paymentId) return;
  const supa = getSupabase();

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

  await refreshPaymentStatus(paymentId);
}

async function handlePIFailed(intent: any) {
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "failed",
    stripe_payment_intent_id: intent.id,
    failure_reason: intent.last_payment_error?.message ?? "Payment failed",
    updated_at: new Date().toISOString(),
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
  await refreshPaymentStatus(paymentId);
}

async function handlePISucceeded(intent: any) {
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "succeeded",
    stripe_payment_intent_id: intent.id,
    captured_at: new Date().toISOString(),
    failure_reason: null,
    updated_at: new Date().toISOString(),
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
  await refreshPaymentStatus(paymentId);
}

async function handlePIAuthorized(intent: any) {
  // Pre-authorization (manual capture) — record the intent id but keep the stage as 'processing' until captured.
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "processing",
    stripe_payment_intent_id: intent.id,
    updated_at: new Date().toISOString(),
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
}

async function handlePICanceled(intent: any) {
  const paymentId = intent.metadata?.payment_id;
  const stageNum = intent.metadata?.stage_number;
  if (!paymentId || !stageNum) return;
  await getSupabase().from("payment_stages").update({
    status: "failed",
    stripe_payment_intent_id: intent.id,
    failure_reason: intent.cancellation_reason ?? "Canceled",
    updated_at: new Date().toISOString(),
  }).eq("payment_id", paymentId).eq("stage_number", Number(stageNum));
  await refreshPaymentStatus(paymentId);
}

async function handleChargeRefunded(charge: any) {
  // Locate the stage by payment_intent
  const intentId = charge.payment_intent;
  if (!intentId) return;
  const supa = getSupabase();
  const { data: stage } = await supa.from("payment_stages")
    .select("id, payment_id")
    .eq("stripe_payment_intent_id", intentId)
    .maybeSingle();
  if (!stage) return;
  const refunded = charge.amount_refunded ?? 0;
  const amount = charge.amount ?? 0;
  const fully = refunded >= amount;
  await supa.from("payment_stages").update({
    status: fully ? "refunded" : "partially_refunded",
    failure_reason: fully ? "Refunded" : `Partially refunded ${refunded}/${amount}`,
    updated_at: new Date().toISOString(),
  }).eq("id", stage.id);
  await refreshPaymentStatus(stage.payment_id);
}

// ---------- Membership subscription handlers ----------

async function handleSubscriptionUpsert(sub: any, env: StripeEnv) {
  const userId = sub.metadata?.userId;
  const kind = sub.metadata?.kind;
  if (!userId || kind !== "membership") {
    console.log("[sub] skipped, missing userId or not a membership");
    return;
  }

  const item = sub.items?.data?.[0];
  const priceId = item?.price?.lookup_key
    || item?.price?.metadata?.lovable_external_id
    || item?.price?.id;

  const supa = getSupabase();
  const { data: plan } = await supa
    .from("membership_plans")
    .select("id, key, audience, included_services_per_month, provider_commission_pct")
    .eq("stripe_price_id", priceId)
    .maybeSingle();
  if (!plan) {
    console.error("[sub] plan not found for price", priceId);
    return;
  }

  const periodStart = item?.current_period_start ?? sub.current_period_start;
  const periodEnd = item?.current_period_end ?? sub.current_period_end;
  const periodStartIso = periodStart ? new Date(periodStart * 1000).toISOString() : null;
  const periodEndIso = periodEnd ? new Date(periodEnd * 1000).toISOString() : null;

  const { data: existing } = await supa
    .from("memberships")
    .select("id, status")
    .eq("stripe_subscription_id", sub.id)
    .maybeSingle();

  const wasActive = existing?.status === "active" || existing?.status === "trialing";
  const isActive = sub.status === "active" || sub.status === "trialing";

  const upsertRow: any = {
    user_id: userId,
    plan_id: plan.id,
    price_id: priceId,
    status: sub.status,
    stripe_subscription_id: sub.id,
    stripe_customer_id: sub.customer,
    current_period_start: periodStartIso,
    current_period_end: periodEndIso,
    cancel_at_period_end: sub.cancel_at_period_end || false,
    environment: env,
    started_at: existing ? undefined : new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  Object.keys(upsertRow).forEach((k) => upsertRow[k] === undefined && delete upsertRow[k]);

  const { data: upserted, error: upErr } = await supa
    .from("memberships")
    .upsert(upsertRow, { onConflict: "stripe_subscription_id" })
    .select("id")
    .single();
  if (upErr) {
    console.error("[sub] upsert failed", upErr);
    return;
  }

  // Provider commission override
  if (plan.audience === "proveedor" && plan.provider_commission_pct != null && isActive) {
    await supa.from("providers")
      .update({ commission_pct: plan.provider_commission_pct, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
  }

  // Credits ledger for client plans with included services
  if (plan.audience === "cliente" && (plan.included_services_per_month ?? 0) > 0 && isActive && periodStartIso && periodEndIso) {
    await supa.from("membership_credits").upsert({
      membership_id: upserted.id,
      user_id: userId,
      period_start: periodStartIso,
      period_end: periodEndIso,
      credits_total: plan.included_services_per_month,
    }, { onConflict: "membership_id,period_start" });
  }

  // Welcome notification on first activation
  if (!wasActive && isActive) {
    const isProvider = plan.audience === "proveedor";
    await supa.from("notifications").insert({
      user_id: userId,
      type: isProvider ? "membership_activated_provider" : "membership_activated_client",
      title: "¡Membresía activa!",
      body: isProvider
        ? `Tu plan ${plan.key} está activo. Tu comisión ahora es ${plan.provider_commission_pct}%.`
        : `Tu plan ${plan.key} está activo. Disfruta tus beneficios.`,
    });
  }
}

async function handleSubscriptionDeleted(sub: any, env: StripeEnv) {
  const supa = getSupabase();
  const { data: existing } = await supa
    .from("memberships")
    .select("id, user_id, plan_id")
    .eq("stripe_subscription_id", sub.id)
    .maybeSingle();

  await supa.from("memberships").update({
    status: "canceled",
    cancelled_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("stripe_subscription_id", sub.id).eq("environment", env);

  if (existing) {
    // Revert provider commission to default if this was a provider plan
    const { data: plan } = await supa.from("membership_plans").select("audience").eq("id", existing.plan_id).maybeSingle();
    if (plan?.audience === "proveedor") {
      await supa.from("providers")
        .update({ commission_pct: 15.0, updated_at: new Date().toISOString() })
        .eq("user_id", existing.user_id);
    }
    await supa.from("notifications").insert({
      user_id: existing.user_id,
      type: "membership_ended",
      title: "Tu membresía terminó",
      body: "Tu membresía ya no está activa. Puedes renovarla cuando quieras.",
    });
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const rawEnv = new URL(req.url).searchParams.get("env");
  if (rawEnv !== "sandbox" && rawEnv !== "live") {
    return new Response(JSON.stringify({ received: true, ignored: "invalid env" }), { status: 200 });
  }
  const env: StripeEnv = rawEnv;
  let event: any = null;
  try {
    event = await verifyWebhook(req, env);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Webhook verification failed:", msg);
    return new Response("Webhook error", { status: 400 });
  }

  const paymentId = extractPaymentId(event.data?.object);
  let result: "ok" | "error" = "ok";
  let errorMessage: string | undefined;

  try {
    console.log("[payments-webhook]", env, event.type);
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
      case "payment_intent.amount_capturable_updated":
        await handlePIAuthorized(event.data.object);
        break;
      case "payment_intent.canceled":
        await handlePICanceled(event.data.object);
        break;
      case "charge.refunded":
        await handleChargeRefunded(event.data.object);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleSubscriptionUpsert(event.data.object, env);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object, env);
        break;
      default:
        console.log("Unhandled event:", event.type);
    }
  } catch (e) {
    result = "error";
    errorMessage = e instanceof Error ? e.message : String(e);
    console.error("Webhook processing error:", errorMessage);
  }

  await logWebhookEvent(
    event.id,
    event.type,
    env,
    event,
    result,
    errorMessage,
    paymentId,
  );

  if (result === "error") {
    return new Response(JSON.stringify({ received: false, error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
