import { NavLink, useLocation } from "react-router-dom";
import { Home, AlertTriangle, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/request/new?type=librador", label: "Emergencia", icon: AlertTriangle, emergency: true },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/perfil", label: "Perfil", icon: User },
];

export function BottomNav() {
  const loc = useLocation();
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t shadow-elevated md:hidden">
      <ul className="grid grid-cols-4">
        {items.map((it) => {
          const path = it.to.split("?")[0];
          const active = path === "/" ? loc.pathname === "/" : loc.pathname.startsWith(path);
          const Icon = it.icon;
          return (
            <li key={it.label}>
              <NavLink
                to={it.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-smooth",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  it.emergency && "text-emergency"
                )}
              >
                <Icon className={cn("h-5 w-5", it.emergency && active && "fill-emergency/10")} />
                {it.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
