import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AdminAlert {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  detail?: string;
  href?: string;
  count?: number;
}

export function useAdminAlerts() {
  const [alerts, setAlerts] = useState<AdminAlert[]>([]);

  async function load() {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const [pendingProv, failedPay, openInc, webhookFails, activeEmerg] = await Promise.all([
      supabase.from("providers").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("payments").select("id", { count: "exact", head: true })
        .eq("status", "failed").gte("created_at", dayAgo),
      supabase.from("incidents").select("id", { count: "exact", head: true })
        .eq("status", "open").in("severity", ["high", "critical"]),
      supabase.from("webhook_events").select("id", { count: "exact", head: true })
        .neq("result", "ok").gte("created_at", dayAgo),
      supabase.from("service_requests").select("id", { count: "exact", head: true })
        .eq("service_type", "ambulancia").eq("status", "pending"),
    ]);

    const next: AdminAlert[] = [];
    if ((activeEmerg.count ?? 0) > 0) next.push({
      id: "emerg", severity: "critical",
      title: "Emergencias activas sin asignar",
      detail: "Despachar ambulancia inmediatamente",
      href: "/admin/dispatch", count: activeEmerg.count ?? 0,
    });
    if ((failedPay.count ?? 0) > 0) next.push({
      id: "pay-fail", severity: "critical",
      title: "Pagos fallidos en 24 h",
      href: "/admin/pagos", count: failedPay.count ?? 0,
    });
    if ((webhookFails.count ?? 0) > 0) next.push({
      id: "wh-fail", severity: "warning",
      title: "Webhooks con error",
      href: "/admin/webhooks", count: webhookFails.count ?? 0,
    });
    if ((pendingProv.count ?? 0) > 0) next.push({
      id: "prov-pending", severity: "warning",
      title: "Proveedores pendientes de revisión",
      href: "/admin/proveedores", count: pendingProv.count ?? 0,
    });
    if ((openInc.count ?? 0) > 0) next.push({
      id: "inc", severity: "warning",
      title: "Incidentes de soporte críticos",
      href: "/admin/soporte", count: openInc.count ?? 0,
    });
    setAlerts(next);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    const channelName = `admin-alerts-${Math.random().toString(36).slice(2)}`;
    const ch = supabase
      .channel(channelName)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, load)
      .subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, []);

  return alerts;
}
