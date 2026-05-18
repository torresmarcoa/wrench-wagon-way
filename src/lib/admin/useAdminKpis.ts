import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AdminKpis {
  activeServices: number;
  pendingServices: number;
  providersOnline: number;
  emergencies: number;
  completedToday: number;
  pendingProviders: number;
  failedPayments24h: number;
  membershipRevenueMtd: number;
  activeMemberships: number;
  avgEtaMin: number | null;
  openIncidents: number;
}

type PaymentSumRow = { total_amount_cents: number | null };
type EtaSampleRow = { created_at: string; accepted_at: string | null };

const ZERO: AdminKpis = {
  activeServices: 0,
  pendingServices: 0,
  providersOnline: 0,
  emergencies: 0,
  completedToday: 0,
  pendingProviders: 0,
  failedPayments24h: 0,
  membershipRevenueMtd: 0,
  activeMemberships: 0,
  avgEtaMin: null,
  openIncidents: 0,
};

export function useAdminKpis(refreshMs = 20000) {
  const [data, setData] = useState<AdminKpis>(ZERO);
  const [loading, setLoading] = useState(true);

  async function load() {
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);

    const [
      activeServices,
      pendingServices,
      providersOnline,
      emergencies,
      completedToday,
      pendingProviders,
      failedPayments24h,
      memberships,
      activeMemberships,
      openIncidents,
      etaSample,
    ] = await Promise.all([
      supabase.from("service_requests").select("id", { count: "exact", head: true })
        .not("status", "in", "(pending,completed,cancelled)"),
      supabase.from("service_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("providers").select("id", { count: "exact", head: true }).eq("is_online", true),
      supabase.from("service_requests").select("id", { count: "exact", head: true })
        .in("status", ["pending"]).eq("service_type", "ambulancia"),
      supabase.from("service_requests").select("id", { count: "exact", head: true })
        .eq("status", "completed").gte("completed_at", todayStart.toISOString()),
      supabase.from("providers").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("payments").select("id", { count: "exact", head: true })
        .eq("status", "failed").gte("created_at", dayAgo.toISOString()),
      supabase.from("payments").select("total_amount_cents")
        .eq("status", "succeeded")
        .gte("created_at", monthStart.toISOString())
        .limit(1000),
      supabase.from("memberships").select("id", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("incidents").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("service_requests").select("created_at, accepted_at")
        .not("accepted_at", "is", null)
        .gte("created_at", dayAgo.toISOString())
        .limit(200),
    ]);

    const revenue = ((memberships.data ?? []) as PaymentSumRow[]).reduce((s, p) => s + (p.total_amount_cents || 0), 0);
    const etas = ((etaSample.data ?? []) as EtaSampleRow[]).map((r) => {
      if (!r.accepted_at) return null;
      return (new Date(r.accepted_at).getTime() - new Date(r.created_at).getTime()) / 60000;
    }).filter((v): v is number => v !== null && v >= 0 && v < 120);
    const avgEta = etas.length ? etas.reduce((a, b) => a + b, 0) / etas.length : null;

    setData({
      activeServices: activeServices.count ?? 0,
      pendingServices: pendingServices.count ?? 0,
      providersOnline: providersOnline.count ?? 0,
      emergencies: emergencies.count ?? 0,
      completedToday: completedToday.count ?? 0,
      pendingProviders: pendingProviders.count ?? 0,
      failedPayments24h: failedPayments24h.count ?? 0,
      membershipRevenueMtd: revenue,
      activeMemberships: activeMemberships.count ?? 0,
      avgEtaMin: avgEta,
      openIncidents: openIncidents.count ?? 0,
    });
    setLoading(false);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, refreshMs);
    const ch = supabase
      .channel("admin-kpis")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, load)
      .subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, [refreshMs]);

  return { data, loading, reload: load };
}
