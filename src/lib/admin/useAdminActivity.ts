import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ActivityKind =
  | "request_created" | "request_completed" | "request_cancelled"
  | "provider_approved" | "provider_pending" | "payment_succeeded"
  | "payment_failed" | "membership_activated" | "incident_opened";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  detail?: string;
  at: string;
  severity: "info" | "success" | "warning" | "danger";
}

export function useAdminActivity(limit = 40) {
  const [items, setItems] = useState<ActivityItem[]>([]);

  async function loadInitial() {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const [reqs, payments, providers] = await Promise.all([
      supabase.from("service_requests").select("id, service_type, status, created_at, completed_at, cancelled_at")
        .gte("created_at", dayAgo).order("created_at", { ascending: false }).limit(limit),
      supabase.from("payments").select("id, status, total_amount_cents, currency, created_at, service_key")
        .gte("created_at", dayAgo).order("created_at", { ascending: false }).limit(limit),
      supabase.from("providers").select("id, business_name, status, updated_at")
        .gte("updated_at", dayAgo).order("updated_at", { ascending: false }).limit(20),
    ]);
    const merged: ActivityItem[] = [];
    (reqs.data ?? []).forEach((r: any) => {
      merged.push({
        id: `req-${r.id}`, at: r.created_at,
        kind: "request_created", severity: "info",
        title: `Nueva solicitud · ${r.service_type}`,
        detail: `Estado: ${r.status}`,
      });
      if (r.completed_at) merged.push({
        id: `reqc-${r.id}`, at: r.completed_at, kind: "request_completed",
        severity: "success", title: `Servicio completado · ${r.service_type}`,
      });
      if (r.cancelled_at) merged.push({
        id: `reqx-${r.id}`, at: r.cancelled_at, kind: "request_cancelled",
        severity: "warning", title: `Servicio cancelado · ${r.service_type}`,
      });
    });
    (payments.data ?? []).forEach((p: any) => {
      const amt = `$${(p.total_amount_cents / 100).toFixed(0)} ${p.currency}`;
      if (p.status === "succeeded") merged.push({
        id: `pay-${p.id}`, at: p.created_at, kind: "payment_succeeded",
        severity: "success", title: `Pago exitoso · ${amt}`, detail: p.service_key,
      });
      if (p.status === "failed") merged.push({
        id: `payf-${p.id}`, at: p.created_at, kind: "payment_failed",
        severity: "danger", title: `Pago fallido · ${amt}`, detail: p.service_key,
      });
    });
    (providers.data ?? []).forEach((p: any) => {
      if (p.status === "approved") merged.push({
        id: `prov-${p.id}`, at: p.updated_at, kind: "provider_approved",
        severity: "success", title: `Proveedor aprobado`, detail: p.business_name,
      });
    });
    merged.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    setItems(merged.slice(0, limit));
  }

  useEffect(() => {
    loadInitial();
    const ch = supabase
      .channel("admin-activity")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, loadInitial)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, loadInitial)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, loadInitial)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);

  return items;
}
