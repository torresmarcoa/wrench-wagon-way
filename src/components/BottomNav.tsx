import { memo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, AlertTriangle, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/emergencia", label: "Emergencia", icon: AlertTriangle },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/perfil", label: "Perfil", icon: User },
];

interface BottomNavProps {
  /** Preserved for compatibility with callers that used to hide the floating SOS button. */
  hideSOS?: boolean;
}

function BottomNavImpl({ hideSOS: _hideSOS = false }: BottomNavProps) {
  void _hideSOS;
  const loc = useLocation();

  return (
    <nav className="fixed bottom-2 inset-x-3 z-40 md:hidden pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-4 items-center surface-float rounded-full px-2 py-1.5 relative">
          {items.map((it) => {
            const active = it.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(it.to);
            const Icon = it.icon;
            const isEmergency = it.to === "/emergencia";
            return (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  className={cn(
                    "flex flex-col items-center justify-center gap-[3px] py-1.5 rounded-full",
                    "text-[10px] font-medium tracking-[0.02em]",
                    "transition-colors duration-200 motion-reduce:transition-none",
                    active ? (isEmergency ? "text-emergency" : "text-primary") : "text-muted-foreground/70"
                  )}
                >
                  <span
                    className={cn(
                      "relative grid place-items-center transition-transform duration-200 motion-reduce:transition-none",
                      active && "scale-105"
                    )}
                  >
                    <Icon
                      className="h-[19px] w-[19px]"
                      strokeWidth={active ? 2.2 : 1.7}
                    />
                    {active && (
                      <span className="absolute -bottom-[5px] h-[3px] w-[3px] rounded-full bg-accent-electric" />
                    )}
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

export const BottomNav = memo(BottomNavImpl);
