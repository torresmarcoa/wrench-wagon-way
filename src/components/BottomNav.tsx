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
      {/* Floating SOS — hidden when overlapping content (expanded sheet) */}
      <button
        aria-label="Emergencia"
        onClick={() => nav("/request/new?type=librador&priority=sos")}
        className={cn(
          "fixed left-1/2 -translate-x-1/2 bottom-[3.25rem] z-50 h-12 w-12 rounded-full bg-emergency text-emergency-foreground grid place-items-center shadow-[0_8px_24px_-6px_hsl(var(--emergency)/0.55)] hover:scale-105 active:scale-95 transition-all duration-300 md:hidden ring-4 ring-background/95 motion-reduce:transition-none",
          hideSOS && "opacity-0 pointer-events-none translate-y-3 scale-90"
        )}
      >
        <AlertTriangle className="h-5 w-5" strokeWidth={2.2} />
      </button>

      <nav className="fixed bottom-2 inset-x-4 z-40 md:hidden pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-3 items-center bg-card/80 backdrop-blur-2xl border border-white/40 rounded-full shadow-[0_6px_20px_rgba(0,0,0,0.10)] px-1.5 py-1 relative">
          {items.map((it, i) => {
            const active = it.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(it.to);
            const Icon = it.icon;
            return (
              <li key={it.to} className={cn(i === 1 && "ml-7", i === 0 && "mr-7")}>
                <NavLink
                  to={it.to}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] font-medium transition-all duration-200 motion-reduce:transition-none",
                    active ? "text-primary" : "text-muted-foreground/70"
                  )}
                >
                  <Icon
                    className={cn("h-[18px] w-[18px] transition-transform motion-reduce:transition-none", active && "scale-105")}
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <span className="tracking-wide">{it.label}</span>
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
