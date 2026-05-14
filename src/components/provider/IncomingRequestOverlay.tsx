import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, MapPin, Clock, DollarSign } from "lucide-react";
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

  return (
    <div className="fixed inset-x-0 top-0 z-[60] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pointer-events-none animate-in slide-in-from-top duration-300">
      <Card className={cn(
        "pointer-events-auto p-4 surface-float shadow-2xl border-2",
        request.priority === "sos" ? "border-emergency" : "border-primary/40"
      )}>
        <div className="flex items-start gap-3">
          {Icon && (
            <div className={cn(
              "h-12 w-12 rounded-2xl grid place-items-center text-white shrink-0",
              svc?.color ?? "bg-primary"
            )}>
              <Icon className="h-6 w-6" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-base capitalize truncate">
                {svc?.label ?? request.service_type}
              </p>
              {request.priority === "sos" && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emergency text-emergency-foreground">SOS</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
              <MapPin className="h-3 w-3" />{request.origin_address ?? "Ubicación marcada"}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-2xl font-bold tabular-nums leading-none">{remaining}</p>
            <p className="text-[10px] text-muted-foreground">seg</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-muted/40 py-2">
            <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><MapPin className="h-3 w-3" />Distancia</p>
            <p className="text-sm font-semibold tabular-nums">{dist != null ? `${dist.toFixed(1)} km` : "—"}</p>
          </div>
          <div className="rounded-lg bg-muted/40 py-2">
            <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Clock className="h-3 w-3" />ETA</p>
            <p className="text-sm font-semibold tabular-nums">{eta != null ? `${eta} min` : "—"}</p>
          </div>
          <div className="rounded-lg bg-muted/40 py-2">
            <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><DollarSign className="h-3 w-3" />Pago est.</p>
            <p className="text-sm font-semibold tabular-nums">${estimatedPayout ?? request.quoted_price ?? "—"}</p>
          </div>
        </div>

        <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
          <div
            className={cn("h-full transition-all", request.priority === "sos" ? "bg-emergency" : "bg-primary")}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3">
          <Button variant="outline" onClick={onReject} className="h-12">
            <X className="h-4 w-4 mr-1" />Rechazar
          </Button>
          <Button onClick={onAccept} className="h-12 bg-success text-success-foreground hover:bg-success/90">
            <Check className="h-4 w-4 mr-1" />Aceptar
          </Button>
        </div>
      </Card>
    </div>
  );
}
