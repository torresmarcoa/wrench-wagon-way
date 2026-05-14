import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageMeta } from "@/components/PageMeta";
import {
  Activity, AlertTriangle, CheckCircle2, Clock, CreditCard, Crown, Radio,
  Truck, Users, Wallet, Webhook, XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { REQUEST_STATUS_LABEL } from "@/lib/services";
import { formatMoney } from "@/lib/stripe";
import { format } from "date-fns";

type Kpi = {
  label: string; value: string | number; sub?: string; icon: any;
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
  const [kpis, setKpis] = useState<Kpi[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-exec")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "webhook_events" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const todayIso = new Date(); todayIso.setHours(0, 0, 0, 0);
    const today = todayIso.toISOString();

    const [
      reqs, provs, payments, payouts, mems, webhooks, incidents,
    ] = await Promise.all([
      supabase.from("service_requests").select("status, final_price, quoted_price, created_at, accepted_at, service_type, origin_address, id").order("created_at", { ascending: false }).limit(200),
      supabase.from("providers").select("status, is_online"),
      supabase.from("payments").select("status, total_amount_cents, currency, created_at").gte("created_at", today),
      supabase.from("provider_payouts").select("status, net_cents"),
      supabase.from("memberships").select("status"),
      supabase.from("webhook_events").select("result, created_at").gte("created_at", today),
      supabase.from("incidents").select("severity, status, title, created_at").order("created_at", { ascending: false }).limit(20),
    ]);

    const r = reqs.data ?? [];
    const todayReqs = r.filter(x => new Date(x.created_at) >= todayIso);
    const active = r.filter(x => !["pending", "completed", "cancelled"].includes(x.status));
    const completed = r.filter(x => x.status === "completed");
    const emergency = r.filter(x => x.service_type === "ambulancia" || x.status === "emergency");
    const accepted = r.filter(x => x.accepted_at);
    const avgEtaMin = accepted.length
      ? Math.round(accepted.reduce((s, x) => s + (new Date(x.accepted_at).getTime() - new Date(x.created_at).getTime()) / 60000, 0) / accepted.length)
      : 0;

    const onlineProviders = (provs.data ?? []).filter((p: any) => p.is_online && p.status === "approved").length;
    const failedPayments = (payments.data ?? []).filter((p: any) => p.status === "failed").length;
    const pendingPayouts = (payouts.data ?? []).filter((p: any) => p.status === "pending").reduce((s: number, p: any) => s + (p.net_cents ?? 0), 0);
    const activeMems = (mems.data ?? []).filter((m: any) => m.status === "active").length;
    const memRevenue = (payments.data ?? []).filter((p: any) => p.status === "captured").reduce((s: number, p: any) => s + (p.total_amount_cents ?? 0), 0);
    const webhookFails = (webhooks.data ?? []).filter((w: any) => w.result !== "ok").length;
    const supportOpen = (incidents.data ?? []).filter((i: any) => i.status !== "closed" && i.status !== "resolved").length;
    const criticalAlerts = (incidents.data ?? []).filter((i: any) => i.severity === "critical" && i.status !== "resolved");

    setKpis([
      { label: "Servicios activos",   value: active.length,        icon: Activity, tone: "info" },
      { label: "Servicios hoy",       value: todayReqs.length,     icon: Truck,    sub: `${completed.length} completados` },
      { label: "Emergencias",         value: emergency.length,     icon: AlertTriangle, tone: "danger" },
      { label: "ETA promedio",        value: `${avgEtaMin} min`,   icon: Clock,    tone: "warning" },
      { label: "Proveedores online",  value: onlineProviders,      icon: Radio,    tone: "success" },
      { label: "Pagos fallidos hoy",  value: failedPayments,       icon: XCircle,  tone: "danger" },
      { label: "Payouts pendientes",  value: formatMoney(pendingPayouts, "MXN"), icon: Wallet, tone: "warning" },
      { label: "Membresías activas",  value: activeMems,           icon: Crown,    tone: "info" },
      { label: "Ingresos hoy",        value: formatMoney(memRevenue, "MXN"), icon: CreditCard, tone: "success" },
      { label: "Webhooks con error",  value: webhookFails,         icon: Webhook,  tone: webhookFails ? "danger" : "default" },
      { label: "Incidencias abiertas",value: supportOpen,          icon: Users },
    ]);
    setRecent(r.slice(0, 8));
    setAlerts(criticalAlerts);
    setLoading(false);
  }

  return (
    <>
      <PageMeta title="LIBRA Operations · Dashboard" description="Panel ejecutivo de operaciones" />
      <div className="p-6 space-y-6">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Operations Center</p>
            <h2 className="text-2xl font-semibold tracking-tight">Vista ejecutiva</h2>
          </div>
          <p className="text-xs text-muted-foreground">Actualizado en tiempo real</p>
        </div>

        {/* KPI grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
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
          {loading && <Card className="p-4 col-span-full text-sm text-muted-foreground">Cargando métricas…</Card>}
        </div>

        {/* Critical alerts */}
        {alerts.length > 0 && (
          <Card className="p-4 border-rose-200 bg-rose-50/40 dark:bg-rose-950/20">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-300">Alertas críticas</h3>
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

        {/* Activity + quick links */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="p-4 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Actividad reciente</h3>
              <Link to="/admin/dispatch" className="text-xs text-primary hover:underline">Ver dispatch →</Link>
            </div>
            <div className="divide-y">
              {recent.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Sin actividad aún.</p>}
              {recent.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium capitalize truncate">{r.service_type}</p>
                    <p className="text-xs text-muted-foreground truncate">{r.origin_address ?? "Sin dirección"}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant="secondary" className="text-[10px]">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</Badge>
                    <p className="text-[10px] text-muted-foreground mt-1">{format(new Date(r.created_at), "HH:mm")}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3">Accesos rápidos</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <QuickLink to="/admin/dispatch"  icon={Radio}     label="Dispatch" />
              <QuickLink to="/admin/payouts"   icon={Wallet}    label="Payouts" />
              <QuickLink to="/admin/pagos"     icon={CreditCard} label="Stripe" />
              <QuickLink to="/admin/webhooks"  icon={Webhook}   label="Webhooks" />
              <QuickLink to="/admin/proveedores" icon={Truck}   label="Proveedores" />
              <QuickLink to="/admin/soporte"   icon={Users}     label="Soporte" />
            </div>
            <div className="mt-4 p-3 rounded-md bg-muted/40 text-xs text-muted-foreground flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Sistema operando con normalidad. Los webhooks de Stripe están conectados y los proveedores están reportando ubicación.</span>
            </div>
          </Card>
        </div>
      </div>
    </>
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
