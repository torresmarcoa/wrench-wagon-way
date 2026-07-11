import { MAP_STYLE_DARK, MAP_STYLE_LIGHT } from "@/lib/mapbox";
import type { GeoErrorInfo, LocationFix } from "./types";

// Primer intento rápido: permite caché reciente y baja precisión para pintar
// la ubicación cuanto antes (útil en desktop/Wi-Fi y en móviles sin fix GPS previo).
export const FAST_LOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 8000,
  maximumAge: 60_000,
};

// Intento de alta precisión: se lanza después del fix rápido para refinar.
export const LOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20000,
  maximumAge: 10_000,
};

export const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 30000,
  maximumAge: 5_000,
};

export function getPreferredStyle() {
  if (typeof document === "undefined") return MAP_STYLE_LIGHT;
  return document.documentElement.classList.contains("dark")
    ? MAP_STYLE_DARK
    : MAP_STYLE_LIGHT;
}

function isLocalhost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function isSecureGeolocationContext() {
  if (typeof window === "undefined") return false;
  return window.isSecureContext || isLocalhost(window.location.hostname);
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const iPadOS =
    navigator.platform === "MacIntel" &&
    typeof (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints === "number" &&
    ((navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints ?? 0) > 1;
  return /iPad|iPhone|iPod/.test(ua) || iPadOS;
}

export function isIOSSafari() {
  if (!isIOS()) return false;
  const ua = navigator.userAgent || "";
  return /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA/.test(ua);
}

export function getGeoErrorInfo(error: unknown): GeoErrorInfo {
  const code =
    typeof error === "object" && error && "code" in error
      ? Number((error as { code?: number }).code)
      : 0;
  const message =
    typeof error === "object" && error && "message" in error
      ? String((error as { message?: string }).message ?? "")
      : "";
  const ios = isIOS();

  if (code === 1) {
    return {
      kind: "denied",
      title: "Activa tu ubicación",
      detail: ios
        ? "Permiso bloqueado en Safari. Ve a Ajustes > Safari > Ubicación, o Ajustes > Privacidad > Servicios de localización > Safari y selecciona “Permitir”."
        : "Permiso de ubicación denegado. Habilita la ubicación para este sitio en los ajustes del navegador.",
    };
  }
  if (code === 2) {
    return {
      kind: "unavailable",
      title: "GPS no disponible",
      detail: ios
        ? "Servicios de localización podrían estar desactivados. Activa Ajustes > Privacidad > Servicios de localización y vuelve a intentar."
        : "No pudimos leer tu señal GPS. Verifica que la ubicación del sistema esté activa y haya señal.",
    };
  }
  if (code === 3) {
    return {
      kind: "timeout",
      title: "La ubicación tardó demasiado",
      detail: ios
        ? "Safari no respondió a tiempo. Sal y reabre la pestaña, o muévete a un lugar con mejor señal y reintenta."
        : "Intenta de nuevo en un lugar con mejor señal o activa la ubicación precisa.",
    };
  }
  return {
    kind: "unknown",
    title: "No pudimos detectar tu ubicación",
    detail: message || "El navegador bloqueó o interrumpió la detección GPS.",
  };
}

export function distanceMeters(a: LocationFix, b: LocationFix) {
  const earth = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return earth * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function createUserMarkerElement() {
  const root = document.createElement("div");
  root.setAttribute("aria-label", "Ubicación actual");
  root.style.position = "relative";
  root.style.width = "40px";
  root.style.height = "40px";
  root.style.display = "grid";
  root.style.placeItems = "center";
  root.style.transition = prefersReducedMotion()
    ? "none"
    : "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)";

  const ripple = document.createElement("span");
  ripple.style.position = "absolute";
  ripple.style.inset = "7px";
  ripple.style.borderRadius = "9999px";
  ripple.style.background = "hsl(var(--primary) / 0.28)";
  ripple.style.boxShadow = "0 0 0 1px hsl(var(--primary) / 0.18)";

  const dot = document.createElement("span");
  dot.style.position = "relative";
  dot.style.width = "16px";
  dot.style.height = "16px";
  dot.style.borderRadius = "9999px";
  dot.style.background = "hsl(var(--primary))";
  dot.style.boxShadow =
    "0 0 0 5px hsl(var(--background) / 0.92), 0 8px 22px hsl(var(--primary) / 0.35)";
  dot.style.border = "2px solid hsl(var(--primary-foreground))";

  root.append(ripple, dot);
  if (!prefersReducedMotion()) {
    ripple.animate(
      [
        { transform: "scale(0.65)", opacity: 0.75 },
        { transform: "scale(1.9)", opacity: 0 },
      ],
      { duration: 1800, iterations: Infinity, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
  }
  return root;
}

export function createPoiMarkerElement(color?: string, label?: string) {
  const el = document.createElement("div");
  el.className =
    "h-7 w-7 rounded-full grid place-items-center text-[10px] font-bold shadow-lg ring-2 ring-background";
  el.style.background = color ?? "hsl(var(--primary))";
  el.style.color = "hsl(var(--primary-foreground))";
  if (label) el.textContent = label;
  return el;
}
