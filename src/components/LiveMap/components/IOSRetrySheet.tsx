import { CheckCircle2, Locate, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PermissionStateValue } from "../types";

interface Props {
  open: boolean;
  permission: PermissionStateValue;
  onClose: () => void;
  onRetry: () => void;
}

const STEPS = [
  {
    t: "Activa Servicios de Localización",
    d: "Ajustes → Privacidad y Seguridad → Servicios de localización → ON.",
  },
  {
    t: "Permite ubicación a Safari",
    d: "Ajustes → Safari → Ubicación → “Permitir” o “Preguntar”.",
  },
  {
    t: "Recarga o reabre la pestaña",
    d: "Si denegaste antes, cierra esta pestaña y vuelve a abrirla para que Safari pida permiso de nuevo.",
  },
];

export function IOSRetrySheet({ open, permission, onClose, onRetry }: Props) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-retry-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-card rounded-t-3xl sm:rounded-3xl border border-border/60 shadow-elevated p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] animate-in slide-in-from-bottom-4"
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-primary">
              iOS · Safari
            </p>
            <h3 id="ios-retry-title" className="text-lg font-semibold tracking-tight">
              Reintentar ubicación
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="h-9 w-9 -mr-2 -mt-1 rounded-full hover:bg-muted grid place-items-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-4">
          Sigue estos pasos en iOS y vuelve aquí. Estado actual del permiso:{" "}
          <span className="font-mono font-semibold text-foreground">{permission}</span>
        </p>

        <ol className="space-y-3 mb-5">
          {STEPS.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className="h-7 w-7 rounded-full bg-primary/10 text-primary grid place-items-center font-semibold text-xs shrink-0">
                {i + 1}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight">{step.t}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.d}</p>
              </div>
            </li>
          ))}
        </ol>

        {permission === "granted" && (
          <div className="mb-3 flex items-center gap-2 text-xs text-success bg-success-soft border border-success/20 rounded-xl px-3 py-2">
            <CheckCircle2 className="h-4 w-4" />
            Permiso concedido. Puedes reintentar.
          </div>
        )}

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="flex-1 gap-1.5" onClick={onRetry}>
            <Locate className="h-4 w-4" />
            Reintentar ahora
          </Button>
        </div>
      </div>
    </div>
  );
}
