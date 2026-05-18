import {
  Activity, Truck, Siren, CheckCircle2, UserPlus, AlertTriangle, BadgeCheck,
  Wallet, Timer, LifeBuoy,
} from "lucide-react";
import { useAdminKpis } from "@/lib/admin/useAdminKpis";
import { KpiCompact } from "@/components/admin/dashboard/KpiCompact";
import { AlertCenter } from "@/components/admin/dashboard/AlertCenter";
import { ActivityFeed } from "@/components/admin/dashboard/ActivityFeed";
import { QuickOps } from "@/components/admin/dashboard/QuickOps";
import { AdminLiveMap } from "@/components/admin/dashboard/AdminLiveMap";

function fmtMoney(cents: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(cents / 100);
}

export default function AdminDashboardHome() {
  const { data, loading } = useAdminKpis();

  const kpis: Array<{ label: string; value: any; icon: any; href?: string; tone?: "default" | "warning" | "danger" | "success" }> = [
    { label: "Servicios activos", value: data.activeServices, icon: <Activity className="h-3 w-3" />, href: "/admin/dispatch" },
    { label: "Pendientes", value: data.activeServices, icon: <Timer className="h-3 w-3" />, href: "/admin/servicios" },
    { label: "Completados hoy", value: data.completedToday, tone: "success", icon: <CheckCircle2 className="h-3 w-3" />, href: "/admin/analiticas" },
    { label: "ETA promedio", value: data.avgEtaMin == null ? "—" : `${data.avgEtaMin.toFixed(1)}m`, icon: <Timer className="h-3 w-3" /> },
    { label: "Emergencias", value: data.emergencies, tone: data.emergencies > 0 ? "danger" : "default", icon: <Siren className="h-3 w-3" />, href: "/admin/dispatch" },
    { label: "Proveedores en línea", value: data.providersOnline, icon: <Truck className="h-3 w-3" />, href: "/admin/proveedores" },
    { label: "Proveedores pendientes", value: data.pendingProviders, tone: data.pendingProviders > 0 ? "warning" : "default", icon: <UserPlus className="h-3 w-3" />, href: "/admin/proveedores" },
    { label: "Pagos fallidos 24h", value: data.failedPayments24h, tone: data.failedPayments24h > 0 ? "danger" : "default", icon: <AlertTriangle className="h-3 w-3" />, href: "/admin/pagos" },
    { label: "Ingresos memb. MTD", value: fmtMoney(data.membershipRevenueMtd), icon: <Wallet className="h-3 w-3" />, href: "/admin/pagos" },
    { label: "Soporte abierto", value: data.openIncidents, tone: data.openIncidents > 0 ? "warning" : "default", icon: <LifeBuoy className="h-3 w-3" />, href: "/admin/soporte" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight text-[hsl(var(--admin-fg))]">Centro de operaciones</h2>
          <p className="mt-0.5 text-[12.5px] text-[hsl(var(--admin-muted))]">
            Visibilidad en tiempo real de servicios, proveedores y pagos.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[hsl(var(--admin-muted))]">
            <span className="admin-pulse-dot" />
            En vivo · auto-refresh
          </span>
          <span className="hidden text-[11px] text-[hsl(var(--admin-muted))] md:inline tabular-nums">
            {new Date().toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>
      </div>

      {/* KPI strip — 5 cols desktop, 2 cols tablet, scroll-x mobile */}
      <div className="admin-scroll-x -mx-1 flex gap-2 px-1 pb-1 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {kpis.map((c, i) => (
          <div key={c.label} className={`min-w-[170px] ${i >= 5 ? "lg:col-start-auto" : ""}`}>
            <KpiCompact {...(c as any)} loading={loading} />
          </div>
        ))}
      </div>

      {/* Map hero + Alerts side */}
      <div className="grid gap-3 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-h-[440px]">
          <AdminLiveMap />
        </div>
        <AlertCenter />
      </div>

      {/* Activity + Quick ops */}
      <div className="grid gap-3 lg:grid-cols-[1.7fr_1fr]">
        <ActivityFeed />
        <QuickOps />
      </div>
    </div>
  );
}
