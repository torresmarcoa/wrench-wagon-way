import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { AlertTriangle, Phone, MessageCircle, ShieldCheck, Info } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { PageMeta } from "@/components/PageMeta";
import { getSosRemainingMs } from "@/lib/sos-cooldown";
import { toast } from "sonner";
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
import { cn } from "@/lib/utils";

export default function Emergency() {
  const nav = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [remainingMs, setRemainingMs] = useState(() => getSosRemainingMs());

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

  function handleSos() {
    const r = getSosRemainingMs();
    if (r > 0) {
      setRemainingMs(r);
      toast.info(`Espera ${Math.ceil(r / 1000)}s antes de enviar otra emergencia`);
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <>
      <PageMeta title="Emergencia · Libra" description="Solicita asistencia inmediata con un solo toque." />
      <div className="relative min-h-screen overflow-hidden bg-[hsl(36_40%_97%)] dark:bg-background">
        {/* Soft warm/blue gradient backdrop */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 60% at 50% 0%, hsl(358 90% 96%) 0%, transparent 60%), radial-gradient(100% 60% at 50% 100%, hsl(210 90% 96%) 0%, transparent 65%)",
          }}
        />
        {/* Ghosted gold Libra scales watermark */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-items-center opacity-[0.06] dark:opacity-[0.08]"
        >
          <svg viewBox="0 0 200 200" className="w-[78%] max-w-[420px]" fill="none" stroke="hsl(40 80% 45%)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M100 30v140" />
            <path d="M70 170h60" />
            <path d="M40 70h120" />
            <path d="M40 70l-18 38a22 22 0 0 0 36 0z" />
            <path d="M160 70l-18 38a22 22 0 0 0 36 0z" />
            <circle cx="100" cy="30" r="4" />
          </svg>
        </div>

        <main className="relative z-10 mx-auto max-w-md px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(7.5rem+env(safe-area-inset-bottom))] flex flex-col items-center text-center">
          {/* Header */}
          <h1 className="text-3xl font-extrabold tracking-tight text-emergency drop-shadow-sm">
            EMERGENCIA
          </h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground max-w-[18rem]">
            Presiona para solicitar asistencia inmediata
          </p>

          {/* The Beacon */}
          <div className="relative mt-8 mb-6 grid place-items-center">
            {/* Pulsing halos */}
            <span
              aria-hidden
              className={cn(
                "absolute h-[230px] w-[230px] rounded-full bg-emergency/25",
                !cooling && "animate-ping",
              )}
              style={{ animationDuration: "2.4s" }}
            />
            <span
              aria-hidden
              className={cn(
                "absolute h-[180px] w-[180px] rounded-full bg-emergency/35",
                !cooling && "animate-ping",
              )}
              style={{ animationDuration: "1.8s" }}
            />
            <button
              onClick={handleSos}
              disabled={cooling}
              aria-label="Activar emergencia SOS"
              className={cn(
                "relative h-[148px] w-[148px] rounded-full grid place-items-center",
                "text-emergency-foreground",
                "transition-transform duration-200 active:scale-95",
                "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emergency/40",
                cooling && "opacity-70",
              )}
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, hsl(358 95% 70%) 0%, hsl(358 78% 52%) 55%, hsl(358 80% 42%) 100%)",
                boxShadow:
                  "0 18px 40px -12px hsl(358 80% 50% / 0.55), 0 0 0 6px hsl(0 0% 100% / 0.7), inset 0 -8px 18px hsl(358 90% 35% / 0.45), inset 0 4px 14px hsl(0 0% 100% / 0.35)",
              }}
            >
              {cooling ? (
                <span className="text-3xl font-black tabular-nums">{remainingSec}s</span>
              ) : (
                <AlertTriangle className="h-16 w-16" strokeWidth={2.6} />
              )}
            </button>
          </div>

          {/* Question + promise */}
          <h2 className="text-[22px] font-bold text-foreground">¿Necesitas Ayuda?</h2>
          <p className="mt-1 text-[13px] text-muted-foreground max-w-[20rem] leading-snug">
            Conectamos con servicios de asistencia en menos de 8 minutos
          </p>

          {/* CTA cards */}
          <div className="mt-5 grid grid-cols-2 gap-3 w-full">
            <a
              href="tel:911"
              className="rounded-2xl bg-card border border-border/60 px-3 py-4 flex flex-col items-center gap-2 shadow-sm hover:shadow-md active:scale-[0.98] transition"
            >
              <span className="h-11 w-11 rounded-full grid place-items-center bg-success/15 text-success">
                <Phone className="h-5 w-5" strokeWidth={2.4} />
              </span>
              <span className="text-sm font-semibold text-foreground">Llamar 911</span>
            </a>
            <button
              type="button"
              onClick={() => nav("/perfil")}
              className="rounded-2xl bg-card border border-border/60 px-3 py-4 flex flex-col items-center gap-2 shadow-sm hover:shadow-md active:scale-[0.98] transition"
            >
              <span className="h-11 w-11 rounded-full grid place-items-center bg-accent-electric/15 text-accent-electric">
                <MessageCircle className="h-5 w-5" strokeWidth={2.4} />
              </span>
              <span className="text-sm font-semibold text-foreground">Chat Ayuda</span>
            </button>
          </div>

          {/* Trust card */}
          <div className="mt-4 w-full rounded-2xl border border-accent-electric/25 bg-accent-electric-soft/80 dark:bg-accent-electric/10 p-4 text-left flex gap-3">
            <span className="h-10 w-10 rounded-xl grid place-items-center bg-accent-electric text-accent-electric-foreground shrink-0">
              <ShieldCheck className="h-5 w-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">Protección Garantizada</p>
              <ul className="mt-1 text-[12px] text-muted-foreground space-y-0.5">
                <li>• Proveedores verificados</li>
                <li>• GPS en tiempo real</li>
                <li>• Soporte 24/7</li>
              </ul>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="mt-3 w-full rounded-xl bg-warning-soft border border-warning/30 px-3 py-2 flex items-start gap-2 text-left">
            <Info className="h-3.5 w-3.5 mt-0.5 text-warning shrink-0" />
            <p className="text-[11px] leading-snug text-warning-foreground/90">
              Solo para emergencias reales. El uso indebido puede generar cargos.
            </p>
          </div>
        </main>

        <BottomNav hideSOS />
      </div>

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
              onClick={() => {
                setConfirmOpen(false);
                nav("/request/new?type=librador&priority=sos");
              }}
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
