import { memo, useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN, MAP_STYLE_DARK, MAP_STYLE_LIGHT } from "@/lib/mapbox";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Locate, CheckCircle2, X, Phone, MapPinned } from "lucide-react";
import { SUPPORT_HREF, SUPPORT_PHONE_DISPLAY } from "@/lib/support";

mapboxgl.accessToken = MAPBOX_TOKEN;

export type MapMarker = {
  id: string;
  lng: number;
  lat: number;
  color?: string;
  label?: string;
};

interface LiveMapProps {
  className?: string;
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  followUser?: boolean;
  onUserLocation?: (coords: { lng: number; lat: number; accuracy?: number }) => void;
  onAddressResolved?: (address: string) => void;
  onPermissionChange?: (state: "prompt" | "granted" | "denied" | "unknown") => void;
  onManualLocationSelect?: (coords: { lng: number; lat: number }) => void;
  routeCoords?: [number, number][];
  showRecenter?: boolean;
}

type PermissionStateValue = "prompt" | "granted" | "denied" | "unknown";
type LoadState = "loading" | "ready" | "failed";
type GeoErrorKind = "insecure" | "unsupported" | "denied" | "timeout" | "unavailable" | "unknown";

type LocationFix = {
  lng: number;
  lat: number;
  accuracy?: number;
  timestamp: number;
};

type GeoErrorInfo = {
  kind: GeoErrorKind;
  title: string;
  detail: string;
};

const LOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20000,
  maximumAge: 0,
};

function getPreferredStyle() {
  if (typeof window === "undefined") return MAP_STYLE_LIGHT;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? MAP_STYLE_DARK
    : MAP_STYLE_LIGHT;
}

function isLocalhost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isSecureGeolocationContext() {
  if (typeof window === "undefined") return false;
  return window.isSecureContext || isLocalhost(window.location.hostname);
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPad on iPadOS 13+ reports MacIntel + touch
  const iPadOS =
    navigator.platform === "MacIntel" &&
    typeof (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints === "number" &&
    ((navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints ?? 0) > 1;
  return /iPad|iPhone|iPod/.test(ua) || iPadOS;
}

function isIOSSafari() {
  if (!isIOS()) return false;
  const ua = navigator.userAgent || "";
  // Exclude in-app browsers (CriOS, FxiOS, EdgiOS) which behave differently
  return /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA/.test(ua);
}

function getGeoErrorInfo(error: unknown): GeoErrorInfo {
  const code = typeof error === "object" && error && "code" in error ? Number((error as { code?: number }).code) : 0;
  const message = typeof error === "object" && error && "message" in error ? String((error as { message?: string }).message ?? "") : "";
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

function distanceMeters(a: LocationFix, b: LocationFix) {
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

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function createUserMarkerElement() {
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
  dot.style.boxShadow = "0 0 0 5px hsl(var(--background) / 0.92), 0 8px 22px hsl(var(--primary) / 0.35)";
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

function LiveMapImpl({
  className,
  center,
  zoom = 14,
  markers = [],
  followUser = true,
  onUserLocation,
  onAddressResolved,
  onPermissionChange,
  onManualLocationSelect,
  routeCoords,
  showRecenter = true,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const mapReadyRef = useRef(false);
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const markerRefs = useRef<Record<string, mapboxgl.Marker>>({});
  const latestFixRef = useRef<LocationFix | null>(null);
  const lastCameraFixRef = useRef<LocationFix | null>(null);
  const accuracyRef = useRef<number | null>(null);
  const reverseGeocodedRef = useRef(false);
  const initialCenteredRef = useRef(false);
  const centerRef = useRef<[number, number] | undefined>(center);
  const recenterTimerRef = useRef<number | null>(null);
  const locationRequestRef = useRef<(() => void) | null>(null);
  const [userCoords, setUserCoords] = useState<LocationFix | null>(null);
  const [permission, setPermission] = useState<PermissionStateValue>("prompt");
  const [locating, setLocating] = useState(true);
  const [watchActive, setWatchActive] = useState(false);
  const [geoError, setGeoError] = useState<GeoErrorInfo | null>(null);
  const [lastGpsAt, setLastGpsAt] = useState<number | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [attempt, setAttempt] = useState(0);

  // Temporary debug panel. Hide with the panel button or localStorage.setItem('livemap:debug','0').
  const [debug, setDebug] = useState(false);
  const [debugInfo, setDebugInfo] = useState({
    w: 0,
    h: 0,
    zIndex: "auto",
    resizes: 0,
    lastResize: 0,
    tilesLoaded: false,
  });

  centerRef.current = center;

  function updateDebugContainerInfo() {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    setDebugInfo((d) => ({
      ...d,
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      zIndex: cs.zIndex,
    }));
  }

  function updateAccuracyCircle(fix: LocationFix) {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const accuracyMeters = Math.max(8, fix.accuracy ?? 30);
    const metersPerPixel =
      (40075016.686 * Math.cos((fix.lat * Math.PI) / 180)) /
      Math.pow(2, map.getZoom() + 8);
    const radiusPx = Math.max(10, Math.min(220, accuracyMeters / metersPerPixel));
    const data: GeoJSON.Feature = {
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: [fix.lng, fix.lat] },
    };
    const src = map.getSource("user-accuracy") as mapboxgl.GeoJSONSource | undefined;
    if (src) {
      src.setData(data as GeoJSON.Feature);
      if (map.getLayer("user-accuracy")) {
        map.setPaintProperty("user-accuracy", "circle-radius", radiusPx);
      }
      return;
    }
    map.addSource("user-accuracy", { type: "geojson", data: data as GeoJSON.Feature });
    map.addLayer({
      id: "user-accuracy",
      type: "circle",
      source: "user-accuracy",
      paint: {
        "circle-radius": radiusPx,
        "circle-color": "hsl(220, 90%, 56%)",
        "circle-opacity": 0.12,
        "circle-stroke-color": "hsl(220, 90%, 56%)",
        "circle-stroke-opacity": 0.35,
        "circle-stroke-width": 1,
      },
    });
  }

  function syncCameraToUser(fix: LocationFix, immediate = false) {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current || centerRef.current) return;

    const movedEnough = !lastCameraFixRef.current || distanceMeters(lastCameraFixRef.current, fix) > 7;
    if (!immediate && !movedEnough) return;

    if (recenterTimerRef.current) window.clearTimeout(recenterTimerRef.current);
    const animate = () => {
      const activeMap = mapRef.current;
      if (!activeMap || !mapReadyRef.current) return;
      const targetZoom = initialCenteredRef.current ? Math.max(activeMap.getZoom(), 15) : 16;
      const options = {
        center: [fix.lng, fix.lat] as [number, number],
        zoom: targetZoom,
        essential: true,
      };
      if (prefersReducedMotion()) {
        activeMap.jumpTo(options);
      } else if (!initialCenteredRef.current || immediate) {
        activeMap.flyTo({ ...options, speed: 1.15, curve: 1.35 });
      } else {
        activeMap.easeTo({
          ...options,
          duration: 850,
          easing: (t) => 1 - Math.pow(1 - t, 3),
        });
      }
      initialCenteredRef.current = true;
      lastCameraFixRef.current = fix;
    };

    if (immediate || !initialCenteredRef.current) animate();
    else recenterTimerRef.current = window.setTimeout(animate, 550);
  }

  function applyLocationFixToMap(fix: LocationFix, immediateCamera = false) {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    if (!userMarkerRef.current) {
      userMarkerRef.current = new mapboxgl.Marker({ element: createUserMarkerElement(), anchor: "center" })
        .setLngLat([fix.lng, fix.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([fix.lng, fix.lat]);
    }

    if (map.isStyleLoaded()) updateAccuracyCircle(fix);
    else map.once("style.load", () => updateAccuracyCircle(fix));
    syncCameraToUser(fix, immediateCamera);
  }

  const [iosRetryOpen, setIosRetryOpen] = useState(false);

  function executeRetry() {
    setGeoError(null);
    setLocating(true);
    if (locationRequestRef.current) {
      locationRequestRef.current();
    } else {
      window.dispatchEvent(new Event("livemap:request-location"));
    }
  }

  function retryLocation() {
    // On iOS, browsers don't surface a re-prompt UI: if the user blocked
    // permission they must change it in Settings. Show a short checklist
    // before re-invoking getCurrentPosition with the same parameters.
    if (isIOS() && (permission === "denied" || (geoError && (geoError.kind === "denied" || geoError.kind === "timeout" || geoError.kind === "unavailable")))) {
      setIosRetryOpen(true);
      return;
    }
    executeRetry();
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stored = localStorage.getItem("livemap:debug");
    setDebug(stored === "1" || params.get("debug") === "map");
  }, []);

  // init map (re-runs on `attempt` change to retry tile loading)
  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      try { mapRef.current.remove(); } catch {}
      mapRef.current = null;
    }

    mapReadyRef.current = false;
    setLoadState("loading");
    setDebugInfo((d) => ({ ...d, tilesLoaded: false }));
    updateDebugContainerInfo();

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: getPreferredStyle(),
      center: centerRef.current ?? [-99.1332, 19.4326],
      zoom,
      attributionControl: false,
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    const TIMEOUT_MS = 8000;
    const MAX_ATTEMPTS = 3;
    let settled = false;
    const watchdog = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      if (attempt < MAX_ATTEMPTS - 1) {
        console.warn(`[LiveMap] tiles timeout, retrying (attempt ${attempt + 2}/${MAX_ATTEMPTS})`);
        setAttempt((a) => a + 1);
      } else {
        console.error("[LiveMap] failed to load tiles after retries");
        setLoadState("failed");
      }
    }, TIMEOUT_MS);

    const onMapReady = () => {
      settled = true;
      clearTimeout(watchdog);
      mapReadyRef.current = true;
      setLoadState("ready");
      setDebugInfo((d) => ({ ...d, tilesLoaded: true }));
      map.resize();
      requestAnimationFrame(() => map.resize());
      if (latestFixRef.current) applyLocationFixToMap(latestFixRef.current, true);
    };

    map.once("load", onMapReady);
    map.on("error", (e) => {
      console.warn("[LiveMap] map error", e?.error?.message ?? e);
    });
    map.on("style.load", () => {
      if (latestFixRef.current) updateAccuracyCircle(latestFixRef.current);
    });
    map.on("zoom", () => {
      if (latestFixRef.current) updateAccuracyCircle(latestFixRef.current);
    });
    map.on("click", (e) => {
      onManualLocationSelect?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
    });

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => map.setStyle(getPreferredStyle());
    mql.addEventListener("change", onTheme);

    let rafId = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        map.resize();
        const el = containerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const cs = window.getComputedStyle(el);
          setDebugInfo((d) => ({
            ...d,
            w: Math.round(rect.width),
            h: Math.round(rect.height),
            zIndex: cs.zIndex,
            resizes: d.resizes + 1,
            lastResize: Date.now(),
          }));
        }
      });
    });
    ro.observe(containerRef.current);

    // On reconnect, prefer a soft repaint+resize over a full destroy/recreate
    // so markers, user location, and accuracy circle survive. Only escalate
    // to a full reinit if the initial load never succeeded.
    const onOnline = () => {
      if (!mapReadyRef.current) {
        setAttempt((a) => a + 1);
        return;
      }
      try {
        mapRef.current?.resize();
        mapRef.current?.triggerRepaint();
      } catch (e) {
        console.warn("[LiveMap] soft repaint failed, escalating", e);
        setAttempt((a) => a + 1);
      }
    };
    window.addEventListener("online", onOnline);

    return () => {
      clearTimeout(watchdog);
      cancelAnimationFrame(rafId);
      if (recenterTimerRef.current) window.clearTimeout(recenterTimerRef.current);
      ro.disconnect();
      mql.removeEventListener("change", onTheme);
      window.removeEventListener("online", onOnline);
      mapReadyRef.current = false;
      try { map.remove(); } catch {}
      mapRef.current = null;
      userMarkerRef.current = null;
      markerRefs.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // Respond to explicit map targets such as manual search selection.
  useEffect(() => {
    centerRef.current = center;
    const map = mapRef.current;
    if (!map || !mapReadyRef.current || !center) return;
    map.easeTo({
      center,
      zoom,
      duration: 800,
      essential: true,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  }, [center, zoom]);

  // Geolocation: force permission prompt, then start resilient live tracking.
  useEffect(() => {
    if (!followUser) {
      setLocating(false);
      return;
    }

    let mounted = true;
    let permissionStatus: PermissionStatus | null = null;
    let watchId: number | null = null;
    let currentRequestId = 0;
    const reverseAbort = new AbortController();

    const setSafePermission = (state: PermissionStateValue) => {
      if (!mounted) return;
      setPermission(state);
      onPermissionChange?.(state);
    };

    const fail = (info: GeoErrorInfo, error?: unknown) => {
      if (!mounted) return;
      console.error("[LiveMap] geolocation failed", { kind: info.kind, error });
      setGeoError(info);
      setLocating(false);
      if (info.kind === "denied") setSafePermission("denied");
    };

    const unsupported = typeof navigator === "undefined" || !("geolocation" in navigator);
    if (unsupported) {
      fail({
        kind: "unsupported",
        title: "Ubicación no soportada",
        detail: "Este navegador no permite detectar GPS. Selecciona la ubicación manualmente en el mapa.",
      });
      locationRequestRef.current = null;
      return;
    }

    if (!isSecureGeolocationContext()) {
      const ios = isIOS();
      fail({
        kind: "insecure",
        title: ios ? "Safari requiere HTTPS para GPS" : "Geolocation requires HTTPS",
        detail: ios
          ? "Safari de iOS solo entrega ubicación en sitios HTTPS. Abre la app en su dominio HTTPS (no http://) o usa localhost."
          : "Abre la app en HTTPS o localhost para permitir la detección de ubicación.",
      });
      locationRequestRef.current = null;
      return;
    }

    const handlePosition = (pos: GeolocationPosition, immediateCamera = false) => {
      if (!mounted) return;
      const fix: LocationFix = {
        lng: pos.coords.longitude,
        lat: pos.coords.latitude,
        accuracy: pos.coords.accuracy ?? undefined,
        timestamp: pos.timestamp || Date.now(),
      };
      latestFixRef.current = fix;
      accuracyRef.current = fix.accuracy ?? null;
      setUserCoords(fix);
      setLastGpsAt(Date.now());
      setLocating(false);
      setGeoError(null);
      setSafePermission("granted");
      onUserLocation?.({ lng: fix.lng, lat: fix.lat, accuracy: fix.accuracy });
      applyLocationFixToMap(fix, immediateCamera || !initialCenteredRef.current);

      if (!reverseGeocodedRef.current && onAddressResolved) {
        reverseGeocodedRef.current = true;
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${fix.lng},${fix.lat}.json?access_token=${MAPBOX_TOKEN}&language=es&limit=1`;
        fetch(url, { signal: reverseAbort.signal })
          .then((r) => r.json())
          .then((j) => {
            if (!mounted) return;
            const f = j?.features?.[0];
            if (f?.place_name) onAddressResolved(f.place_name);
          })
          .catch((e) => {
            if (e?.name !== "AbortError") console.warn("[LiveMap] reverse geocode failed", e);
          });
      }
    };

    const startWatch = () => {
      if (!mounted || watchId !== null) return;
      try {
        watchId = navigator.geolocation.watchPosition(
          (pos) => handlePosition(pos),
          (err) => {
            const info = getGeoErrorInfo(err);
            console.warn("[LiveMap] watchPosition error", err);
            if (info.kind === "denied") fail(info, err);
            else if (!latestFixRef.current) fail(info, err);
          },
          WATCH_OPTIONS
        );
        setWatchActive(true);
      } catch (e) {
        fail(getGeoErrorInfo(e), e);
      }
    };

    const requestNow = () => {
      if (!mounted) return;
      currentRequestId += 1;
      const reqId = currentRequestId;
      setLocating(true);
      setGeoError(null);

      // iOS Safari can silently never resolve getCurrentPosition if Location
      // Services are off system-wide or the user dismisses the prompt. Add a
      // soft watchdog longer than LOCATION_OPTIONS.timeout so we can show a
      // clear state instead of staying in "Detectando ubicación…" forever.
      const silentWatchdog = window.setTimeout(() => {
        if (!mounted || reqId !== currentRequestId || latestFixRef.current) return;
        const ios = isIOS();
        fail({
          kind: "timeout",
          title: ios ? "Sin respuesta de Safari" : "El navegador no respondió",
          detail: ios
            ? "iOS no entregó ubicación. Verifica Ajustes > Privacidad > Servicios de localización (activos) y Ajustes > Safari > Ubicación = Permitir, luego reintenta."
            : "El navegador no devolvió tu ubicación. Reintenta o selecciona la ubicación manualmente.",
        });
      }, (LOCATION_OPTIONS.timeout ?? 15000) + 3000);

      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            window.clearTimeout(silentWatchdog);
            if (!mounted || reqId !== currentRequestId) return;
            handlePosition(pos, true);
            startWatch();
          },
          (err) => {
            window.clearTimeout(silentWatchdog);
            if (!mounted || reqId !== currentRequestId) return;
            const info = getGeoErrorInfo(err);
            fail(info, err);
            if (info.kind !== "denied" && info.kind !== "insecure") startWatch();
          },
          LOCATION_OPTIONS
        );
      } catch (e) {
        window.clearTimeout(silentWatchdog);
        fail(getGeoErrorInfo(e), e);
      }
    };

    locationRequestRef.current = requestNow;
    window.addEventListener("livemap:request-location", requestNow);

    const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
    if (perms?.query) {
      perms
        .query({ name: "geolocation" as PermissionName })
        .then((status) => {
          if (!mounted) return;
          permissionStatus = status;
          setSafePermission(status.state as PermissionStateValue);
          status.onchange = () => setSafePermission(status.state as PermissionStateValue);
        })
        .catch(() => setSafePermission("unknown"));
    }

    requestNow();

    return () => {
      mounted = false;
      reverseAbort.abort();
      window.removeEventListener("livemap:request-location", requestNow);
      if (permissionStatus) permissionStatus.onchange = null;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      setWatchActive(false);
      locationRequestRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUser, attempt]);

  // markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set<string>();
    markers.forEach((m) => {
      seen.add(m.id);
      const existing = markerRefs.current[m.id];
      if (existing) {
        existing.setLngLat([m.lng, m.lat]);
      } else {
        const el = document.createElement("div");
        el.className =
          "h-7 w-7 rounded-full grid place-items-center text-[10px] font-bold shadow-lg ring-2 ring-background";
        el.style.background = m.color ?? "hsl(var(--primary))";
        el.style.color = "hsl(var(--primary-foreground))";
        if (m.label) el.textContent = m.label;
        markerRefs.current[m.id] = new mapboxgl.Marker({ element: el })
          .setLngLat([m.lng, m.lat])
          .addTo(map);
      }
    });
    Object.keys(markerRefs.current).forEach((k) => {
      if (!seen.has(k)) {
        markerRefs.current[k].remove();
        delete markerRefs.current[k];
      }
    });
  }, [markers]);

  // route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (!routeCoords || routeCoords.length < 2) {
        if (map.getLayer("route")) map.removeLayer("route");
        if (map.getSource("route")) map.removeSource("route");
        return;
      }
      const data: GeoJSON.Feature = {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: routeCoords },
      };
      const src = map.getSource("route") as mapboxgl.GeoJSONSource | undefined;
      if (src) {
        src.setData(data as GeoJSON.Feature);
      } else {
        map.addSource("route", { type: "geojson", data: data as GeoJSON.Feature });
        map.addLayer({
          id: "route",
          type: "line",
          source: "route",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": "hsl(220, 90%, 56%)",
            "line-width": 4,
            "line-opacity": 0.85,
          },
        });
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("style.load", apply);
  }, [routeCoords]);

  function recenter() {
    const map = mapRef.current;
    if (!userCoords) {
      retryLocation();
      return;
    }
    if (!map) return;
    map.flyTo({ center: [userCoords.lng, userCoords.lat], zoom: 16, essential: true, speed: 1.15, curve: 1.35 });
    initialCenteredRef.current = true;
    lastCameraFixRef.current = userCoords;
  }

  // listen to global recenter events (for external floating buttons)
  useEffect(() => {
    const handler = () => recenter();
    window.addEventListener("livemap:recenter", handler);
    return () => window.removeEventListener("livemap:recenter", handler);
  }, [userCoords]);

  const needsLocationAttention = Boolean(geoError) && loadState !== "failed";
  const debugLastGps = lastGpsAt ? `${Math.round((Date.now() - lastGpsAt) / 1000)}s` : "never";

  return (
    <div className={`relative w-full h-full ${className ?? ""}`}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full bg-muted" />
      {!MAPBOX_TOKEN && (
        <div className="absolute inset-0 z-[6] grid place-items-center bg-background text-xs text-muted-foreground">
          Mapa no disponible (token faltante)
        </div>
      )}

      {loadState === "loading" && MAPBOX_TOKEN && (
        <div className="absolute inset-0 z-[5] grid place-items-center bg-gradient-to-br from-muted to-background pointer-events-none">
          <div className="flex flex-col items-center gap-2">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <span className="text-xs text-muted-foreground">Cargando mapa…</span>
          </div>
        </div>
      )}

      {loadState === "failed" && (
        <div className="absolute inset-0 z-[5] grid place-items-center bg-background/95 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center px-6">
            <span className="text-sm font-medium">No se pudo cargar el mapa</span>
            <span className="text-xs text-muted-foreground">Verifica tu conexión e intenta de nuevo.</span>
            <Button size="sm" onClick={() => setAttempt((a) => a + 1)}>Reintentar</Button>
          </div>
        </div>
      )}

      {loadState === "ready" && locating && !geoError && (
        <div className="absolute top-[5.75rem] left-1/2 -translate-x-1/2 z-[8] flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur-xl border border-border/60 shadow-lg pointer-events-none animate-in fade-in slide-in-from-top-2">
          <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-medium text-foreground">Detectando ubicación…</span>
        </div>
      )}

      {needsLocationAttention && geoError && (
        <div className="absolute top-[5.5rem] inset-x-3 z-[9] rounded-2xl bg-card/95 backdrop-blur-xl border border-destructive/30 shadow-lg p-3.5 flex flex-col gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-full bg-destructive/10 grid place-items-center shrink-0">
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{geoError.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{geoError.detail}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={retryLocation} className="gap-1.5 h-9 rounded-full">
              <Locate className="h-3.5 w-3.5" />
              Reintentar
            </Button>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-3 h-9 text-[12px] text-muted-foreground">
              <MapPinned className="h-3.5 w-3.5 text-primary" />
              Toca el mapa para fijar tu ubicación
            </div>
            <a
              href={SUPPORT_HREF}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 h-9 text-[12px] font-medium active:scale-95 transition-transform motion-reduce:transition-none"
              aria-label={`Llamar a soporte ${SUPPORT_PHONE_DISPLAY}`}
            >
              <Phone className="h-3.5 w-3.5" />
              Soporte 24/7
            </a>
          </div>
        </div>
      )}

      {showRecenter && (
        <Button
          size="icon"
          variant="secondary"
          onClick={recenter}
          className="absolute right-3 top-3 rounded-full shadow-elevated z-10"
          aria-label="Centrar en mi ubicación"
        >
          <Locate className="h-4 w-4" />
        </Button>
      )}

      {debug && (
        <div className="absolute left-3 top-[10.25rem] z-[60] pointer-events-auto rounded-md bg-card/95 text-card-foreground border border-border/70 text-[10px] leading-tight font-mono px-2 py-1.5 shadow-lg space-y-0.5 max-w-[72vw] backdrop-blur-xl">
          <div className="font-semibold text-primary">GPS debug</div>
          <div>lat: {userCoords ? userCoords.lat.toFixed(6) : "—"}</div>
          <div>lng: {userCoords ? userCoords.lng.toFixed(6) : "—"}</div>
          <div>accuracy: {userCoords?.accuracy != null ? `±${Math.round(userCoords.accuracy)}m` : "—"}</div>
          <div>fix ts: {userCoords?.timestamp ? new Date(userCoords.timestamp).toISOString().slice(11, 19) + "Z" : "—"}</div>
          <div>permission: {permission}</div>
          <div>gps loading: {locating ? "yes" : "no"}</div>
          <div>watch: {watchActive ? "active" : "inactive"}</div>
          <div>last gps: {debugLastGps}</div>
          <div>error: {geoError?.kind ?? "none"}</div>
          <div>secure (HTTPS): {isSecureGeolocationContext() ? "yes" : "no"}</div>
          <div>iOS: {isIOS() ? (isIOSSafari() ? "Safari" : "in-app") : "no"}</div>
          <div>supported: {typeof navigator !== "undefined" && "geolocation" in navigator ? "yes" : "no"}</div>
          <div>map: {loadState} / ready {mapReadyRef.current ? "yes" : "no"}</div>
          <div>size: {debugInfo.w}×{debugInfo.h}px</div>
          <div>z-index: {debugInfo.zIndex}</div>
          <div>tiles: {debugInfo.tilesLoaded ? "loaded" : "pending"}</div>
          <div>resizes: {debugInfo.resizes}{debugInfo.lastResize ? ` (${Math.round((Date.now() - debugInfo.lastResize) / 1000)}s)` : ""}</div>
          {(debugInfo.w < 50 || debugInfo.h < 50) && (
            <div className="text-destructive font-semibold">container collapsed</div>
          )}
          <div className="flex gap-1 pt-1">
            <button
              onClick={() => mapRef.current?.resize()}
              className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80"
            >resize</button>
            <button
              onClick={retryLocation}
              className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80"
            >gps</button>
            <button
              onClick={() => setAttempt((a) => a + 1)}
              className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80"
            >map</button>
            <button
              onClick={() => { localStorage.setItem("livemap:debug", "0"); setDebug(false); }}
              className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80"
            >hide</button>
          </div>
        </div>
      )}

      {iosRetryOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-retry-title"
          onClick={() => setIosRetryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-card rounded-t-3xl sm:rounded-3xl border border-border/60 shadow-elevated p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] animate-in slide-in-from-bottom-4"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-primary">iOS · Safari</p>
                <h3 id="ios-retry-title" className="text-lg font-semibold tracking-tight">Reintentar ubicación</h3>
              </div>
              <button
                onClick={() => setIosRetryOpen(false)}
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
              {[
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
              ].map((step, i) => (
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
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setIosRetryOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                className="flex-1 gap-1.5"
                onClick={() => {
                  setIosRetryOpen(false);
                  executeRetry();
                }}
              >
                <Locate className="h-4 w-4" />
                Reintentar ahora
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const LiveMap = memo(LiveMapImpl);

