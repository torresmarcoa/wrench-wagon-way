import { memo, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, AlertTriangle, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getSosRemainingMs, SOS_COOLDOWN_MS } from "@/lib/sos-cooldown";
import { toast } from "sonner";

const items = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/emergencia", label: "Emergencia", icon: AlertTriangle },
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [remainingMs, setRemainingMs] = useState(() => getSosRemainingMs());

  // Tick the cooldown countdown every second while active.
  useEffect(() => {
    if (remainingMs <= 0) return;
    const id = window.setInterval(() => {
      const r = getSosRemainingMs();
      setRemainingMs(r);
      if (r <= 0) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [remainingMs > 0]);

  const cooling = remainingMs > 0;
  const remainingSec = Math.ceil(remainingMs / 1000);

  function handleSosTap() {
    const r = getSosRemainingMs();
    if (r > 0) {
      setRemainingMs(r);
      toast.info(`Espera ${Math.ceil(r / 1000)}s antes de enviar otra emergencia`);
      return;
    }
    nav("/emergencia");
  }

  function confirmSos() {
    setConfirmOpen(false);
    nav("/request/new?type=librador&priority=sos");
  }

  return (
    <>
      {/* Floating SOS — píldora superior derecha, siempre visible */}
      <button
        aria-label="Emergencia SOS"
        onClick={handleSosTap}
        disabled={cooling}
        style={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
        className={cn(
          "fixed right-3 z-[70] h-11 pl-3 pr-4 rounded-full md:hidden",
          "bg-emergency text-emergency-foreground inline-flex items-center gap-1.5",
          "shadow-emergency ring-2 ring-background",
          "transition-all duration-300 motion-reduce:transition-none",
          "hover:scale-105 active:scale-95 font-bold text-[13px] tracking-wide",
          cooling && "opacity-70 grayscale"
        )}
      >
        {cooling ? (
          <>
            <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.6} />
            <span className="tabular-nums">{remainingSec}s</span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2.6} />
            <span>SOS</span>
          </>
        )}
      </button>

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

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <div className="mx-auto h-12 w-12 rounded-full bg-emergency/10 text-emergency grid place-items-center mb-2">
              <AlertTriangle className="h-6 w-6" strokeWidth={2.4} />
            </div>
            <AlertDialogTitle className="text-center">¿Activar emergencia?</AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              Se enviará tu ubicación al librador más cercano de inmediato. Úsalo solo si necesitas asistencia urgente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center gap-2">
            <AlertDialogCancel className="flex-1">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmSos}
              className="flex-1 bg-emergency text-emergency-foreground hover:bg-emergency/90"
            >
              Sí, emergencia
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export const BottomNav = memo(BottomNavImpl);
