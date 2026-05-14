import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Legend,
} from "recharts";
import { format, subDays } from "date-fns";

type Req = {
  id: string;
  status: string;
  service_type: string;
  provider_id: string | null;
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
};
type Provider = { id: string; business_name: string };

const SLA_RESPONSE_MIN = 5; // minutes target for accept
const SLA_COMPLETE_MIN = 60;

export default function AdminAnalytics() {
  const [from, setFrom] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [providerId, setProviderId] = useState<string>("all");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [reqs, setReqs] = useState<Req[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from("providers").select("id,business_name").order("business_name")
      .then(({ data }) => setProviders((data as any) || []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const fromIso = new Date(from + "T00:00:00").toISOString();
    const toIso = new Date(to + "T23:59:59").toISOString();
    let q = supabase.from("service_requests")
      .select("id,status,service_type,provider_id,created_at,accepted_at,completed_at,cancelled_at")
      .gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: true });
    if (providerId !== "all") q = q.eq("provider_id", providerId);
    q.then(({ data }) => { if (!cancelled) { setReqs((data as any) || []); setLoading(false); } });
    return () => { cancelled = true; };
  }, [from, to, providerId]);

  const kpis = useMemo(() => {
    const total = reqs.length;
    const cancelled = reqs.filter(r => r.status === "cancelled" || r.cancelled_at).length;
    const completed = reqs.filter(r => r.status === "completed" || r.completed_at).length;

    const respMins = reqs
      .filter(r => r.accepted_at)
      .map(r => (new Date(r.accepted_at!).getTime() - new Date(r.created_at).getTime()) / 60000);
    const etaMins = reqs
      .filter(r => r.accepted_at && r.completed_at)
      .map(r => (new Date(r.completed_at!).getTime() - new Date(r.accepted_at!).getTime()) / 60000);

    const avg = (xs: number[]) => xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : 0;
    const slaResp = respMins.length ? respMins.filter(m => m <= SLA_RESPONSE_MIN).length / respMins.length : 0;
    const slaComp = etaMins.length ? etaMins.filter(m => m <= SLA_COMPLETE_MIN).length / etaMins.length : 0;

    return {
      total, completed, cancelled,
      cancelRate: total ? cancelled/total : 0,
      avgResponse: avg(respMins),
      avgEta: avg(etaMins),
      slaResp, slaComp,
    };
  }, [reqs]);

  const daily = useMemo(() => {
    const map = new Map<string, { day: string; total: number; completed: number; cancelled: number; resp: number[]; eta: number[] }>();
    reqs.forEach(r => {
      const day = format(new Date(r.created_at), "MM-dd");
      const e = map.get(day) || { day, total: 0, completed: 0, cancelled: 0, resp: [], eta: [] };
      e.total++;
      if (r.status === "completed" || r.completed_at) e.completed++;
      if (r.status === "cancelled" || r.cancelled_at) e.cancelled++;
      if (r.accepted_at) e.resp.push((new Date(r.accepted_at).getTime() - new Date(r.created_at).getTime()) / 60000);
      if (r.accepted_at && r.completed_at) e.eta.push((new Date(r.completed_at).getTime() - new Date(r.accepted_at).getTime()) / 60000);
      map.set(day, e);
    });
    return Array.from(map.values()).map(e => ({
      day: e.day,
      total: e.total,
      completed: e.completed,
      cancelled: e.cancelled,
      response: e.resp.length ? +(e.resp.reduce((a,b)=>a+b,0)/e.resp.length).toFixed(1) : 0,
      eta: e.eta.length ? +(e.eta.reduce((a,b)=>a+b,0)/e.eta.length).toFixed(1) : 0,
    }));
  }, [reqs]);

  const byService = useMemo(() => {
    const map = new Map<string, number>();
    reqs.forEach(r => map.set(r.service_type, (map.get(r.service_type) || 0) + 1));
    return Array.from(map.entries()).map(([service, count]) => ({ service, count }));
  }, [reqs]);

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analítica avanzada</h1>
          <p className="text-sm text-muted-foreground">KPIs operativos, SLA y tendencias por proveedor.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div><Label className="text-xs">Desde</Label><Input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="w-[150px]" /></div>
          <div><Label className="text-xs">Hasta</Label><Input type="date" value={to} onChange={e=>setTo(e.target.value)} className="w-[150px]" /></div>
          <div>
            <Label className="text-xs">Proveedor</Label>
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los proveedores</SelectItem>
                {providers.map(p => <SelectItem key={p.id} value={p.id}>{p.business_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={()=>{ setFrom(format(subDays(new Date(),30),"yyyy-MM-dd")); setTo(format(new Date(),"yyyy-MM-dd")); setProviderId("all"); }}>Reset</Button>
        </div>
      </header>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({length:4}).map((_,i)=><Skeleton key={i} className="h-24" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Kpi label="Solicitudes" value={kpis.total.toString()} sub={`${kpis.completed} completadas`} />
          <Kpi label="Tiempo respuesta" value={`${kpis.avgResponse.toFixed(1)} min`} sub={`SLA ≤${SLA_RESPONSE_MIN}m: ${(kpis.slaResp*100).toFixed(0)}%`} accent={kpis.slaResp >= 0.8 ? "ok" : "warn"} />
          <Kpi label="ETA promedio" value={`${kpis.avgEta.toFixed(1)} min`} sub={`SLA ≤${SLA_COMPLETE_MIN}m: ${(kpis.slaComp*100).toFixed(0)}%`} accent={kpis.slaComp >= 0.8 ? "ok" : "warn"} />
          <Kpi label="Tasa cancelación" value={`${(kpis.cancelRate*100).toFixed(1)}%`} sub={`${kpis.cancelled} canceladas`} accent={kpis.cancelRate <= 0.1 ? "ok" : "warn"} />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Volumen por día</CardTitle></CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                <XAxis dataKey="day" fontSize={11} /><YAxis fontSize={11} />
                <Tooltip /><Legend />
                <Bar dataKey="completed" fill="hsl(var(--primary))" name="Completadas" />
                <Bar dataKey="cancelled" fill="hsl(var(--destructive))" name="Canceladas" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Tiempo respuesta y ETA (min)</CardTitle></CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                <XAxis dataKey="day" fontSize={11} /><YAxis fontSize={11} />
                <Tooltip /><Legend />
                <Line type="monotone" dataKey="response" stroke="hsl(var(--primary))" name="Respuesta" />
                <Line type="monotone" dataKey="eta" stroke="hsl(var(--accent-foreground))" name="ETA" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Servicios por tipo</CardTitle></CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byService}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                <XAxis dataKey="service" fontSize={11} /><YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" name="Solicitudes" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: "ok" | "warn" }) {
  const color = accent === "ok" ? "text-emerald-500" : accent === "warn" ? "text-amber-500" : "text-foreground";
  return (
    <Card><CardContent className="p-4">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tracking-tight ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </CardContent></Card>
  );
}
