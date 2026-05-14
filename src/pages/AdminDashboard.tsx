import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageMeta } from "@/components/PageMeta";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock,
  CreditCard, Crown, Radio, Truck, Users, Wallet, Webhook, XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { REQUEST_STATUS_LABEL } from "@/lib/services";
import { formatMoney } from "@/lib/stripe";
import { format, subDays, startOfDay } from "date-fns";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

type HeroCard = {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
  gradient: string;
  icon: any;
};

type Kpi = {
  label: string;
  value: string | number;
  sub?: string;
  icon: any;
  tone?: "default" | "success" | "warning" | "danger" | "info";
};

const TONE: Record<string, string> = {
  default: "text-foreground",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger:  "text-rose-600 dark:text-rose-400",
  info:    "text-sky-600 dark:text-sky-400",
};

export default function AdminDashboard() {
  const [hero, setHero] = useState<HeroCard[]>([]);
  const [kpis, setKpis] = useState<Kpi[]>([]);
  const [series, setSeries] = useState<any[]>([]);
  const [overview, setOverview] = useState({ cases: 0, files: 0, opened: 0, removed: 0, totalFiles: 0 });
  const [recent, setRecent] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(new Date()), 60_000);
    const ch = supabase.channel("admin-exec")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "webhook_events" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, load)
      .subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const todayStart = startOfDay(new Date());
    const monthStart = subDays(todayStart, 29);
    const todayIso = todayStart.toISOString();

    const [reqs, provs, payments, payouts, mems, webhooks, incidents] = await Promise.all([
      supabase.from("service_requests")
        .select("status, final_price, quoted_price, created_at, accepted_at, completed_at, service_type, origin_address, id, client_id")
        .gte("created_at", monthStart.toISOString()).order("created_at", { ascending: false }).limit(1000),
      supabase.from("providers").select("status, is_online"),
      supabase.from("payments").select("status, total_amount_cents, currency, created_at").gte("created_at", monthStart.toISOString()),
      supabase.from("provider_payouts").select("status, net_cents"),
      supabase.from("memberships").select("status"),
      supabase.from("webhook_events").select("result, created_at").gte("created_at", todayIso),
      supabase.from("incidents").select("severity, status, title, created_at").order("created_at", { ascending: false }).limit(20),
    ]);

    const r = reqs.data ?? [];
    const p = payments.data ?? [];

    // Today vs yesterday for delta
    const todayReqs = r.filter(x => new Date(x.created_at) >= todayStart);
    const yesterdayReqs = r.filter(x => {
      const d = new Date(x.created_at);
      return d >= subDays(todayStart, 1) && d < todayStart;
    });
    const captured = p.filter(x => x.status === "captured");
    const todayRev = captured
      .filter(x => new Date(x.created_at) >= todayStart)
      .reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);
    const yRev = captured
      .filter(x => {
        const d = new Date(x.created_at);
        return d >= subDays(todayStart, 1) && d < todayStart;
      })
      .reduce((s, x) => s + (x.total_amount_cents ?? 0), 0);

    // Operative metrics
    const active = r.filter(x => !["pending", "completed", "cancelled"].includes(x.status));
    const completed = r.filter(x => x.status === "completed");
    const emergency = r.filter(x => x.service_type === "ambulancia");
    const accepted = r.filter(x => x.accepted_at);
    const avgEtaMin = accepted.length
      ? Math.round(accepted.reduce((s, x) => s + (new Date(x.accepted_at!).getTime() - new Date(x.created_at).getTime()) / 60000, 0) / accepted.length)
      : 0;

    const onlineProviders = (provs.data ?? []).filter((x: any) => x.is_online && x.status === "approved").length;
    const failedPayments = (p as any[]).filter(x => x.status === "failed" && new Date(x.created_at) >= todayStart).length;
    const pendingPayouts = (payouts.data ?? []).filter((x: any) => x.status === "pending").reduce((s: number, x: any) => s + (x.net_cents ?? 0), 0);
    const activeMems = (mems.data ?? []).filter((m: any) => m.status === "active").length;
    const webhookFails = (webhooks.data ?? []).filter((w: any) => w.result !== "ok").length;
    const supportOpen = (incidents.data ?? []).filter((i: any) => i.status !== "closed" && i.status !== "resolved").length;
    const criticalAlerts = (incidents.data ?? []).filter((i: any) => i.severity === "critical" && i.status !== "resolved");

    const delta = (a: number, b: number) => {
      if (!b) return a ? "+100%" : "0%";
      const v = ((a - b) / b) * 100;
      return `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`;
    };

    // Hero cards (4 destacadas con degradado)
    setHero([
      {
        label: format(new Date(), "MMMM yyyy"),
        value: String(todayReqs.length),
        delta: delta(todayReqs.length, yesterdayReqs.length),
        positive: todayReqs.length >= yesterdayReqs.length,
        gradient: "from-violet-500 via-violet-600 to-indigo-700",
        icon: Truck,
      },
      {
        label: "Ingresos hoy",
        value: formatMoney(todayRev, "MXN"),
        delta: delta(todayRev, yRev),
        positive: todayRev >= yRev,
        gradient: "from-teal-400 via-emerald-500 to-cyan-600",
        icon: CreditCard,
      },
      {
        label: "Proveedores online",
        value: String(onlineProviders),
        delta: "live",
        positive: true,
        gradient: "from-sky-400 via-blue-500 to-indigo-600",
        icon: Radio,
      },
      {
        label: "Payouts pendientes",
        value: formatMoney(pendingPayouts, "MXN"),
        delta: " ",
        positive: pendingPayouts === 0,
        gradient: "from-rose-400 via-pink-500 to-fuchsia-600",
        icon: Wallet,
      },
    ]);

    // KPIs secundarios (resto de métricas que estaban en la versión previa)
    setKpis([
      { label: "Servicios activos",    value: active.length,        icon: Activity,      tone: "info" },
      { label: "Servicios hoy",        value: todayReqs.length,     icon: Truck,         sub: `${completed.length} completados` },
      { label: "Emergencias",          value: emergency.length,     icon: AlertTriangle, tone: "danger" },
      { label: "ETA promedio",         value: `${avgEtaMin} min`,   icon: Clock,         tone: "warning" },
      { label: "Pagos fallidos hoy",   value: failedPayments,       icon: XCircle,       tone: failedPayments ? "danger" : "default" },
      { label: "Membresías activas",   value: activeMems,           icon: Crown,         tone: "info" },
      { label: "Webhooks con error",   value: webhookFails,         icon: Webhook,       tone: webhookFails ? "danger" : "default" },
      { label: "Incidencias abiertas", value: supportOpen,          icon: Users,         tone: supportOpen ? "warning" : "default" },
    ]);

    // 30-day daily series
    const buckets = new Map<string, { day: string; activos: number; completados: number; cancelados: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = subDays(todayStart, i);
      const key = format(d, "MMM d");
      buckets.set(key, { day: key, activos: 0, completados: 0, cancelados: 0 });
    }
    r.forEach(x => {
      const key = format(new Date(x.created_at), "MMM d");
      const e = buckets.get(key); if (!e) return;
      e.activos++;
      if (x.status === "completed") e.completados++;
      if (x.status === "cancelled") e.cancelados++;
    });
    setSeries(Array.from(buckets.values()));

    const opened = r.filter(x => x.status !== "cancelled").length;
    const removed = r.filter(x => x.status === "cancelled").length;
    setOverview({
      cases: r.length,
      files: captured.length,
      opened,
      removed,
      totalFiles: captured.length + r.length,
    });

    setRecent(r.slice(0, 6));
    setAlerts(criticalAlerts);
    setLoading(false);
  }

  const maxBar = useMemo(() => Math.max(overview.opened, overview.removed, overview.totalFiles, 1), [overview]);

  return (
    <>
      <PageMeta title="LIBRA Operations · Dashboard" description="Panel ejecutivo de operaciones" />
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Operations Center</p>
            <h2 className="text-2xl font-semibold tracking-tight">Vista ejecutiva</h2>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-foreground/70">Inicio</span> · Vista ejecutiva
            </p>
          </div>
          <div className="text-xs px-3 py-1.5 rounded-full border border-border/60 bg-card/50 text-muted-foreground tabular-nums">
            {format(subDays(now, 30), "d MMM yyyy")} – {format(now, "d MMM yyyy")}
          </div>
        </div>

        {/* Hero KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {hero.map((k) => (
            <div
              key={k.label}
              className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-lg bg-gradient-to-br ${k.gradient}`}
            >
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
              <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-white/10" />
              <div className="relative">
                <p className="text-xs uppercase tracking-wider text-white/80">{k.label}</p>
                <p className="text-3xl font-semibold tabular-nums mt-3">{k.value}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] bg-white/20 backdrop-blur px-2 py-1 rounded-full">
                    {k.positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {k.delta}
                  </span>
                  <div className="h-9 w-9 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                    <k.icon className="h-4 w-4" />
                  </div>
                </div>
              </div>
            </div>
          ))}
          {loading && <Card className="p-4 col-span-full text-sm text-muted-foreground">Cargando métricas…</Card>}
        </div>

        {/* KPIs secundarios */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((k) => (
            <Card key={k.label} className="p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{k.label}</p>
                  <p className={`text-2xl font-semibold tabular-nums mt-1 ${TONE[k.tone ?? "default"]}`}>{k.value}</p>
                  {k.sub && <p className="text-xs text-muted-foreground mt-1">{k.sub}</p>}
                </div>
                <k.icon className={`h-5 w-5 ${TONE[k.tone ?? "default"]} opacity-70`} />
              </div>
            </Card>
          ))}
        </div>

        {/* General view + Overview */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5 bg-card border-border/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Vista general</h3>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <Legend color="hsl(217 91% 60%)" label="Activos" />
                <Legend color="hsl(160 84% 50%)" label="Completados" />
                <Legend color="hsl(340 82% 60%)" label="Cancelados" />
                <span className="ml-2 text-xs px-2 py-1 rounded-md border border-border/60">Este mes</span>
              </div>
            </div>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gActivos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(217 91% 60%)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(217 91% 60%)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gComp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(160 84% 50%)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="hsl(160 84% 50%)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gCanc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(340 82% 60%)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="hsl(340 82% 60%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="hsl(var(--border))" opacity={0.4} vertical={false} />
                  <XAxis dataKey="day" fontSize={10} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} interval={3} />
                  <YAxis fontSize={10} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} width={32} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="activos" stroke="hsl(217 91% 60%)" strokeWidth={2} fill="url(#gActivos)" />
                  <Area type="monotone" dataKey="completados" stroke="hsl(160 84% 50%)" strokeWidth={2} fill="url(#gComp)" />
                  <Area type="monotone" dataKey="cancelados" stroke="hsl(340 82% 60%)" strokeWidth={2} fill="url(#gCanc)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 bg-card border-border/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Resumen</h3>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatBlock label="Casos" value={overview.cases} accent="from-violet-500/20 to-transparent" />
              <StatBlock label="Pagos" value={overview.files} accent="from-teal-500/20 to-transparent" />
            </div>
            <div className="mt-5 space-y-4">
              <ProgressRow label="Casos abiertos" value={overview.opened} max={maxBar} color="hsl(28 92% 60%)" />
              <ProgressRow label="Casos removidos" value={overview.removed} max={maxBar} color="hsl(258 88% 66%)" />
              <ProgressRow label="Total registros" value={overview.totalFiles} max={maxBar} color="hsl(199 90% 55%)" />
            </div>
          </Card>
        </div>

        {/* Critical alerts */}
        {alerts.length > 0 && (
          <Card className="p-4 border-rose-500/40 bg-rose-500/5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <h3 className="text-sm font-semibold text-rose-500">Alertas críticas</h3>
            </div>
            <div className="space-y-2">
              {alerts.slice(0, 5).map((a, i) => (
                <div key={i} className="text-sm flex justify-between gap-2">
                  <span className="truncate">{a.title}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{format(new Date(a.created_at), "dd MMM HH:mm")}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Activity table + Quick links */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5 bg-card border-border/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Tabla de actividad</h3>
              <Link to="/admin/dispatch" className="text-xs text-primary hover:underline">Ver dispatch →</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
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
                  {recent.length === 0 && (
                    <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Sin actividad aún.</td></tr>
                  )}
                  {recent.map((r) => (
                    <tr key={r.id} className="hover:bg-accent/30 transition-colors">
                      <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">#{r.id.slice(0, 6)}</td>
                      <td className="py-3 pr-4 capitalize">{r.service_type}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yy HH:mm")}</td>
                      <td className="py-3 pr-4 text-muted-foreground truncate max-w-[260px]">{r.origin_address ?? "—"}</td>
                      <td className="py-3 pr-4">
                        <Badge variant="secondary" className="text-[10px]">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</Badge>
                      </td>
                      <td className="py-3 pl-4 text-right tabular-nums">
                        {r.final_price ?? r.quoted_price ? `$${Number(r.final_price ?? r.quoted_price).toLocaleString("es-MX")}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5 bg-card border-border/60">
            <h3 className="text-sm font-semibold mb-3">Accesos rápidos</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <QuickLink to="/admin/dispatch"    icon={Radio}      label="Dispatch" />
              <QuickLink to="/admin/payouts"     icon={Wallet}     label="Payouts" />
              <QuickLink to="/admin/pagos"       icon={CreditCard} label="Stripe" />
              <QuickLink to="/admin/webhooks"    icon={Webhook}    label="Webhooks" />
              <QuickLink to="/admin/proveedores" icon={Truck}      label="Proveedores" />
              <QuickLink to="/admin/soporte"     icon={Users}      label="Soporte" />
            </div>
            <div className="mt-4 p-3 rounded-md bg-muted/40 text-xs text-muted-foreground flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Sistema operando con normalidad. Webhooks de Stripe conectados y proveedores reportando ubicación.</span>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function StatBlock({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className={`relative overflow-hidden rounded-xl border border-border/60 p-4 bg-gradient-to-br ${accent}`}>
      <p className="text-3xl font-semibold tabular-nums">{value.toLocaleString("es-MX")}</p>
      <p className="text-xs text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

function ProgressRow({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums font-medium">{value.toLocaleString("es-MX")}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function QuickLink({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 p-2.5 rounded-md border border-border/60 hover:bg-accent/50 transition-colors">
      <Icon className="h-4 w-4 text-primary" />
      <span className="truncate">{label}</span>
    </Link>
  );
}
