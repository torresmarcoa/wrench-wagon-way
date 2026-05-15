import {
  Activity, Truck, Siren, CheckCircle2, UserPlus, AlertTriangle, BadgeCheck,
  Wallet, Timer, LifeBuoy,
} from "lucide-react";
import { useAdminKpis } from "@/lib/admin/useAdminKpis";
import { KpiCard } from "@/components/admin/dashboard/KpiCard";
import { AlertCenter } from "@/components/admin/dashboard/AlertCenter";
import { ActivityFeed } from "@/components/admin/dashboard/ActivityFeed";
import { QuickOps } from "@/components/admin/dashboard/QuickOps";
import { AdminLiveMap } from "@/components/admin/dashboard/AdminLiveMap";

function fmtMoney(cents: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(cents / 100);
}

export default function AdminDashboardHome() {
  const { data, loading } = useAdminKpis();

  const cards = [
    { label: "Servicios activos", value: data.activeServices, icon: <Activity className="h-3.5 w-3.5" />, href: "/admin/dispatch" },
    { label: "Proveedores en línea", value: data.providersOnline, icon: <Truck className="h-3.5 w-3.5" />, href: "/admin/proveedores" },
    { label: "Emergencias", value: data.emergencies, tone: data.emergencies > 0 ? "danger" : "default" as const, icon: <Siren className="h-3.5 w-3.5" />, href: "/admin/dispatch" },
    { label: "Completados hoy", value: data.completedToday, tone: "success" as const, icon: <CheckCircle2 className="h-3.5 w-3.5" />, href: "/admin/analiticas" },
    { label: "Proveedores pendientes", value: data.pendingProviders, tone: data.pendingProviders > 0 ? "warning" : "default" as const, icon: <UserPlus className="h-3.5 w-3.5" />, href: "/admin/proveedores" },
    { label: "Pagos fallidos 24h", value: data.failedPayments24h, tone: data.failedPayments24h > 0 ? "danger" : "default" as const, icon: <AlertTriangle className="h-3.5 w-3.5" />, href: "/admin/pagos" },
    { label: "Membresías activas", value: data.activeMemberships, icon: <BadgeCheck className="h-3.5 w-3.5" />, href: "/admin/membresias" },
    { label: "Ingresos memb. (MTD)", value: fmtMoney(data.membershipRevenueMtd), icon: <Wallet className="h-3.5 w-3.5" />, href: "/admin/pagos" },
    { label: "ETA promedio", value: data.avgEtaMin == null ? "—" : `${data.avgEtaMin.toFixed(1)} min`, icon: <Timer className="h-3.5 w-3.5" /> },
    { label: "Soporte abierto", value: data.openIncidents, tone: data.openIncidents > 0 ? "warning" : "default" as const, icon: <LifeBuoy className="h-3.5 w-3.5" />, href: "/admin/soporte" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Centro de operaciones</h2>
          <p className="mt-0.5 text-sm text-[hsl(var(--admin-muted))]">
            Visibilidad en tiempo real de servicios, proveedores y pagos.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[hsl(var(--admin-border))] bg-white px-3 py-1.5 text-xs text-[hsl(var(--admin-muted))]">
          <span className="admin-pulse-dot" />
          <span>En vivo · refresco automático</span>
        </div>
      </div>

      {/* KPI strip */}
      <div className="admin-scroll-x -mx-1 flex gap-3 px-1 pb-1 md:grid md:grid-cols-5 md:gap-3">
        {cards.map((c) => (
          <div key={c.label} className="md:contents">
            <div className="md:[&>*]:h-full">
              <KpiCard {...(c as any)} loading={loading} />
            </div>
          </div>
        ))}
      </div>

      {/* Map + Alerts */}
      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <AdminLiveMap />
        <AlertCenter />
      </div>

      {/* Activity + Quick ops */}
      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <ActivityFeed />
        <QuickOps />
      </div>
    </div>
  );
}
