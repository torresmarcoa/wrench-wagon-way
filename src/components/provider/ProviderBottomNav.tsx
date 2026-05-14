import { memo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, Wrench, DollarSign, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/proveedor", label: "Inicio", icon: Home, exact: true },
  { to: "/proveedor/servicios", label: "Servicios", icon: Wrench },
  { to: "/proveedor/ganancias", label: "Ganancias", icon: DollarSign },
  { to: "/proveedor/perfil", label: "Perfil", icon: User },
];

function ProviderBottomNavImpl() {
  const loc = useLocation();
  return (
    <nav className="fixed bottom-2 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-4 items-center surface-float rounded-full px-2 py-1.5">
        {items.map((it) => {
          const active = it.exact ? loc.pathname === it.to : loc.pathname.startsWith(it.to);
          const Icon = it.icon;
          return (
            <li key={it.to}>
              <NavLink
                to={it.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-[3px] py-1.5 rounded-full",
                  "text-[10px] font-medium tracking-[0.02em] transition-colors",
                  active ? "text-primary" : "text-muted-foreground/70"
                )}
              >
                <span className={cn("relative grid place-items-center transition-transform", active && "scale-105")}>
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.7} />
                  {active && <span className="absolute -bottom-[5px] h-[3px] w-[3px] rounded-full bg-accent-electric" />}
                </span>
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
