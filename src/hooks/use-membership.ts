import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment } from "@/lib/stripe";
import { useAuth } from "@/contexts/AuthContext";

export interface MembershipRow {
  id: string;
  user_id: string;
  plan_id: string;
  price_id: string | null;
  status: string;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  environment: string;
  started_at: string;
}

export interface PlanRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  audience: "cliente" | "proveedor";
  included_services_per_month: number;
  provider_commission_pct: number | null;
  tier: number;
  stripe_price_id: string;
  benefits: string[];
  active: boolean;
}

export function useMembership() {
  const { user } = useAuth();
  const [membership, setMembership] = useState<MembershipRow | null>(null);
  const [plan, setPlan] = useState<PlanRow | null>(null);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!user) {
      setMembership(null); setPlan(null); setLoading(false); return;
    }
    setLoading(true);
    const env = getStripeEnvironment();
    const { data } = await supabase
      .from("memberships")
      .select("*")
      .eq("user_id", user.id)
      .eq("environment", env)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setMembership(data as any);
    if (data?.plan_id) {
      const { data: p } = await supabase.from("membership_plans").select("*").eq("id", data.plan_id).maybeSingle();
      setPlan(p as any);
    } else {
      setPlan(null);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { refetch(); }, [refetch]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`memberships:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "memberships", filter: `user_id=eq.${user.id}` }, () => refetch())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, refetch]);

  const isActive = !!membership && (
    (["active", "trialing", "past_due"].includes(membership.status) && (!membership.current_period_end || new Date(membership.current_period_end) > new Date()))
    || (membership.status === "canceled" && membership.current_period_end && new Date(membership.current_period_end) > new Date())
  );

  return { membership, plan, loading, isActive, refetch };
}

export async function listPlans(audience: "cliente" | "proveedor"): Promise<PlanRow[]> {
  const { data } = await supabase
    .from("membership_plans")
    .select("*")
    .eq("audience", audience)
    .eq("active", true)
    .order("tier");
  return (data ?? []) as any;
}
