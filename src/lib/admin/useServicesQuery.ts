import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ServiceRow {
  id: string;
  service_type: string;
  status: string;
  client_id: string;
  client_name?: string | null;
  client_phone?: string | null;
  provider_id?: string | null;
  provider_name?: string | null;
  origin_address?: string | null;
  destination_address?: string | null;
  origin_lat?: number | null;
  origin_lng?: number | null;
  destination_lat?: number | null;
  destination_lng?: number | null;
  quoted_price?: number | null;
  final_price?: number | null;
  payment_method: string;
  created_at: string;
  accepted_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  estimated_distance_km?: number | null;
  notes?: string | null;
  payment_id?: string | null;
}

export type ServicesFilters = {
  status?: string[];
  type?: string[];
  paymentMethod?: string[];
  search?: string;
  range?: "1d" | "7d" | "30d" | "all";
};

const RANGE_MS: Record<NonNullable<ServicesFilters["range"]>, number | null> = {
  "1d": 24 * 3600_000,
  "7d": 7 * 24 * 3600_000,
  "30d": 30 * 24 * 3600_000,
  all: null,
};

export function useServicesQuery(filters: ServicesFilters = {}, page = 0, pageSize = 25) {
  const [rows, setRows] = useState<ServiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const key = JSON.stringify({ filters, page, pageSize });

  async function load() {
    setLoading(true);
    let query = supabase
      .from("service_requests")
      .select(
        "id, service_type, status, client_id, provider_id, origin_address, destination_address, origin_lat, origin_lng, destination_lat, destination_lng, quoted_price, final_price, payment_method, created_at, accepted_at, completed_at, cancelled_at, estimated_distance_km, notes, payment_id",
        { count: "exact" },
      )
      .order("created_at", { ascending: false });

    if (filters.status?.length) query = query.in("status", filters.status as any);
    if (filters.type?.length) query = query.in("service_type", filters.type as any);
    if (filters.paymentMethod?.length) query = query.in("payment_method", filters.paymentMethod as any);
    if (filters.range && RANGE_MS[filters.range]) {
      const since = new Date(Date.now() - (RANGE_MS[filters.range] as number)).toISOString();
      query = query.gte("created_at", since);
    }
    if (filters.search?.trim()) {
      const term = filters.search.trim();
      query = query.or(`id.ilike.%${term}%,origin_address.ilike.%${term}%,destination_address.ilike.%${term}%,notes.ilike.%${term}%`);
    }

    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);
    if (error) {
      console.error("services query", error);
      setRows([]); setTotal(0); setLoading(false);
      return;
    }

    // Enrich with provider names + client profiles in 2 batched queries.
    const provIds = Array.from(new Set((data ?? []).map((r: any) => r.provider_id).filter(Boolean)));
    const clientIds = Array.from(new Set((data ?? []).map((r: any) => r.client_id).filter(Boolean)));
    const [provs, profs] = await Promise.all([
      provIds.length
        ? supabase.from("providers").select("id, business_name").in("id", provIds)
        : Promise.resolve({ data: [] as any[] }),
      clientIds.length
        ? supabase.from("profiles").select("id, full_name, phone").in("id", clientIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const provMap = new Map((provs.data ?? []).map((p: any) => [p.id, p.business_name]));
    const profMap = new Map((profs.data ?? []).map((p: any) => [p.id, p]));

    setRows((data ?? []).map((r: any) => ({
      ...r,
      provider_name: r.provider_id ? provMap.get(r.provider_id) ?? null : null,
      client_name: profMap.get(r.client_id)?.full_name ?? null,
      client_phone: profMap.get(r.client_id)?.phone ?? null,
    })));
    setTotal(count ?? 0);
    setLoading(false);
  }

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`admin-services-${page}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { rows, total, loading, pageCount, reload: load };
}

/** ETA estimate in minutes since request was created — used in the table. */
export function computeEta(r: ServiceRow): number | null {
  if (r.status === "completed" || r.status === "cancelled") return null;
  if (r.accepted_at) {
    // Provider accepted; ETA is approx distance / 40km/h
    const km = r.estimated_distance_km ?? 0;
    if (km > 0) return Math.max(2, Math.round((km / 40) * 60));
  }
  return null;
}
