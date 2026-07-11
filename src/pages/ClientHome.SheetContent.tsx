import { memo } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Clock, Locate, MapPin, Phone } from "lucide-react";

import { REQUEST_STATUS_LABEL, type ServiceType } from "@/lib/services";
import { SUPPORT_HREF } from "@/lib/support";
import { cn } from "@/lib/utils";

/**
 * Memoized contents of the home BottomSheet. Receives only primitive / stable
 * props so that snap-state changes in the parent never cause the heavy content
 * subtree to re-render. Pair every callback prop with `useCallback` upstream.
 */

export type SheetService = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  color: string;
};

export interface SheetActiveRequest {
  id: string;
  status: keyof typeof REQUEST_STATUS_LABEL | string;
  service_type: ServiceType | string;
}

export interface ClientSheetContentProps {
  services: SheetService[];
  hasGps: boolean;
  hasAssistancePoint: boolean;
  hasSearchMarker: boolean;
  userAddress: string | null;
  hasUserCoords: boolean;
  activeRequest: SheetActiveRequest | null;
  isExpanded: boolean;
  onNavigate: (to: string) => void;
  onPrimary: () => void;
  onActive: () => void;
  onRequestLocation: () => void;
  onToggleExpand: () => void;
  onCollapse: () => void;
}


function ClientSheetContentImpl({
  services,
  hasGps,
  hasAssistancePoint,
  hasSearchMarker,
  userAddress,
  hasUserCoords,
  activeRequest,
  isExpanded,
  onNavigate,
  onPrimary,
  onActive,
  onRequestLocation,
  onToggleExpand,
  onCollapse,

}: ClientSheetContentProps) {
  return (
    <>
      {/* Punto de asistencia */}
      <div className="mb-4 flex items-center gap-3 px-1">
        <div className="h-10 w-10 rounded-full bg-accent-electric-soft grid place-items-center shrink-0">
          {hasGps ? (
            <CheckCircle2 className="h-4 w-4 text-accent-electric" strokeWidth={2.4} />
          ) : (
            <MapPin className="h-4 w-4 text-accent-electric" strokeWidth={2.2} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
            Punto de asistencia
          </p>
          {hasSearchMarker ? (
            <p className="text-sm font-medium truncate text-foreground mt-0.5">
              Ubicación seleccionada
              {!hasGps && (
                <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                  (sin GPS)
                </span>
              )}
            </p>
          ) : userAddress ? (
            <p className="text-sm font-medium truncate text-foreground mt-0.5">{userAddress}</p>
          ) : hasUserCoords ? (
            <p className="text-sm font-medium text-foreground mt-0.5">Tu ubicación actual</p>
          ) : (
            <p className="text-sm text-muted-foreground mt-0.5">Detectando ubicación…</p>
          )}
        </div>
      </div>

      {!hasAssistancePoint && (
        <div className="mb-4 rounded-2xl bg-warning-soft px-3.5 py-3 text-[12px] flex items-center gap-2 flex-wrap">
          <p className="flex-1 min-w-[140px] text-foreground/80">Aún sin GPS confirmado.</p>
          <button
            onClick={onRequestLocation}
            aria-label="Reintentar ubicación"
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-card border border-border px-3 py-1.5 text-[11px] font-medium text-foreground active:scale-95 transition-smooth touch-manipulation"
          >
            <Locate className="h-3 w-3" />
            Reintentar
          </button>
          <a
            href={SUPPORT_HREF}
            aria-label="Llamar a soporte 24/7"
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-[11px] font-medium active:scale-95 transition-smooth touch-manipulation"
          >
            <Phone className="h-3 w-3" />
            Soporte
          </a>
        </div>
      )}

      {activeRequest ? (
        <button
          onClick={onActive}
          className={cn(
            "w-full rounded-2xl flex items-center justify-between gap-3 px-4 transition-all duration-200 motion-reduce:transition-none touch-manipulation",
            "bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98]",
            "h-15 min-h-[60px] mb-4"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full bg-warning-foreground/15 grid place-items-center shrink-0">
              <Clock className="h-4 w-4" strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[10px] uppercase tracking-[0.16em] font-semibold opacity-90 leading-none">
                En curso
              </p>
              <p className="text-sm font-semibold truncate leading-tight mt-1">
                {(REQUEST_STATUS_LABEL as Record<string, string>)[activeRequest.status] ??
                  activeRequest.status}
                <span className="opacity-80 font-normal"> · {activeRequest.service_type}</span>
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2.2} />
        </button>
      ) : (
        <button
          onClick={onPrimary}
          disabled={!hasAssistancePoint}
          className={cn(
            "w-full rounded-2xl flex items-center justify-center gap-2 transition-all duration-200 motion-reduce:transition-none touch-manipulation",
            "bg-primary text-primary-foreground hover:bg-primary/95 active:scale-[0.98] shadow-glow",
            "disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none",
            "h-14 mb-4 text-sm font-semibold"
          )}
        >
          Solicitar asistencia
          <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
        </button>
      )}

      <div className="flex items-center justify-between mb-3 mt-1 px-1">
        <h3 className="font-semibold text-sm text-foreground/85 tracking-wide">Servicios</h3>
        <div className="flex items-center gap-1.5">
          <button onClick={onToggleExpand} className="text-xs font-medium text-accent-electric px-2 py-1 rounded-full active:scale-95 transition-transform">
            {isExpanded ? "Ocultar" : "Ver todos"}
          </button>
          <button
            onClick={onCollapse}
            aria-label="Ocultar panel"
            className="h-8 w-8 grid place-items-center rounded-full bg-muted/60 hover:bg-muted text-foreground/70 active:scale-95 transition-all touch-manipulation"
          >
            <ChevronDown className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
      </div>


      <div className="grid grid-cols-4 gap-x-3 gap-y-4">
        {services.map((s) => (
          <button
            key={s.label + s.to}
            onClick={() => onNavigate(s.to)}
            className="group flex flex-col items-center gap-2 py-1 active:scale-[0.94] transition-transform duration-200 motion-reduce:transition-none touch-manipulation select-none"
          >
            <div
              className={cn(
                "h-14 w-14 rounded-2xl grid place-items-center shrink-0 shadow-card",
                "transition-shadow duration-200 group-active:shadow-sm",
                s.color
              )}
            >
              <s.icon className="h-5 w-5 text-white" strokeWidth={2.2} />
            </div>
            <span className="text-[11.5px] font-medium text-foreground/85 leading-tight text-center max-w-full truncate">
              {s.label}
            </span>
          </button>
        ))}
      </div>
    </>

  );
}

export const ClientSheetContent = memo(ClientSheetContentImpl);
