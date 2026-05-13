import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN, MAP_STYLE_DARK, MAP_STYLE_LIGHT } from "@/lib/mapbox";
import { Button } from "@/components/ui/button";
import { Locate } from "lucide-react";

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
  routeCoords?: [number, number][];
  showRecenter?: boolean;
}

function getPreferredStyle() {
  if (typeof window === "undefined") return MAP_STYLE_LIGHT;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? MAP_STYLE_DARK
    : MAP_STYLE_LIGHT;
}

export function LiveMap({
  className,
  center,
  zoom = 14,
  markers = [],
  followUser = true,
  onUserLocation,
  onAddressResolved,
  onPermissionChange,
  routeCoords,
  showRecenter = true,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const markerRefs = useRef<Record<string, mapboxgl.Marker>>({});
  const [userCoords, setUserCoords] = useState<{ lng: number; lat: number } | null>(null);
  const accuracyRef = useRef<number | null>(null);
  const reverseGeocodedRef = useRef(false);
  const [permission, setPermission] = useState<"prompt" | "granted" | "denied" | "unknown">("prompt");
  const [locating, setLocating] = useState(true);
  const initialCenteredRef = useRef(false);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  // Debug mode: enable via ?debug=map or localStorage.setItem('livemap:debug','1')
  const [debug, setDebug] = useState(false);
  const [debugInfo, setDebugInfo] = useState({
    w: 0,
    h: 0,
    zIndex: "auto",
    resizes: 0,
    lastResize: 0,
    tilesLoaded: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const on =
      params.get("debug") === "map" ||
      localStorage.getItem("livemap:debug") === "1";
    setDebug(on);
  }, []);

  // init map (re-runs on `attempt` change to retry)
  useEffect(() => {
    if (!containerRef.current) return;
    // tear down any previous instance before retrying
    if (mapRef.current) {
      try { mapRef.current.remove(); } catch {} 
      mapRef.current = null;
    }
    setLoadState("loading");

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: getPreferredStyle(),
      center: center ?? [-99.1332, 19.4326],
      zoom,
      attributionControl: false,
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    // watchdog: if tiles/style don't load in time, retry up to 3 times then fail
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

    map.once("load", () => {
      settled = true;
      clearTimeout(watchdog);
      setLoadState("ready");
      setDebugInfo((d) => ({ ...d, tilesLoaded: true }));
    });
    map.on("error", (e) => {
      console.warn("[LiveMap] map error", e?.error?.message ?? e);
    });

    // theme switcher
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => map.setStyle(getPreferredStyle());
    mql.addEventListener("change", onTheme);

    // resize observer: keep canvas in sync when parent (e.g. bottom sheet) animates
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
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

    // online recovery: if connection comes back while failed, auto-retry
    const onOnline = () => {
      if (loadState === "failed") setAttempt((a) => a + 1);
    };
    window.addEventListener("online", onOnline);

    return () => {
      clearTimeout(watchdog);
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mql.removeEventListener("change", onTheme);
      window.removeEventListener("online", onOnline);
      try { map.remove(); } catch {}
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // geolocation: permission + live tracking + reverse-geocode
  useEffect(() => {
    if (!followUser || !navigator.geolocation) {
      setLocating(false);
      return;
    }

    // probe permission state if available
    const perms = (navigator as any).permissions;
    if (perms?.query) {
      perms
        .query({ name: "geolocation" as PermissionName })
        .then((status: PermissionStatus) => {
          const s = status.state as "prompt" | "granted" | "denied";
          setPermission(s);
          onPermissionChange?.(s);
          status.onchange = () => {
            const ns = status.state as "prompt" | "granted" | "denied";
            setPermission(ns);
            onPermissionChange?.(ns);
          };
        })
        .catch(() => setPermission("unknown"));
    }

    const updateAccuracyCircle = (c: { lng: number; lat: number }, accuracyMeters: number) => {
      const map = mapRef.current;
      if (!map || !map.isStyleLoaded()) return;
      const metersPerPixel =
        (40075016.686 * Math.cos((c.lat * Math.PI) / 180)) /
        Math.pow(2, map.getZoom() + 8);
      const radiusPx = Math.max(4, accuracyMeters / metersPerPixel);
      const data: GeoJSON.Feature = {
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: [c.lng, c.lat] },
      };
      const src = map.getSource("user-accuracy") as mapboxgl.GeoJSONSource | undefined;
      if (src) {
        src.setData(data as any);
        if (map.getLayer("user-accuracy")) {
          map.setPaintProperty("user-accuracy", "circle-radius", radiusPx);
        }
      } else {
        map.addSource("user-accuracy", { type: "geojson", data: data as any });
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
    };

    const onZoom = () => {
      if (userCoords && accuracyRef.current) {
        updateAccuracyCircle(userCoords, accuracyRef.current);
      }
    };
    const map0 = mapRef.current;
    map0?.on("zoom", onZoom);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const c = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        const acc = pos.coords.accuracy ?? 0;
        accuracyRef.current = acc;
        setUserCoords(c);
        setLocating(false);
        setPermission("granted");
        onPermissionChange?.("granted");
        onUserLocation?.({ ...c, accuracy: acc });

        const map = mapRef.current;
        if (!map) return;

        // pulsing user marker
        if (!userMarkerRef.current) {
          const el = document.createElement("div");
          el.className = "relative h-4 w-4";
          el.innerHTML = `
            <span class="absolute inset-0 rounded-full bg-primary/40 animate-ping"></span>
            <span class="absolute inset-0 rounded-full bg-primary ring-4 ring-background/80 shadow-lg"></span>
          `;
          userMarkerRef.current = new mapboxgl.Marker({ element: el })
            .setLngLat([c.lng, c.lat])
            .addTo(map);
        } else {
          userMarkerRef.current.setLngLat([c.lng, c.lat]);
        }

        if (map.isStyleLoaded()) updateAccuracyCircle(c, acc);
        else map.once("style.load", () => updateAccuracyCircle(c, acc));

        if (!initialCenteredRef.current && !center) {
          map.flyTo({
            center: [c.lng, c.lat],
            zoom: 16,
            essential: true,
            speed: 1.2,
            curve: 1.42,
          });
          initialCenteredRef.current = true;
        }

        // reverse geocode once
        if (!reverseGeocodedRef.current && onAddressResolved) {
          reverseGeocodedRef.current = true;
          const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${c.lng},${c.lat}.json?access_token=${MAPBOX_TOKEN}&language=es&limit=1`;
          fetch(url)
            .then((r) => r.json())
            .then((j) => {
              const f = j?.features?.[0];
              if (f?.place_name) onAddressResolved(f.place_name);
            })
            .catch((e) => console.warn("[LiveMap] reverse geocode failed", e));
        }
      },
      (err) => {
        console.warn("geolocation", err);
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setPermission("denied");
          onPermissionChange?.("denied");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    return () => {
      navigator.geolocation.clearWatch(watchId);
      map0?.off("zoom", onZoom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUser, center, attempt]);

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
          "h-7 w-7 rounded-full grid place-items-center text-[10px] font-bold text-white shadow-lg ring-2 ring-white";
        el.style.background = m.color ?? "hsl(var(--primary))";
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
        src.setData(data as any);
      } else {
        map.addSource("route", { type: "geojson", data: data as any });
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
    if (!map || !userCoords) return;
    map.flyTo({ center: [userCoords.lng, userCoords.lat], zoom: 15, essential: true });
  }

  // listen to global recenter events (for external floating buttons)
  useEffect(() => {
    const handler = () => recenter();
    window.addEventListener("livemap:recenter", handler);
    return () => window.removeEventListener("livemap:recenter", handler);
  }, [userCoords]);

  return (
    <div className={`relative w-full h-full ${className ?? ""}`}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full bg-muted" />
      {!MAPBOX_TOKEN && (
        <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
          Mapa no disponible (token faltante)
        </div>
      )}

      {/* Loading skeleton */}
      {loadState === "loading" && MAPBOX_TOKEN && (
        <div className="absolute inset-0 z-[5] grid place-items-center bg-gradient-to-br from-muted to-background pointer-events-none">
          <div className="flex flex-col items-center gap-2">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <span className="text-xs text-muted-foreground">Cargando mapa…</span>
          </div>
        </div>
      )}

      {/* Failed state with manual retry */}
      {loadState === "failed" && (
        <div className="absolute inset-0 z-[5] grid place-items-center bg-background/95 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center px-6">
            <span className="text-sm font-medium">No se pudo cargar el mapa</span>
            <span className="text-xs text-muted-foreground">Verifica tu conexión e intenta de nuevo.</span>
            <Button size="sm" onClick={() => setAttempt((a) => a + 1)}>Reintentar</Button>
          </div>
        </div>
      )}

      {/* Locating pill */}
      {loadState === "ready" && locating && permission !== "denied" && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[8] flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur-xl border border-white/40 shadow-lg pointer-events-none animate-in fade-in slide-in-from-top-2">
          <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
          <span className="text-xs font-medium text-foreground">Detectando ubicación…</span>
        </div>
      )}

      {/* Permission denied banner */}
      {permission === "denied" && loadState === "ready" && (
        <div className="absolute top-3 inset-x-3 z-[8] rounded-2xl bg-card/95 backdrop-blur-xl border border-destructive/30 shadow-lg p-3 flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="h-9 w-9 rounded-full bg-destructive/10 grid place-items-center shrink-0">
            <Locate className="h-4 w-4 text-destructive" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Activa tu ubicación</p>
            <p className="text-xs text-muted-foreground">
              La necesitamos para enviar asistencia a tu posición exacta.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLocating(true);
              setPermission("prompt");
              navigator.geolocation?.getCurrentPosition(
                () => setAttempt((a) => a + 1),
                () => setPermission("denied"),
                { enableHighAccuracy: true, timeout: 15000 }
              );
            }}
          >
            Reintentar
          </Button>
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

      {/* Debug overlay: ?debug=map or localStorage 'livemap:debug'='1' */}
      {debug && (
        <div className="absolute left-2 top-2 z-[60] pointer-events-auto rounded-md bg-black/80 text-white text-[10px] leading-tight font-mono px-2 py-1.5 shadow-lg space-y-0.5 max-w-[60vw]">
          <div className="font-semibold text-emerald-300">LiveMap debug</div>
          <div>size: {debugInfo.w}×{debugInfo.h}px</div>
          <div>z-index: {debugInfo.zIndex}</div>
          <div>state: {loadState} (try {attempt + 1})</div>
          <div>tiles: {debugInfo.tilesLoaded ? "loaded" : "pending"}</div>
          <div>resizes: {debugInfo.resizes}{debugInfo.lastResize ? ` (${Math.round((Date.now() - debugInfo.lastResize) / 1000)}s ago)` : ""}</div>
          {(debugInfo.w < 50 || debugInfo.h < 50) && (
            <div className="text-red-400 font-semibold">⚠ container collapsed</div>
          )}
          <div className="flex gap-1 pt-1">
            <button
              onClick={() => mapRef.current?.resize()}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20"
            >resize</button>
            <button
              onClick={() => setAttempt((a) => a + 1)}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20"
            >reinit</button>
            <button
              onClick={() => { localStorage.removeItem("livemap:debug"); setDebug(false); }}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20"
            >hide</button>
          </div>
        </div>
      )}
    </div>
  );
}

