import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

interface Body {
  stageId: string;
  environment: StripeEnv;
  reason?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return j("Missing Authorization", 401);
    const { data: { user } } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return j("Unauthorized", 401);

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const isAdmin = (roles ?? []).some((r) => r.role === "admin" || r.role === "super_admin");
    if (!isAdmin) return j("Forbidden", 403);

    const body = (await req.json()) as Body;
    const { data: stage } = await supabase
      .from("payment_stages").select("*").eq("id", body.stageId).maybeSingle();
    if (!stage) return j("Stage not found", 404);

    const stripe = createStripeClient(body.environment);
    if (stage.status === "succeeded" && stage.stripe_payment_intent_id) {
      await stripe.refunds.create({
        payment_intent: stage.stripe_payment_intent_id,
        reason: "requested_by_customer",
      });
      await supabase.from("payment_stages").update({ status: "refunded", failure_reason: body.reason ?? null }).eq("id", stage.id);
    } else if (stage.status === "pending") {
      await supabase.from("payment_stages").update({ status: "skipped", failure_reason: body.reason ?? null }).eq("id", stage.id);
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return j(String((e as Error).message ?? e), 500);
  }
});

function j(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
