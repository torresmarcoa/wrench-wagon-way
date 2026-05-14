import type { ServiceType } from "./services";

export type ProviderOperationalState =
  | "offline"
  | "available"
  | "pending_request"
  | "en_route"
  | "arrived"
  | "servicing"
  | "completed";

export const OPERATIONAL_LABEL: Record<ProviderOperationalState, string> = {
  offline: "Desconectado",
  available: "Disponible",
  pending_request: "Solicitud entrante",
  en_route: "En camino",
  arrived: "En sitio",
  servicing: "En servicio",
  completed: "Servicio completado",
};

/** Haversine distance in km between two lat/lng points. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Rough ETA estimate. avgKmh defaults to 35 (urban). */
export function etaMinutes(distKm: number, avgKmh = 35): number {
  if (!Number.isFinite(distKm) || distKm <= 0) return 0;
  return Math.max(1, Math.round((distKm / avgKmh) * 60));
}

/** Estimated payout for a provider given service + distance. */
export function estimatePayout(
  serviceType: ServiceType,
  distKm: number,
  baseFee: number,
  perKmFee: number,
  commissionPct = 15
): number {
  const gross = baseFee + perKmFee * distKm;
  return Math.round(gross * (1 - commissionPct / 100));
}

/** Single shared AudioContext for the incoming-request beep. */
let _audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (_audioCtx) return _audioCtx;
  const Ctor =
    (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  _audioCtx = new Ctor();
  return _audioCtx;
}

/** Play a short two-tone beep to alert the provider of an incoming request. */
export function playIncomingBeep(): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tone = (freq: number, start: number, dur = 0.18) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.25, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    };
    tone(880, 0);
    tone(1320, 0.22);
    tone(880, 0.46);
  } catch {
    /* ignore */
  }
}

export function vibrate(pattern: number | number[] = [180, 80, 180]): void {
  if (typeof navigator === "undefined") return;
  if ("vibrate" in navigator) {
    try {
      (navigator as any).vibrate(pattern);
    } catch {
      /* ignore */
    }
  }
}
