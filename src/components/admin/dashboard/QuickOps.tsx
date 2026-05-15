import { Link } from "react-router-dom";
import { Radio, UserRound, Truck, CreditCard, BadgeCheck, LifeBuoy, BarChart3, Wrench } from "lucide-react";

const QUICK = [
  { to: "/admin/dispatch", label: "Despacho", icon: Radio },
  { to: "/admin/clientes", label: "Clientes", icon: UserRound },
  { to: "/admin/proveedores", label: "Proveedores", icon: Truck },
  { to: "/admin/pagos", label: "Pagos", icon: CreditCard },
  { to: "/admin/membresias", label: "Membresías", icon: BadgeCheck },
  { to: "/admin/soporte", label: "Soporte", icon: LifeBuoy },
  { to: "/admin/servicios", label: "Servicios", icon: Wrench },
  { to: "/admin/analiticas", label: "Analíticas", icon: BarChart3 },
];

export function QuickOps() {
  return (
    <div className="admin-card p-4">
      <h3 className="mb-3 text-sm font-semibold">Accesos rápidos</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {QUICK.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex flex-col items-center justify-center gap-1.5 rounded-[var(--admin-radius-sm)] border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface-elevated))] px-2 py-3 text-center transition hover:border-[hsl(var(--admin-accent)/0.4)] hover:bg-[hsl(var(--admin-accent-soft))]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[hsl(var(--admin-subtle))] text-[hsl(var(--admin-navy))] transition group-hover:bg-white group-hover:text-[hsl(var(--admin-accent))]">
              <Icon className="h-4 w-4" />
            </span>
            <span className="text-xs font-medium">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
