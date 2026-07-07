import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "./Logo";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Bell, ArrowLeft, AlertTriangle } from "lucide-react";
import { RoleSwitcher } from "./RoleSwitcher";
import { cn } from "@/lib/utils";
import { getSosRemainingMs } from "@/lib/sos-cooldown";
import { toast } from "sonner";

interface AppHeaderProps {
  /** Show a back button on the left. Pass `true` to use history.back(), or a route string to navigate there. */
  back?: boolean | string;
  /** Optional title shown next to the back button instead of the logo. */
  title?: string;
}

export function AppHeader({ back, title }: AppHeaderProps = {}) {
  const { user, role } = useAuth();
  const nav = useNavigate();
  const [sosRemainingMs, setSosRemainingMs] = useState(() => getSosRemainingMs());
  const label = role === "admin" ? "Admin" : role === "proveedor" ? "Proveedor" : "Cliente";
  const sosCooling = sosRemainingMs > 0;
  const sosRemainingSec = Math.ceil(sosRemainingMs / 1000);

  useEffect(() => {
    if (sosRemainingMs <= 0) return;
    const id = window.setInterval(() => {
      const remaining = getSosRemainingMs();
      setSosRemainingMs(remaining);
      if (remaining <= 0) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [sosRemainingMs > 0]);

  const handleBack = () => {
    if (typeof back === "string") nav(back);
    else if (window.history.length > 1) nav(-1);
    else nav("/");
  };

  const handleSosTap = useCallback(() => {
    const remaining = getSosRemainingMs();
    if (remaining > 0) {
      setSosRemainingMs(remaining);
      toast.info(`Espera ${Math.ceil(remaining / 1000)}s antes de enviar otra emergencia`);
      return;
    }
    nav("/emergencia");
  }, [nav]);

  return (
    <header className="bg-gradient-primary text-primary-foreground sticky top-0 z-40 shadow-elevated">
      <div className="container flex h-16 items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {back && (
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full -ml-2 shrink-0 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              onClick={handleBack}
              aria-label="Volver"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {title ? (
            <h1 className="font-semibold text-base truncate">{title}</h1>
          ) : (
            <Link to="/" className="flex items-center"><Logo /></Link>
          )}
        </div>
        {user && (
          <div className="flex items-center gap-1.5 shrink-0">
            <RoleSwitcher />
            <span className="hidden sm:inline text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 text-primary-foreground font-semibold backdrop-blur">{label}</span>
            {role === "cliente" && (
              <button
                onClick={handleSosTap}
                disabled={sosCooling}
                aria-label="Emergencia SOS"
                className={cn(
                  "h-10 px-3 rounded-full bg-emergency text-emergency-foreground inline-flex items-center gap-1.5",
                  "shadow-emergency active:scale-95 transition-smooth touch-manipulation",
                  "disabled:opacity-70 disabled:grayscale"
                )}
              >
                <AlertTriangle className="h-4 w-4" strokeWidth={2.5} />
                <span className="text-xs font-bold tabular-nums">{sosCooling ? `${sosRemainingSec}s` : "SOS"}</span>
              </button>
            )}
            <Button variant="ghost" size="icon" className="rounded-full text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" asChild>
              <Link to="/notificaciones"><Bell className="h-4 w-4" /></Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
