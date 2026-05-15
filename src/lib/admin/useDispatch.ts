import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type DispatchRequest = {
  id: string;
  status: string;
  service_type: string;
  client_id: string;
  provider_id: string | null;
  origin_lat: number;
  origin_lng: number;
  origin_address: string | null;
  destination_lat: number | null;
  destination_lng: number | null;
  destination_address: string | null;
  notes: string | null;
  created_at: string;
  accepted_at: string | null;
  quoted_price: number | null;
};

export type DispatchProvider = {
  id: string;
  user_id: string;
  business_name: string;
  type: string;
  current_lat: number | null;
  current_lng: number | null;
  is_online: boolean;
  rating: number | null;
  status: string;
};

export const ACTIVE_STATUSES = ["pending", "accepted", "in_progress", "arriving", "on_site"];

export type StatusFilter = "all" | "pending" | "accepted" | "in_progress" | "emergency";
export type TypeFilter = "all" | string;

export function useDispatchData() {
  const [requests, setRequests] = useState<DispatchRequest[]>([]);
  const [providers, setProviders] = useState<DispatchProvider[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [reqRes, provRes] = await Promise.all([
      supabase
        .from("service_requests")
        .select(
          "id, status, service_type, client_id, provider_id, origin_lat, origin_lng, origin_address, destination_lat, destination_lng, destination_address, notes, created_at, accepted_at, quoted_price"
        )
        .not("status", "in", "(completed,cancelled)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("providers")
        .select("id, user_id, business_name, type, current_lat, current_lng, is_online, rating, status")
        .eq("status", "approved")
        .limit(500),
    ]);
    if (reqRes.error) console.error(reqRes.error);
    if (provRes.error) console.error(provRes.error);
    setRequests((reqRes.data as DispatchRequest[]) ?? []);
    setProviders((provRes.data as DispatchProvider[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-dispatch")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  return { requests, providers, loading, reload: load };
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function useNearbyProviders(req: DispatchRequest | null, providers: DispatchProvider[]) {
  return useMemo(() => {
    if (!req) return [];
    return providers
      .filter((p) => p.current_lat != null && p.current_lng != null)
      .filter((p) => p.type === req.service_type || req.service_type === "librador")
      .map((p) => ({
        ...p,
        distance: distanceKm(
          { lat: req.origin_lat, lng: req.origin_lng },
          { lat: p.current_lat as number, lng: p.current_lng as number }
        ),
      }))
      .sort((a, b) => {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return a.distance - b.distance;
      })
      .slice(0, 12);
  }, [req, providers]);
}

export async function reassignProvider(requestId: string, providerId: string) {
  const { error } = await supabase
    .from("service_requests")
    .update({ provider_id: providerId, status: "accepted", accepted_at: new Date().toISOString() })
    .eq("id", requestId);
  if (error) {
    toast.error("No se pudo asignar: " + error.message);
    return false;
  }
  toast.success("Proveedor asignado");
  return true;
}

export async function updateRequestStatus(requestId: string, status: string) {
  const patch: { status: string; completed_at?: string } = { status };
  if (status === "completed") patch.completed_at = new Date().toISOString();
  const { error } = await supabase
    .from("service_requests")
    .update(patch as never)
    .eq("id", requestId);
  if (error) {
    toast.error("No se pudo cambiar estado: " + error.message);
    return false;
  }
  toast.success("Estado actualizado");
  return true;
}

export async function cancelRequest(requestId: string, reason?: string) {
  const { error } = await supabase
    .from("service_requests")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancelled_by: "admin",
      notes: reason ?? null,
    })
    .eq("id", requestId);
  if (error) {
    toast.error("No se pudo cancelar: " + error.message);
    return false;
  }
  toast.success("Solicitud cancelada");
  return true;
}

export async function escalateToIncident(req: DispatchRequest, severity: "high" | "critical") {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("incidents").insert({
    user_id: req.client_id,
    request_id: req.id,
    kind: "emergency",
    severity,
    status: "open",
    title: `Emergencia · ${req.service_type}`,
    description: `Escalada desde Dispatch por ${auth.user?.email ?? "admin"}`,
    metadata: { service_type: req.service_type, origin: { lat: req.origin_lat, lng: req.origin_lng } },
  });
  if (error) {
    toast.error("No se pudo escalar: " + error.message);
    return false;
  }
  toast.success("Incidente creado");
  return true;
}
