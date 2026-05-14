import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageMeta } from "@/components/PageMeta";
import { LiveMap } from "@/components/LiveMap";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock,
  CreditCard, Crown, Download, Maximize2, Minimize2, Radio, RefreshCw, Star,
  Truck, UserPlus, Users, Wallet, Webhook, XCircle, Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { REQUEST_STATUS_LABEL } from "@/lib/services";
import { formatMoney } from "@/lib/stripe";
import { format, subDays, startOfDay, startOfMonth, addDays } from "date-fns";
import { es } from "date-fns/locale";
import {
  Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, CartesianGrid, Line, LineChart,
} from "recharts";

type RangeKey = "today" | "7d" | "30d";

const SLA_RESPONSE_MIN = 5;
const RISK_PENDING_MIN = 10;
const UNASSIGNED_TICKET_MIN = 30;

const SERVICE_COLORS = ["hsl(258 88% 66%)", "hsl(160 84% 50%)", "hsl(28 92% 60%)", "hsl(199 90% 55%)", "hsl(340 82% 60%)"];

export default function AdminDashboard() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [presentation, setPresentation] = useState(false);
  const [now, setNow] = useState(new Date());
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [loading, setLoading] = useState(true);

  // Datasets
  const [reqs, setReqs] = useState<any[]>([]);
  const [provs, setProvs] = useState<any[]>([]);
  const [providerMap, setProviderMap] = useState<Record<string, any>>({});
  const [payments, setPayments] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [mems, setMems] = useState<any[]>([]);
  const [memsExpiring, setMemsExpiring] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [ratings, setRatings] = useState<any[]>([]);
  const [newProfiles, setNewProfiles] = useState<{ today: number; week: number }>({ today: 0, week: 0 });
  const [revSeries7d, setRevSeries7d] = useState<{ d: string; v: number }[]>([]);

  const rangeStart = useMemo(() => {
    const t = startOfDay(new Date());
    if (range === "today") return t;
    if (range === "7d") return subDays(t, 6);
    return subDays(t, 29);
  }, [range]);

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(new Date()), 30_000);
    const ch = supabase.channel("admin-exec-v2")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "webhook_events" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, load)
      .subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  async function load() {
    const todayStart = startOfDay(new Date());
    const weekStart = subDays(todayStart, 6);
    const monthStart = startOfMonth(new Date());
    const prevMonthStart = startOfMonth(subDays(monthStart, 1));
    const start7d = subDays(todayStart, 6);
    const sevenDaysOut = addDays(todayStart, 7);

    const fetchStart = range === "today" ? todayStart : range === "7d" ? start7d : subDays(todayStart, 29);

    const [reqsR, provsR, payR, payoutsR, memR, memExpR, whR, incR, ratR, profR] = await Promise.all([
      supabase.from("service_requests")
        .select("status, final_price, quoted_price, created_at, accepted_at, completed_at, cancelled_at, service_type, origin_address, origin_lat, origin_lng, id, client_id, provider_id")
        .gte("created_at", subDays(todayStart, 31).toISOString()).order("created_at", { ascending: false }).limit(2000),
      supabase.from("providers").select("id, business_name, status, is_online, current_lat, current_lng, rating, total_jobs"),
      supabase.from("payments").select("status, total_amount_cents, currency, created_at, provider_id").gte("created_at", prevMonthStart.toISOString()),
      supabase.from("provider_payouts").select("status, net_cents, provider_id"),
      supabase.from("memberships").select("status, current_period_end"),
      supabase.from("memberships").select("id, user_id, plan_id, current_period_end, status").gte("current_period_end", todayStart.toISOString()).lte("current_period_end", sevenDaysOut.toISOString()).eq("status", "active"),
      supabase.from("webhook_events").select("result, created_at").gte("created_at", subDays(todayStart, 1).toISOString()),
      supabase.from("incidents").select("severity, status, title, created_at, resolved_at, assigned_to").order("created_at", { ascending: false }).limit(50),
      supabase.from("ratings").select("stars, created_at, direction").gte("created_at", weekStart.toISOString()),
      supabase.from("profiles").select("created_at").gte("created_at", weekStart.toISOString()),
    ]);

    const allReqs = reqsR.data ?? [];
    const provList = provsR.data ?? [];
    const provMap: Record<string, any> = {};
    provList.forEach((p: any) => { provMap[p.id] = p; });

    setReqs(allReqs);
    setProvs(provList);
    setProviderMap(provMap);
    setPayments(payR.data ?? []);
    setPayouts(payoutsR.data ?? []);
    setMems(memR.data ?? []);
    setMemsExpiring(memExpR.data ?? []);
    setWebhooks(whR.data ?? []);
    setIncidents(incR.data ?? []);
    setRatings(ratR.data ?? []);

    const profs = profR.data ?? [];
    setNewProfiles({
      today: profs.filter((p: any) => new Date(p.created_at) >= todayStart).length,
      week: profs.length,
    });

    // Revenue sparkline (últimos 7 días)
    const captured = (payR.data ?? []).filter((p: any) => p.status === "captured");
    const buckets = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = subDays(todayStart, i);
      buckets.set(format(d, "MM-dd"), 0);
    }
    captured.forEach((p: any) => {
      const k = format(new Date(p.created_at), "MM-dd");
      if (buckets.has(k)) buckets.set(k, (buckets.get(k) || 0) + (p.total_amount_cents ?? 0) / 100);
    });
    setRevSeries7d(Array.from(buckets.entries()).map(([d, v]) => ({ d, v })));

    setLastRefresh(new Date());
    setLoading(false);
  }

  // Filtered reqs by range
  const rReqs = useMemo(() => reqs.filter(r => new Date(r.created_at) >= rangeStart), [reqs, rangeStart]);

  // Computations
  const todayStart = startOfDay(now);
  const yesterdayStart = subDays(todayStart, 1);
  const monthStart = startOfMonth(now);
  const prevMonthStart = startOfMonth(subDays(monthStart, 1));

  const todayReqs = useMemo(() => reqs.filter(x => new Date(x.created_at) >= todayStart), [reqs, todayStart]);
  const yesterdayReqs = useMemo(() => reqs.filter(x => {
    const d = new Date(x.created_at); return d >= yesterdayStart && d < todayStart;
  }), [reqs, yesterdayStart, todayStart]);

  const captured = useMemo(() => payments.filter(x => x.status === "captured"), [payments]);
  const todayRev = captured.filter(x => new Date(x.created_at) >= todayStart).reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);
  const yRev = captured.filter(x => { const d = new Date(x.created_at); return d >= yesterdayStart && d < todayStart; }).reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);
  const mtdRev = captured.filter(x => new Date(x.created_at) >= monthStart).reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);
  const prevMtdRev = captured.filter(x => { const d = new Date(x.created_at); return d >= prevMonthStart && d < monthStart; }).reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);

  const onlineProviders = provs.filter(x => x.is_online && x.status === "approved").length;
  const failedPayments = payments.filter(x => x.status === "failed" && new Date(x.created_at) >= todayStart).length;
  const pendingPayouts = payouts.filter(x => x.status === "pending").reduce((s, x) => s + (x.net_cents ?? 0), 0);
  const activeMems = mems.filter(m => m.status === "active").length;
  const webhookFails = webhooks.filter(w => new Date(w.created_at) >= todayStart && w.result !== "ok").length;
  const supportOpen = incidents.filter(i => i.status !== "closed" && i.status !== "resolved").length;
  const criticalAlerts = incidents.filter(i => i.severity === "critical" && i.status !== "resolved");

  // Servicios en riesgo: pending > RISK_PENDING_MIN sin asignar
  const atRisk = useMemo(() => reqs.filter(r => {
    if (r.status !== "pending") return false;
    const ageMin = (Date.now() - new Date(r.created_at).getTime()) / 60000;
    return ageMin > RISK_PENDING_MIN;
  }), [reqs]);

  // SLA en vivo (% de hoy con accept <= SLA_RESPONSE_MIN)
  const acceptedToday = todayReqs.filter(r => r.accepted_at);
  const slaPct = acceptedToday.length
    ? Math.round((acceptedToday.filter(r => (new Date(r.accepted_at).getTime() - new Date(r.created_at).getTime()) / 60000 <= SLA_RESPONSE_MIN).length / acceptedToday.length) * 100)
    : 100;

  // Re-trabajo: cancelados después de aceptar / total aceptados (rango)
  const rAccepted = rReqs.filter(r => r.accepted_at);
  const rRework = rAccepted.filter(r => r.cancelled_at).length;
  const reworkPct = rAccepted.length ? Math.round((rRework / rAccepted.length) * 100) : 0;

  // Tiempo medio resolución incidentes
  const resolvedIncidents = incidents.filter(i => i.resolved_at);
  const avgResolveMin = resolvedIncidents.length
    ? Math.round(resolvedIncidents.reduce((s, i) => s + (new Date(i.resolved_at).getTime() - new Date(i.created_at).getTime()) / 60000, 0) / resolvedIncidents.length)
    : 0;

  // Tickets sin asignar > X min
  const unassignedTickets = incidents.filter(i =>
    !i.assigned_to && i.status !== "resolved" && i.status !== "closed" &&
    (Date.now() - new Date(i.created_at).getTime()) / 60000 > UNASSIGNED_TICKET_MIN
  ).length;

  // Rating promedio (semana)
  const clientRatings = ratings.filter(r => r.direction === "client_to_provider");
  const avgRating = clientRatings.length ? (clientRatings.reduce((s, r) => s + r.stars, 0) / clientRatings.length) : 0;

  // ETA promedio del rango
  const accInRange = rReqs.filter(r => r.accepted_at);
  const avgEtaMin = accInRange.length
    ? Math.round(accInRange.reduce((s, r) => s + (new Date(r.accepted_at).getTime() - new Date(r.created_at).getTime()) / 60000, 0) / accInRange.length)
    : 0;

  // Margen neto = capturado - net payouts
  const netPayouts = payouts.reduce((s, x) => s + (x.net_cents ?? 0), 0);
  const margin = mtdRev - netPayouts;

  // Series principal (área)
  const series = useMemo(() => {
    const days = range === "today" ? 1 : range === "7d" ? 7 : 30;
    const map = new Map<string, { day: string; activos: number; completados: number; cancelados: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(todayStart, i);
      const key = format(d, days > 7 ? "MMM d" : "EEE d", { locale: es });
      map.set(key, { day: key, activos: 0, completados: 0, cancelados: 0 });
    }
    rReqs.forEach(r => {
      const key = format(new Date(r.created_at), days > 7 ? "MMM d" : "EEE d", { locale: es });
      const e = map.get(key); if (!e) return;
      e.activos++;
      if (r.status === "completed") e.completados++;
      if (r.status === "cancelled") e.cancelados++;
    });
    return Array.from(map.values());
  }, [rReqs, range, todayStart]);

  // Donut por servicio
  const byService = useMemo(() => {
    const m = new Map<string, number>();
    rReqs.forEach(r => m.set(r.service_type, (m.get(r.service_type) || 0) + 1));
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
  }, [rReqs]);

  // Top proveedores por ingresos del mes
  const topProvidersByRevenue = useMemo(() => {
    const m = new Map<string, number>();
    captured.filter(p => new Date(p.created_at) >= monthStart && p.provider_id).forEach(p => {
      m.set(p.provider_id, (m.get(p.provider_id) || 0) + (p.total_amount_cents ?? 0));
    });
    return Array.from(m.entries())
      .map(([id, cents]) => ({ id, cents, name: providerMap[id]?.business_name ?? id.slice(0, 6), rating: providerMap[id]?.rating ?? 0 }))
      .sort((a, b) => b.cents - a.cents).slice(0, 5);
  }, [captured, providerMap, monthStart]);

  // Top proveedores por rating
  const topProvidersByRating = useMemo(() =>
    [...provs].filter(p => p.status === "approved" && (p.total_jobs ?? 0) > 0)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 5),
    [provs]
  );

  // Map markers (live)
  const mapMarkers = useMemo(() => {
    const m: any[] = [];
    provs.filter(p => p.is_online && p.status === "approved" && p.current_lat && p.current_lng).forEach(p => {
      m.push({ id: `p-${p.id}`, lat: p.current_lat, lng: p.current_lng, label: p.business_name, color: "#10b981" });
    });
    reqs.filter(r => r.status === "pending" && r.origin_lat && r.origin_lng).slice(0, 30).forEach(r => {
      m.push({ id: `r-${r.id}`, lat: r.origin_lat, lng: r.origin_lng, label: r.service_type, color: "#f59e0b" });
    });
    return m;
  }, [provs, reqs]);

  const mapCenter = useMemo<[number, number] | undefined>(() => {
    if (mapMarkers.length === 0) return undefined;
    const lat = mapMarkers.reduce((s, m) => s + m.lat, 0) / mapMarkers.length;
    const lng = mapMarkers.reduce((s, m) => s + m.lng, 0) / mapMarkers.length;
    return [lng, lat];
  }, [mapMarkers]);

  // System status dinámico
  const systemHealth = useMemo(() => {
    if (webhookFails > 5 || criticalAlerts.length > 0) return { tone: "danger", label: "Degradado", icon: XCircle, msg: "Eventos críticos activos. Revisa alertas." };
    if (atRisk.length > 3 || unassignedTickets > 0 || onlineProviders === 0) return { tone: "warning", label: "Atención", icon: AlertTriangle, msg: "Algunos servicios o tickets requieren acción." };
    return { tone: "ok", label: "Operando", icon: CheckCircle2, msg: "Sistema operando con normalidad. Webhooks conectados y proveedores reportando ubicación." };
  }, [webhookFails, criticalAlerts, atRisk, unassignedTickets, onlineProviders]);

  const delta = (a: number, b: number) => {
    if (!b) return a ? "+100%" : "0%";
    return `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}%`;
  };

  // Export CSV
  const exportCSV = () => {
    const rows = [
      ["metric", "value"],
      ["range", range],
      ["servicios_total", rReqs.length],
      ["servicios_completados", rReqs.filter(r => r.status === "completed").length],
      ["servicios_cancelados", rReqs.filter(r => r.status === "cancelled").length],
      ["ingresos_hoy_mxn", todayRev / 100],
      ["ingresos_mtd_mxn", mtdRev / 100],
      ["payouts_pendientes_mxn", pendingPayouts / 100],
      ["proveedores_online", onlineProviders],
      ["sla_respuesta_pct", slaPct],
      ["eta_promedio_min", avgEtaMin],
      ["rework_pct", reworkPct],
      ["rating_promedio", avgRating.toFixed(2)],
      ["incidencias_abiertas", supportOpen],
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `libra-dashboard-${format(new Date(), "yyyyMMdd-HHmm")}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const refreshAgo = Math.max(0, Math.round((now.getTime() - lastRefresh.getTime()) / 1000));

  return (
    <>
      <PageMeta title="LIBRA Operations · Dashboard" description="Panel ejecutivo de operaciones" />
      <div className={`p-6 space-y-6 ${presentation ? "text-base" : ""}`}>
        {/* Header */}
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Operations Center</p>
            <h2 className={`font-semibold tracking-tight ${presentation ? "text-3xl" : "text-2xl"}`}>Vista ejecutiva</h2>
            <p className="text-xs text-muted-foreground mt-1">Inicio · Vista ejecutiva</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Range */}
            <div className="inline-flex rounded-lg border border-border/60 bg-card/60 p-0.5 text-xs">
              {(["today", "7d", "30d"] as RangeKey[]).map(k => (
                <button key={k} onClick={() => setRange(k)}
                  className={`px-3 py-1.5 rounded-md transition-colors ${range === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {k === "today" ? "Hoy" : k === "7d" ? "7 días" : "30 días"}
                </button>
              ))}
            </div>
            <Badge variant="outline" className="gap-1.5 text-[10px] font-normal">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Actualizado hace {refreshAgo}s
            </Badge>
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refrescar</Button>
            <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-3.5 w-3.5 mr-1.5" />CSV</Button>
            <Button variant="outline" size="sm" onClick={() => setPresentation(p => !p)}>
              {presentation ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>

        {/* Quick links chips */}
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { to: "/admin/dispatch", label: "Dispatch", icon: Radio },
            { to: "/admin/payouts", label: "Payouts", icon: Wallet },
            { to: "/admin/pagos", label: "Stripe", icon: CreditCard },
            { to: "/admin/webhooks", label: "Webhooks", icon: Webhook },
            { to: "/admin/proveedores", label: "Proveedores", icon: Truck },
            { to: "/admin/soporte", label: "Soporte", icon: Users },
            { to: "/admin/analytica", label: "Analítica", icon: Activity },
          ].map(l => (
            <Link key={l.to} to={l.to}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-border/60 bg-card/40 hover:bg-accent/60 transition-colors">
              <l.icon className="h-3.5 w-3.5 text-primary" />
              {l.label}
            </Link>
          ))}
        </div>

        {/* Hero KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <HeroCard label={format(new Date(), "MMMM yyyy", { locale: es })} value={String(todayReqs.length)} sub={`${rReqs.filter(r => r.status === "completed").length} completados (${range})`} delta={delta(todayReqs.length, yesterdayReqs.length)} positive={todayReqs.length >= yesterdayReqs.length} icon={Truck} gradient="from-violet-500 via-violet-600 to-indigo-700" />
          <HeroCard label="Ingresos hoy" value={formatMoney(todayRev, "MXN")} sub={`MTD: ${formatMoney(mtdRev, "MXN")} · ${delta(mtdRev, prevMtdRev)} vs mes ant.`} delta={delta(todayRev, yRev)} positive={todayRev >= yRev} icon={CreditCard} gradient="from-teal-400 via-emerald-500 to-cyan-600" sparkline={revSeries7d} />
          <HeroCard label="Proveedores online" value={String(onlineProviders)} sub={`${provs.length} totales`} delta="live" positive icon={Radio} gradient="from-sky-400 via-blue-500 to-indigo-600" />
          <HeroCard label="Margen neto MTD" value={formatMoney(margin, "MXN")} sub={`Ingresos − payouts (${formatMoney(netPayouts, "MXN")})`} delta=" " positive={margin >= 0} icon={Wallet} gradient="from-rose-400 via-pink-500 to-fuchsia-600" />
        </div>

        {/* KPI ribbon (compactos accionables) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <MiniKpi icon={Zap} label="SLA respuesta" value={`${slaPct}%`} hint={`≤${SLA_RESPONSE_MIN} min`} tone={slaPct >= 80 ? "ok" : slaPct >= 60 ? "warn" : "danger"} />
          <MiniKpi icon={Clock} label="ETA promedio" value={`${avgEtaMin} min`} tone={avgEtaMin <= 10 ? "ok" : "warn"} />
          <MiniKpi icon={AlertTriangle} label="Re-trabajo" value={`${reworkPct}%`} hint={`${rRework} canc. tras aceptar`} tone={reworkPct <= 5 ? "ok" : "warn"} />
          <MiniKpi icon={Star} label="Rating 7d" value={avgRating ? avgRating.toFixed(2) : "—"} hint={`${clientRatings.length} reseñas`} tone={avgRating >= 4.5 ? "ok" : avgRating >= 4 ? "warn" : "danger"} />
          <MiniKpi icon={UserPlus} label="Nuevos usuarios" value={`${newProfiles.today}`} hint={`${newProfiles.week} en 7d`} />
          <MiniKpi icon={Crown} label="Membresías" value={String(activeMems)} hint={`${memsExpiring.length} vencen 7d`} tone={memsExpiring.length > 0 ? "warn" : "default"} />
        </div>

        {/* Alertas críticas + Servicios en riesgo + Tickets */}
        {(criticalAlerts.length > 0 || atRisk.length > 0 || unassignedTickets > 0 || webhookFails > 0 || failedPayments > 0) && (
          <Card className="p-4 border-rose-500/40 bg-rose-500/5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <h3 className="text-sm font-semibold text-rose-500">Centro de alertas</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {atRisk.length > 0 && <AlertRow label={`Servicios pendientes >${RISK_PENDING_MIN}m`} count={atRisk.length} to="/admin/dispatch" />}
              {criticalAlerts.length > 0 && <AlertRow label="Incidentes críticos" count={criticalAlerts.length} to="/admin/soporte" />}
              {unassignedTickets > 0 && <AlertRow label={`Tickets sin asignar >${UNASSIGNED_TICKET_MIN}m`} count={unassignedTickets} to="/admin/soporte" />}
              {webhookFails > 0 && <AlertRow label="Webhooks con error hoy" count={webhookFails} to="/admin/webhooks" />}
              {failedPayments > 0 && <AlertRow label="Pagos fallidos hoy" count={failedPayments} to="/admin/pagos" />}
            </div>
          </Card>
        )}

        {/* Vista general (área) + Donut por servicio */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h3 className="text-sm font-semibold">Vista general</h3>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <Legend color="hsl(217 91% 60%)" label="Activos" />
                <Legend color="hsl(160 84% 50%)" label="Completados" />
                <Legend color="hsl(340 82% 60%)" label="Cancelados" />
              </div>
            </div>
            <div className={presentation ? "h-[360px]" : "h-[260px]"}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(217 91% 60%)" stopOpacity={0.5} /><stop offset="100%" stopColor="hsl(217 91% 60%)" stopOpacity={0} /></linearGradient>
                    <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(160 84% 50%)" stopOpacity={0.45} /><stop offset="100%" stopColor="hsl(160 84% 50%)" stopOpacity={0} /></linearGradient>
                    <linearGradient id="gX" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(340 82% 60%)" stopOpacity={0.45} /><stop offset="100%" stopColor="hsl(340 82% 60%)" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="hsl(var(--border))" opacity={0.4} vertical={false} />
                  <XAxis dataKey="day" fontSize={10} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} interval={range === "30d" ? 3 : 0} />
                  <YAxis fontSize={10} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} width={32} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="activos" stroke="hsl(217 91% 60%)" strokeWidth={2} fill="url(#gA)" />
                  <Area type="monotone" dataKey="completados" stroke="hsl(160 84% 50%)" strokeWidth={2} fill="url(#gC)" />
                  <Area type="monotone" dataKey="cancelados" stroke="hsl(340 82% 60%)" strokeWidth={2} fill="url(#gX)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold mb-2">Mix por servicio</h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byService.length ? byService : [{ name: "Sin datos", value: 1 }]} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {byService.map((_, i) => <Cell key={i} fill={SERVICE_COLORS[i % SERVICE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 mt-2">
              {byService.map((b, i) => (
                <div key={b.name} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: SERVICE_COLORS[i % SERVICE_COLORS.length] }} />{b.name}</span>
                  <span className="tabular-nums text-muted-foreground">{b.value}</span>
                </div>
              ))}
              {byService.length === 0 && <p className="text-xs text-muted-foreground">Sin servicios en el rango.</p>}
            </div>
          </Card>
        </div>

        {/* Live map + Top proveedores */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-0 overflow-hidden">
            <div className="flex items-center justify-between p-4 pb-2">
              <div>
                <h3 className="text-sm font-semibold">Operación en vivo</h3>
                <p className="text-xs text-muted-foreground">{onlineProviders} proveedores · {atRisk.length} pendientes en riesgo</p>
              </div>
              <Link to="/admin/dispatch" className="text-xs text-primary hover:underline">Ir al Dispatch →</Link>
            </div>
            <div className={presentation ? "h-[420px]" : "h-[320px]"}>
              <LiveMap markers={mapMarkers as any} center={mapCenter} zoom={11} followUser={false} showRecenter={false} className="h-full w-full" />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Top proveedores · MTD</h3>
              <Link to="/admin/proveedores" className="text-xs text-primary hover:underline">Ver todos →</Link>
            </div>
            <div className="space-y-2.5">
              {topProvidersByRevenue.length === 0 && <p className="text-xs text-muted-foreground">Sin pagos capturados este mes.</p>}
              {topProvidersByRevenue.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="h-7 w-7 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-semibold">{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">★ {Number(p.rating).toFixed(2)}</p>
                  </div>
                  <span className="text-sm tabular-nums">{formatMoney(p.cents, "MXN")}</span>
                </div>
              ))}
            </div>
            {topProvidersByRating.length > 0 && (
              <>
                <div className="border-t border-border/60 my-4" />
                <h4 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Mejor calificados</h4>
                <div className="space-y-2">
                  {topProvidersByRating.map(p => (
                    <div key={p.id} className="flex items-center justify-between text-xs">
                      <span className="truncate">{p.business_name}</span>
                      <span className="text-muted-foreground tabular-nums">★ {Number(p.rating ?? 0).toFixed(2)} · {p.total_jobs} jobs</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Servicios en riesgo (cola) + Resolución incidentes */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Cola de servicios en riesgo</h3>
              <Badge variant={atRisk.length > 0 ? "destructive" : "secondary"}>{atRisk.length}</Badge>
            </div>
            <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card">
                  <tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/60">
                    <th className="text-left font-medium py-2 pr-4">Servicio</th>
                    <th className="text-left font-medium py-2 pr-4">Origen</th>
                    <th className="text-left font-medium py-2 pr-4">Esperando</th>
                    <th className="text-right font-medium py-2 pl-4">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {atRisk.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-muted-foreground">Sin servicios en riesgo. 🎉</td></tr>}
                  {atRisk.slice(0, 10).map(r => {
                    const ageMin = Math.round((Date.now() - new Date(r.created_at).getTime()) / 60000);
                    return (
                      <tr key={r.id} className="hover:bg-accent/30">
                        <td className="py-2.5 pr-4 capitalize">{r.service_type}</td>
                        <td className="py-2.5 pr-4 text-muted-foreground truncate max-w-[260px]">{r.origin_address ?? "—"}</td>
                        <td className="py-2.5 pr-4"><Badge variant="destructive" className="text-[10px]">{ageMin} min</Badge></td>
                        <td className="py-2.5 pl-4 text-right">
                          <Link to="/admin/dispatch" className="text-xs text-primary hover:underline">Asignar →</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold mb-3">Soporte</h3>
            <div className="space-y-3">
              <Stat label="Incidencias abiertas" value={supportOpen} />
              <Stat label="Sin asignar" value={unassignedTickets} tone={unassignedTickets > 0 ? "warn" : "default"} />
              <Stat label="Tiempo medio resolución" value={avgResolveMin ? `${avgResolveMin} min` : "—"} />
            </div>
            {clientRatings.length > 0 && (
              <div className="h-[120px] mt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revSeries7d}>
                    <Line type="monotone" dataKey="v" stroke="hsl(160 84% 50%)" strokeWidth={2} dot={false} />
                    <XAxis dataKey="d" fontSize={9} tickLine={false} axisLine={false} />
                    <YAxis hide />
                    <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }} />
                  </LineChart>
                </ResponsiveContainer>
                <p className="text-[10px] text-muted-foreground text-center -mt-2">Ingresos diarios (7d)</p>
              </div>
            )}
          </Card>
        </div>

        {/* Tabla actividad */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Tabla de actividad</h3>
            <Link to="/admin/dispatch" className="text-xs text-primary hover:underline">Ver dispatch →</Link>
          </div>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/60">
                  <th className="text-left font-medium py-2 pr-4">ID</th>
                  <th className="text-left font-medium py-2 pr-4">Servicio</th>
                  <th className="text-left font-medium py-2 pr-4">Fecha</th>
                  <th className="text-left font-medium py-2 pr-4">Origen</th>
                  <th className="text-left font-medium py-2 pr-4">Estado</th>
                  <th className="text-right font-medium py-2 pl-4">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {rReqs.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Sin actividad.</td></tr>}
                {rReqs.slice(0, 10).map(r => (
                  <tr key={r.id} className="hover:bg-accent/30">
                    <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">#{r.id.slice(0, 6)}</td>
                    <td className="py-3 pr-4 capitalize">{r.service_type}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yy HH:mm")}</td>
                    <td className="py-3 pr-4 text-muted-foreground truncate max-w-[260px]">{r.origin_address ?? "—"}</td>
                    <td className="py-3 pr-4"><Badge variant="secondary" className="text-[10px]">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</Badge></td>
                    <td className="py-3 pl-4 text-right tabular-nums">{r.final_price ?? r.quoted_price ? `$${Number(r.final_price ?? r.quoted_price).toLocaleString("es-MX")}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* System health footer */}
        <Card className={`p-3 flex items-center gap-3 text-xs ${
          systemHealth.tone === "danger" ? "border-rose-500/40 bg-rose-500/5" :
          systemHealth.tone === "warning" ? "border-amber-500/40 bg-amber-500/5" :
          "border-emerald-500/30 bg-emerald-500/5"
        }`}>
          <systemHealth.icon className={`h-4 w-4 ${
            systemHealth.tone === "danger" ? "text-rose-500" :
            systemHealth.tone === "warning" ? "text-amber-500" : "text-emerald-500"
          }`} />
          <span className="font-medium">{systemHealth.label}.</span>
          <span className="text-muted-foreground">{systemHealth.msg}</span>
        </Card>
      </div>
    </>
  );
}

function HeroCard({ label, value, sub, delta, positive, gradient, icon: Icon, sparkline }: {
  label: string; value: string; sub?: string; delta?: string; positive?: boolean;
  gradient: string; icon: any; sparkline?: { d: string; v: number }[];
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-lg bg-gradient-to-br ${gradient}`}>
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-white/10" />
      <div className="relative">
        <p className="text-xs uppercase tracking-wider text-white/80 capitalize">{label}</p>
        <p className="text-3xl font-semibold tabular-nums mt-3">{value}</p>
        {sub && <p className="text-[11px] text-white/80 mt-1">{sub}</p>}
        {sparkline && sparkline.length > 0 && (
          <div className="h-10 mt-2 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkline}>
                <Line type="monotone" dataKey="v" stroke="#fff" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] bg-white/20 backdrop-blur px-2 py-1 rounded-full">
            {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {delta}
          </span>
          <div className="h-9 w-9 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniKpi({ icon: Icon, label, value, hint, tone = "default" }: { icon: any; label: string; value: string; hint?: string; tone?: "default" | "ok" | "warn" | "danger" }) {
  const color = tone === "ok" ? "text-emerald-500" : tone === "warn" ? "text-amber-500" : tone === "danger" ? "text-rose-500" : "text-foreground";
  return (
    <Card className="p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className={`text-lg font-semibold tabular-nums mt-0.5 ${color}`}>{value}</p>
          {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
        </div>
        <Icon className={`h-4 w-4 ${color} opacity-70`} />
      </div>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "default" | "warn" }) {
  return (
    <div className="flex items-center justify-between text-sm border-b border-border/40 pb-2 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold tabular-nums ${tone === "warn" ? "text-amber-500" : ""}`}>{value}</span>
    </div>
  );
}

function AlertRow({ label, count, to }: { label: string; count: number; to: string }) {
  return (
    <Link to={to} className="flex items-center justify-between gap-2 hover:underline">
      <span>{label}</span>
      <Badge variant="destructive" className="text-[10px]">{count}</Badge>
    </Link>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />{label}
    </span>
  );
}
