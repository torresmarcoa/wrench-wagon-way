import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type DailyPoint = { date: string; requests: number; revenue: number };
export type TypePoint = { type: string; count: number };
export type HeatPoint = { day: number; hour: number; value: number };
export type ProviderRank = { id: string; name: string; jobs: number; rating: number };

export function useAdminAnalytics(days = 30) {
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [byType, setByType] = useState<TypePoint[]>([]);
  const [heat, setHeat] = useState<HeatPoint[]>([]);
  const [providers, setProviders] = useState<ProviderRank[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const since = new Date(Date.now() - days * 86400000).toISOString();

      const [reqs, pays, provs] = await Promise.all([
        supabase.from("service_requests")
          .select("id, service_type, status, created_at, provider_id, final_price, quoted_price")
          .gte("created_at", since)
          .limit(5000),
        supabase.from("payments")
          .select("total_amount_cents, status, created_at")
          .gte("created_at", since)
          .eq("status", "succeeded")
          .limit(5000),
        supabase.from("providers")
          .select("id, full_name, rating, total_jobs")
          .order("total_jobs", { ascending: false })
          .limit(10),
      ]);

      if (!alive) return;

      const rows = reqs.data ?? [];
      const pays_ = pays.data ?? [];

      // Daily buckets
      const map = new Map<string, DailyPoint>();
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const k = d.toISOString().slice(0, 10);
        map.set(k, { date: k, requests: 0, revenue: 0 });
      }
      rows.forEach((r: any) => {
        const k = r.created_at.slice(0, 10);
        const p = map.get(k);
        if (p) p.requests += 1;
      });
      pays_.forEach((p: any) => {
        const k = p.created_at.slice(0, 10);
        const e = map.get(k);
        if (e) e.revenue += (p.total_amount_cents ?? 0) / 100;
      });
      setDaily([...map.values()]);

      // Types
      const tmap = new Map<string, number>();
      rows.forEach((r: any) => tmap.set(r.service_type, (tmap.get(r.service_type) ?? 0) + 1));
      setByType([...tmap.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count));

      // Heatmap 7×24
      const hmap: HeatPoint[] = [];
      const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
      rows.forEach((r: any) => {
        const d = new Date(r.created_at);
        grid[d.getDay()][d.getHours()] += 1;
      });
      for (let day = 0; day < 7; day++)
        for (let hour = 0; hour < 24; hour++)
          hmap.push({ day, hour, value: grid[day][hour] });
      setHeat(hmap);

      // Providers
      setProviders((provs.data ?? []).map((p: any) => ({
        id: p.id, name: p.full_name ?? "—", jobs: p.total_jobs ?? 0, rating: Number(p.rating ?? 0),
      })));

      setLoading(false);
    })();
    return () => { alive = false; };
  }, [days]);

  const totals = useMemo(() => ({
    requests: daily.reduce((s, d) => s + d.requests, 0),
    revenue: daily.reduce((s, d) => s + d.revenue, 0),
  }), [daily]);

  return { daily, byType, heat, providers, totals, loading };
}
