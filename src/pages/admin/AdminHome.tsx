import {
  Activity, Truck, Siren, CheckCircle2, UserPlus, AlertTriangle,
  Wallet, Timer, LifeBuoy, SlidersHorizontal,
} from "lucide-react";
import { ReactNode, useState } from "react";
import { useAdminKpis } from "@/lib/admin/useAdminKpis";
import { KpiCompact } from "@/components/admin/dashboard/KpiCompact";
import { AlertCenter } from "@/components/admin/dashboard/AlertCenter";
import { ActivityFeed } from "@/components/admin/dashboard/ActivityFeed";
import { QuickOps } from "@/components/admin/dashboard/QuickOps";
import { AdminLiveMap } from "@/components/admin/dashboard/AdminLiveMap";
import { ServicesTable } from "@/components/admin/services/ServicesTable";
import { ServiceDetailDrawer } from "@/components/admin/services/ServiceDetailDrawer";
import { ServiceRow } from "@/lib/admin/useServicesQuery";

function fmtMoney(cents: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(cents / 100);
}

export default function AdminDashboardHome() {
  const { data, loading } = useAdminKpis();
  const [selected, setSelected] = useState<ServiceRow | null>(null);

  const kpis: Array<{ label: string; value: ReactNode; icon: ReactNode; href?: string; tone?: "default" | "warning" | "danger" | "success" }> = [
    { label: "Servicios activos", value: data.activeServices, icon: <Activity className="h-3 w-3" />, href: "/admin/dispatch" },
    { label: "Pendientes", value: data.pendingServices, tone: data.pendingServices > 0 ? "warning" : "default", icon: <Timer className="h-3 w-3" />, href: "/admin/servicios" },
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
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-5">
      {/* Header */}
      <div className="admin-hero flex flex-wrap items-end justify-between gap-4 rounded-[var(--admin-radius)] px-5 py-4">
        <div>
          <div className="admin-eyebrow mb-1">Live command center</div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[hsl(var(--admin-fg))] md:text-[28px]">Centro de operaciones</h2>
          <p className="mt-1 max-w-2xl text-[13px] text-[hsl(var(--admin-muted))]">
            Supervisión en tiempo real de servicios, proveedores, pagos y alertas críticas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))] px-3 text-[11px] font-medium text-[hsl(var(--admin-muted))] shadow-[var(--admin-shadow-xs)]">
            <span className="admin-pulse-dot" />
            En vivo · auto-refresh 20s
          </span>
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))] px-3 text-[11px] font-medium text-[hsl(var(--admin-muted))] shadow-[var(--admin-shadow-xs)]">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Operación nacional
          </span>
          <span className="hidden h-8 items-center rounded-full border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface))] px-3 text-[11px] text-[hsl(var(--admin-muted))] shadow-[var(--admin-shadow-xs)] md:inline-flex tabular-nums">
            {new Date().toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>
      </div>

      {/* KPI strip — 5 cols desktop, 2 cols tablet, scroll-x mobile */}
      <div className="admin-scroll-x -mx-1 flex gap-2 px-1 pb-1 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {kpis.map((c, i) => (
          <div key={c.label} className={`min-w-[170px] ${i >= 5 ? "lg:col-start-auto" : ""}`}>
            <KpiCompact {...c} loading={loading} />
          </div>
        ))}
      </div>

      {/* Real-time ops layout */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(360px,0.85fr)]">
        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="admin-eyebrow">Service control</div>
              <h3 className="mt-1 text-[16px] font-semibold tracking-tight text-[hsl(var(--admin-fg))]">Cola operativa</h3>
            </div>
          </div>
          <ServicesTable onRowClick={setSelected} selectedId={selected?.id} />
        </div>
        <div className="space-y-4">
          <div className="h-[300px] xl:h-[360px]">
            <AdminLiveMap />
          </div>
          <AlertCenter />
          <QuickOps />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <ActivityFeed />
        <div className="admin-card p-4">
          <h3 className="text-sm font-semibold text-[hsl(var(--admin-fg))]">Estado de red</h3>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs"><span className="text-[hsl(var(--admin-muted))]">Cobertura activa</span><span className="font-semibold text-[hsl(var(--admin-fg))]">92%</span></div>
            <div className="h-2 rounded-full bg-[hsl(var(--admin-subtle))]"><div className="h-full w-[92%] rounded-full bg-[hsl(var(--admin-success))]" /></div>
            <div className="flex items-center justify-between text-xs"><span className="text-[hsl(var(--admin-muted))]">Carga despacho</span><span className="font-semibold text-[hsl(var(--admin-fg))]">68%</span></div>
            <div className="h-2 rounded-full bg-[hsl(var(--admin-subtle))]"><div className="h-full w-[68%] rounded-full bg-[hsl(var(--admin-accent))]" /></div>
          </div>
        </div>
      </div>
      <ServiceDetailDrawer row={selected} open={!!selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}
