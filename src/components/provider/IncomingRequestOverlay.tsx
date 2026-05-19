import { useEffect, useRef, useState } from "react";
import { Check, X, MapPin, Clock, DollarSign, Zap, AlertOctagon } from "lucide-react";
import { getService } from "@/lib/services";
import { distanceKm, etaMinutes, playIncomingBeep, vibrate } from "@/lib/provider";
import { cn } from "@/lib/utils";

export type IncomingRequest = {
  id: string;
  service_type: string;
  origin_lat: number;
  origin_lng: number;
  origin_address?: string | null;
  quoted_price?: number | null;
  customerName?: string;
  priority?: "normal" | "sos";
};

interface Props {
  request: IncomingRequest;
  providerLocation: { lat: number; lng: number } | null;
  /** Seconds until the overlay auto-dismisses. Defaults to 25. */
  countdownSec?: number;
  estimatedPayout?: number;
  onAccept: () => void;
  onReject: () => void;
}

/**
 * Operational incoming-request overlay. Designed to feel urgent and
 * highly actionable — large tap targets, prominent payout, animated
 * countdown ring. Uses the provider-scoped dark op tokens.
 */
export function IncomingRequestOverlay({
  request,
  providerLocation,
  countdownSec = 25,
  estimatedPayout,
  onAccept,
  onReject,
}: Props) {
  const [remaining, setRemaining] = useState(countdownSec);
  const alertedRef = useRef(false);
  const svc = (() => {
    try { return getService(request.service_type as any); } catch { return null; }
  })();
  const sos = request.priority === "sos";

  useEffect(() => {
    if (alertedRef.current) return;
    alertedRef.current = true;
    playIncomingBeep();
    vibrate([220, 90, 220]);
  }, [request.id]);

  useEffect(() => {
    setRemaining(countdownSec);
    const id = window.setInterval(() => {
      setRemaining((s) => {
        if (s <= 1) {
          window.clearInterval(id);
          onReject();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id]);

  const dist = providerLocation
    ? distanceKm(providerLocation, { lat: request.origin_lat, lng: request.origin_lng })
    : null;
  const eta = dist != null ? etaMinutes(dist) : null;
  const Icon = svc?.icon;
  const pct = (remaining / countdownSec) * 100;
  const payout = estimatedPayout ?? request.quoted_price ?? null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pointer-events-none animate-in slide-in-from-top duration-300"
    >
      <div
        className={cn(
          "pointer-events-auto op-float op-incoming-ring rounded-2xl p-4",
          sos && "sos",
        )}
      >
        {/* Top row: urgency chip + countdown */}
        <div className="flex items-center justify-between">
          <span className={cn("op-chip", sos ? "op-chip--red" : "op-chip--amber")}>
            {sos ? <AlertOctagon className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
            {sos ? "SOS · Prioritario" : "Nueva solicitud"}
          </span>
          <div className="flex items-center gap-2">
            <div
              className="text-[10.5px] font-semibold uppercase tracking-wider"
              style={{ color: "hsl(var(--op-muted))" }}
            >
              expira
            </div>
            <div
              className="rounded-md px-2 py-1 text-base font-bold tabular-nums"
              style={{
                background: sos ? "hsl(var(--op-red))" : "hsl(var(--op-amber))",
                color: sos ? "white" : "hsl(35 100% 10%)",
                minWidth: 38, textAlign: "center",
              }}
            >
              {remaining}s
            </div>
          </div>
        </div>

        {/* Service header */}
        <div className="mt-3 flex items-start gap-3">
          {Icon && (
            <div
              className="h-14 w-14 rounded-2xl grid place-items-center shrink-0"
              style={{
                background: "hsl(var(--op-blue-soft))",
                color: "hsl(var(--op-blue))",
                border: "1px solid hsl(var(--op-blue) / 0.35)",
              }}
            >
              <Icon className="h-7 w-7" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p
              className="font-bold text-lg leading-tight capitalize truncate"
              style={{ color: "hsl(var(--op-fg))" }}
            >
              {svc?.label ?? request.service_type}
            </p>
            <p
              className="text-xs truncate flex items-center gap-1 mt-1"
              style={{ color: "hsl(var(--op-muted))" }}
            >
              <MapPin className="h-3 w-3" />
              {request.origin_address ?? "Ubicación marcada"}
            </p>
          </div>
        </div>

        {/* Payout strip */}
        <div
          className="mt-3 rounded-xl flex items-center justify-between px-3 py-2.5"
          style={{
            background: "hsl(var(--op-green-soft))",
            border: "1px solid hsl(var(--op-green) / 0.35)",
          }}
        >
          <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--op-green))" }}>
            <DollarSign className="h-3.5 w-3.5" /> Pago estimado
          </span>
          <span className="text-2xl font-bold tabular-nums" style={{ color: "hsl(var(--op-fg))" }}>
            ${payout != null ? Number(payout).toLocaleString("es-MX") : "—"}
          </span>
        </div>

        {/* Metrics */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="op-stat">
            <div className="op-stat__label flex items-center gap-1"><MapPin className="h-3 w-3" />Distancia</div>
            <div className="op-stat__value">{dist != null ? `${dist.toFixed(1)} km` : "—"}</div>
          </div>
          <div className="op-stat">
            <div className="op-stat__label flex items-center gap-1"><Clock className="h-3 w-3" />ETA</div>
            <div className="op-stat__value">{eta != null ? `${eta} min` : "—"}</div>
          </div>
        </div>

        {/* Countdown bar */}
        <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--op-line))" }}>
          <div
            className="h-full transition-all"
            style={{
              width: `${pct}%`,
              background: sos ? "hsl(var(--op-red))" : "hsl(var(--op-amber))",
            }}
          />
        </div>

        {/* Actions */}
        <div className="grid grid-cols-[1fr_1.4fr] gap-2 mt-3">
          <button onClick={onReject} className="op-action op-action--ghost">
            <X className="h-4 w-4" />Rechazar
          </button>
          <button onClick={onAccept} className="op-action op-action--success">
            <Check className="h-5 w-5" />Aceptar trabajo
          </button>
        </div>
      </div>
    </div>
  );
}
