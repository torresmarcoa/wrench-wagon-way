import { memo } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, AlertTriangle, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/perfil", label: "Perfil", icon: User },
];

interface BottomNavProps {
  /** When true, hide the floating SOS button (e.g. when a bottom sheet is fully expanded). */
  hideSOS?: boolean;
}

function BottomNavImpl({ hideSOS = false }: BottomNavProps) {
  const loc = useLocation();
  const nav = useNavigate();

  return (
    <>
      {/* Floating SOS — concentric rings, navy ring + emergency core */}
      <button
        aria-label="Emergencia SOS"
        onClick={() => nav("/request/new?type=librador&priority=sos")}
        className={cn(
          "fixed left-1/2 -translate-x-1/2 bottom-[3.05rem] z-50 h-[54px] w-[54px] rounded-full",
          "bg-emergency text-emergency-foreground grid place-items-center",
          "shadow-emergency ring-[3px] ring-background md:hidden",
          "transition-all duration-300 motion-reduce:transition-none",
          "hover:scale-105 active:scale-95",
          hideSOS && "opacity-0 pointer-events-none translate-y-3 scale-90"
        )}
      >
        <AlertTriangle className="h-[22px] w-[22px]" strokeWidth={2.4} />
      </button>

      <nav className="fixed bottom-2 inset-x-3 z-40 md:hidden pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-3 items-center surface-float rounded-full px-2 py-1.5 relative">
          {items.map((it, i) => {
            const active = it.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(it.to);
            const Icon = it.icon;
            return (
              <li key={it.to} className={cn(i === 1 && "ml-8", i === 0 && "mr-8")}>
                <NavLink
                  to={it.to}
                  className={cn(
                    "flex flex-col items-center justify-center gap-[3px] py-1.5 rounded-full",
                    "text-[10px] font-medium tracking-[0.02em]",
                    "transition-colors duration-200 motion-reduce:transition-none",
                    active ? "text-primary" : "text-muted-foreground/70"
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
    </>
  );
}

export const BottomNav = memo(BottomNavImpl);
