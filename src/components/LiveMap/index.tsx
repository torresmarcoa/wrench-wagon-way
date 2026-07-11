import { memo, useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN } from "@/lib/mapbox";

import type {
  GeoErrorInfo,
  LiveMapProps,
  LoadState,
  LocationFix,
  PermissionStateValue,
} from "./types";
import {
  LOCATION_OPTIONS,
  FAST_LOCATION_OPTIONS,
  WATCH_OPTIONS,
  createPoiMarkerElement,
  createUserMarkerElement,
  distanceMeters,
  getGeoErrorInfo,
  getPreferredStyle,
  isIOS,
  isSecureGeolocationContext,
  prefersReducedMotion,
} from "./utils";
import { GeoErrorBanner } from "./components/GeoErrorBanner";
import { IOSRetrySheet } from "./components/IOSRetrySheet";
import { RecenterFab } from "./components/RecenterFab";
import { LoadingOverlay, LocatingBadge, MapErrorOverlay } from "./components/Overlays";
import { DebugPanel } from "./components/DebugPanel";

mapboxgl.accessToken = MAPBOX_TOKEN;

export type { MapMarker } from "./types";

function LiveMapImpl({
  className,
  center,
  zoom = 14,
  markers = [],
  followUser = true,
  autoCenterOnUser = true,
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
  const [iosRetryOpen, setIosRetryOpen] = useState(false);
  const [followMode, setFollowMode] = useState<boolean>(autoCenterOnUser);
  const followModeRef = useRef<boolean>(autoCenterOnUser);
  const userGestureRef = useRef(false);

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
    if (!map || !mapReadyRef.current) return;
    // Cuando el usuario fijó un centro externo (búsqueda), no interferimos salvo follow activo.
    if (centerRef.current && !followModeRef.current) return;
    if (!autoCenterOnUser && !followModeRef.current) return;

    const movedEnough =
      !lastCameraFixRef.current || distanceMeters(lastCameraFixRef.current, fix) > 7;
    if (!immediate && !movedEnough && !followModeRef.current) return;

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
      userMarkerRef.current = new mapboxgl.Marker({
        element: createUserMarkerElement(),
        anchor: "center",
      })
        .setLngLat([fix.lng, fix.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([fix.lng, fix.lat]);
    }

    if (map.isStyleLoaded()) updateAccuracyCircle(fix);
    else map.once("style.load", () => updateAccuracyCircle(fix));
    syncCameraToUser(fix, immediateCamera);
  }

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
    if (
      isIOS() &&
      (permission === "denied" ||
        (geoError &&
          (geoError.kind === "denied" ||
            geoError.kind === "timeout" ||
            geoError.kind === "unavailable")))
    ) {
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
      try {
        mapRef.current.remove();
      } catch {
        /* map cleanup is best-effort */
      }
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
        console.warn(
          `[LiveMap] tiles timeout, retrying (attempt ${attempt + 2}/${MAX_ATTEMPTS})`
        );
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
      if (latestFixRef.current) applyLocationFixToMap(latestFixRef.current, autoCenterOnUser);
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

    // Cualquier interacción manual del usuario desactiva el modo "seguir".
    const disableFollowOnUserGesture = () => {
      if (!userGestureRef.current) return;
      if (followModeRef.current) {
        followModeRef.current = false;
        setFollowMode(false);
      }
    };
    const markUserGesture = () => {
      userGestureRef.current = true;
    };
    const clearUserGesture = () => {
      userGestureRef.current = false;
    };
    map.on("dragstart", () => {
      markUserGesture();
      disableFollowOnUserGesture();
    });
    map.on("rotatestart", () => {
      markUserGesture();
      disableFollowOnUserGesture();
    });
    map.on("pitchstart", () => {
      markUserGesture();
      disableFollowOnUserGesture();
    });
    map.on("wheel", () => {
      markUserGesture();
      disableFollowOnUserGesture();
    });
    map.on("touchstart", markUserGesture);
    map.on("moveend", clearUserGesture);

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => map.setStyle(getPreferredStyle());
    mql.addEventListener("change", onTheme);
    window.addEventListener("libra:theme-change", onTheme);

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
      window.removeEventListener("libra:theme-change", onTheme);
      window.removeEventListener("online", onOnline);
      mapReadyRef.current = false;
      try {
        map.remove();
      } catch {
        /* map cleanup is best-effort */
      }
      mapRef.current = null;
      userMarkerRef.current = null;
      markerRefs.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // explicit camera target (e.g., search selection)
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

  // Bottom-sheet gestures temporarily own vertical touch movement. Disable the
  // map's mobile pan/rotate recognizers while the sheet is actively dragging so
  // Safari/Mapbox do not compete for the same touch stream.
  useEffect(() => {
    const setMapGestureEnabled = (enabled: boolean) => {
      const map = mapRef.current;
      if (!map) return;
      if (enabled) {
        map.dragPan.enable();
        map.touchZoomRotate.enable();
        return;
      }
      map.dragPan.disable();
      map.touchZoomRotate.disable();
    };

    const onSheetGesture = (event: Event) => {
      const active = Boolean((event as CustomEvent<{ active?: boolean }>).detail?.active);
      setMapGestureEnabled(!active);
    };

    window.addEventListener("libra:bottom-sheet-gesture", onSheetGesture);
    return () => {
      window.removeEventListener("libra:bottom-sheet-gesture", onSheetGesture);
      setMapGestureEnabled(true);
    };
  }, []);

  // geolocation: request + watch + permission tracking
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
        detail:
          "Este navegador no permite detectar GPS. Selecciona la ubicación manualmente en el mapa.",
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

      let gotAnyFix = false;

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
      }, (LOCATION_OPTIONS.timeout ?? 20000) + 3000);

      // Etapa 2: alta precisión + iniciar watch
      const requestHighAccuracy = () => {
        if (!mounted || reqId !== currentRequestId) return;
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              window.clearTimeout(silentWatchdog);
              if (!mounted || reqId !== currentRequestId) return;
              handlePosition(pos, !gotAnyFix);
              gotAnyFix = true;
              startWatch();
            },
            (err) => {
              if (!mounted || reqId !== currentRequestId) return;
              const info = getGeoErrorInfo(err);
              console.warn("[LiveMap] high-accuracy getCurrentPosition error", err);
              if (gotAnyFix) {
                // Ya tenemos un fix rápido; iniciamos watch de todas formas.
                startWatch();
              } else {
                window.clearTimeout(silentWatchdog);
                fail(info, err);
                if (info.kind !== "denied" && info.kind !== "insecure") startWatch();
              }
            },
            LOCATION_OPTIONS
          );
        } catch (e) {
          if (!gotAnyFix) {
            window.clearTimeout(silentWatchdog);
            fail(getGeoErrorInfo(e), e);
          }
        }
      };

      // Etapa 1: fix rápido (cacheado / baja precisión) para pintar cuanto antes
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!mounted || reqId !== currentRequestId) return;
            window.clearTimeout(silentWatchdog);
            handlePosition(pos, true);
            gotAnyFix = true;
            // Refinar con alta precisión + iniciar watch
            requestHighAccuracy();
          },
          (err) => {
            if (!mounted || reqId !== currentRequestId) return;
            const info = getGeoErrorInfo(err);
            console.warn("[LiveMap] fast getCurrentPosition error", err);
            // Si el usuario denegó permisos, no seguimos.
            if (info.kind === "denied" || info.kind === "insecure") {
              window.clearTimeout(silentWatchdog);
              fail(info, err);
              return;
            }
            // Timeout o posición no disponible → intentar alta precisión directamente
            requestHighAccuracy();
          },
          FAST_LOCATION_OPTIONS
        );
      } catch (e) {
        // Fallback directo si getCurrentPosition lanza
        requestHighAccuracy();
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

  // POI markers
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
        markerRefs.current[m.id] = new mapboxgl.Marker({
          element: createPoiMarkerElement(m.color, m.label),
        })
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
      // Activa follow para que en cuanto llegue el primer fix, se centre.
      followModeRef.current = true;
      setFollowMode(true);
      retryLocation();
      return;
    }
    if (!map) return;
    // Un tap = centrar + activar "seguir". Si ya está activo, un segundo tap lo apaga.
    const nextFollow = !followModeRef.current;
    followModeRef.current = nextFollow;
    setFollowMode(nextFollow);
    userGestureRef.current = false;
    map.flyTo({
      center: [userCoords.lng, userCoords.lat],
      zoom: 16,
      essential: true,
      speed: 1.15,
      curve: 1.35,
    });
    initialCenteredRef.current = true;
    lastCameraFixRef.current = userCoords;
  }

  // listen to global recenter events (for external floating buttons)
  useEffect(() => {
    const handler = () => recenter();
    window.addEventListener("livemap:recenter", handler);
    return () => window.removeEventListener("livemap:recenter", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userCoords]);

  const needsLocationAttention = Boolean(geoError) && loadState !== "failed";

  return (
    <div className={`relative w-full h-full ${className ?? ""}`}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full bg-muted" />

      {!MAPBOX_TOKEN && (
        <div className="absolute inset-0 z-[6] grid place-items-center bg-background text-xs text-muted-foreground">
          Mapa no disponible (token faltante)
        </div>
      )}

      {loadState === "loading" && MAPBOX_TOKEN && <LoadingOverlay />}
      {loadState === "failed" && <MapErrorOverlay onRetry={() => setAttempt((a) => a + 1)} />}

      {loadState === "ready" && locating && !geoError && <LocatingBadge />}

      {needsLocationAttention && geoError && (
        <GeoErrorBanner error={geoError} onRetry={retryLocation} />
      )}

      {showRecenter && <RecenterFab onClick={recenter} following={followMode} />}

      {debug && (
        <DebugPanel
          userCoords={userCoords}
          permission={permission}
          locating={locating}
          watchActive={watchActive}
          lastGpsAt={lastGpsAt}
          geoError={geoError}
          loadState={loadState}
          mapReady={mapReadyRef.current}
          debugInfo={debugInfo}
          onResize={() => mapRef.current?.resize()}
          onRetryGps={retryLocation}
          onRetryMap={() => setAttempt((a) => a + 1)}
          onHide={() => {
            localStorage.setItem("livemap:debug", "0");
            setDebug(false);
          }}
        />
      )}

      <IOSRetrySheet
        open={iosRetryOpen}
        permission={permission}
        onClose={() => setIosRetryOpen(false)}
        onRetry={() => {
          setIosRetryOpen(false);
          executeRetry();
        }}
      />
    </div>
  );
}

export const LiveMap = memo(LiveMapImpl);
