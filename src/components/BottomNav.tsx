import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, AlertTriangle, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/perfil", label: "Perfil", icon: User },
];

export function BottomNav() {
  const loc = useLocation();
  const nav = useNavigate();

  return (
    <>
      {/* Floating SOS button */}
      <button
        aria-label="Emergencia"
        onClick={() => nav("/request/new?type=librador")}
        className="fixed left-1/2 -translate-x-1/2 bottom-7 z-50 h-16 w-16 rounded-full bg-gradient-emergency text-emergency-foreground grid place-items-center shadow-emergency animate-pulse-emergency hover:scale-105 active:scale-95 transition-smooth md:hidden"
      >
        <AlertTriangle className="h-7 w-7" strokeWidth={2.5} />
      </button>

      <nav className="fixed bottom-3 inset-x-3 z-40 md:hidden">
        <ul className="grid grid-cols-3 items-center bg-card/95 backdrop-blur-xl border rounded-full shadow-elevated px-2 py-1.5 relative">
          {items.map((it, i) => {
            const active = it.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(it.to);
            const Icon = it.icon;
            // add spacer for SOS button between item 0 and 1
            return (
              <li key={it.to} className={cn(i === 1 && "ml-8", i === 0 && "mr-8")}>
                <NavLink
                  to={it.to}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 py-2 rounded-full text-[10px] font-medium transition-smooth",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <Icon className={cn("h-5 w-5 transition-smooth", active && "scale-110")} />
                  {it.label}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
