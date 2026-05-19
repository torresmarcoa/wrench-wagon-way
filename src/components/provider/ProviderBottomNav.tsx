import { memo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Map as MapIcon, ListChecks, BarChart3, Camera, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/proveedor",            label: "Mapa",       icon: MapIcon, exact: true },
  { to: "/proveedor/servicios",  label: "Servicios",  icon: ListChecks },
  { to: "/proveedor/ganancias",  label: "Ganancias",  icon: BarChart3 },
  { to: "/proveedor/evidencia",  label: "Evidencia",  icon: Camera },
  { to: "/proveedor/perfil",     label: "Perfil",     icon: User },
];

/** Operational bottom dock — dark, compact, fleet-tool feel. */
function ProviderBottomNavImpl() {
  const loc = useLocation();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul
        className="grid grid-cols-5 items-stretch border-t"
        style={{
          background: "linear-gradient(180deg, hsl(222 36% 11% / 0.96), hsl(222 47% 7% / 0.98))",
          borderColor: "hsl(var(--op-line))",
          backdropFilter: "blur(12px)",
        }}
      >
        {items.map((it) => {
          const active = it.exact ? loc.pathname === it.to : loc.pathname.startsWith(it.to);
          const Icon = it.icon;
          return (
            <li key={it.to} className="relative">
              <NavLink
                to={it.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5",
                  "text-[10px] font-semibold tracking-[0.04em] uppercase transition-colors",
                  active ? "text-[hsl(var(--op-blue))]" : "text-[hsl(var(--op-muted))]"
                )}
              >
                {active && (
                  <span
                    className="absolute top-0 left-3 right-3 h-[2px] rounded-b-full"
                    style={{ background: "hsl(var(--op-blue))" }}
                  />
                )}
                <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.4 : 1.8} />
                <span>{it.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export const ProviderBottomNav = memo(ProviderBottomNavImpl);
