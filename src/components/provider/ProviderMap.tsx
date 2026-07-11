import { memo, useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN, MAP_STYLE_LIGHT, MAP_STYLE_DARK } from "@/lib/mapbox";
import { useTheme } from "@/contexts/ThemeContext";

mapboxgl.accessToken = MAPBOX_TOKEN;

export type RequestPin = {
  id: string;
  lat: number;
  lng: number;
  highlight?: boolean;
};

export type ActivePickup = {
  lat: number;
  lng: number;
  serviceType?: string;
  address?: string | null;
};

interface Props {
  providerLocation: { lat: number; lng: number } | null;
  requests?: RequestPin[];
  coverageKm?: number;
  focusOn?: { lat: number; lng: number } | null;
  activePickup?: ActivePickup | null;
  className?: string;
}


/**
 * Map dedicated to the provider operational view.
 * - Shows the provider's live location (blue dot).
 * - Renders nearby request pins.
 * - Draws a coverage radius circle.
 * - Smoothly focuses on a request when an overlay is shown.
 */
function ProviderMapImpl({
  providerLocation,
  requests = [],
  coverageKm = 10,
  focusOn,
  activePickup,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const meMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const reqMarkersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const pickupMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const { resolved } = useTheme();


  // init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const start = providerLocation ?? { lat: 19.4326, lng: -99.1332 };
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: resolved === "dark" ? MAP_STYLE_DARK : MAP_STYLE_LIGHT,
      center: [start.lng, start.lat],
      zoom: 13,
      attributionControl: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;

    map.on("load", () => {
      map.addSource("coverage", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "coverage-fill",
        type: "fill",
        source: "coverage",
        paint: { "fill-color": "#2563eb", "fill-opacity": 0.08 },
      });
      map.addLayer({
        id: "coverage-line",
        type: "line",
        source: "coverage",
        paint: {
          "line-color": "#2563eb",
          "line-width": 1.5,
          "line-opacity": 0.45,
          "line-dasharray": [2, 2],
        },
      });
      // route line (provider → pickup)
      map.addSource("pickup-route", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "pickup-route-line",
        type: "line",
        source: "pickup-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#f59e0b",
          "line-width": 4,
          "line-opacity": 0.9,
          "line-dasharray": [1.5, 1.5],
        },
      });
      drawCoverage();
      drawPickupRoute();
    });


    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      reqMarkersRef.current.forEach((m) => m.remove());
      reqMarkersRef.current.clear();
      meMarkerRef.current?.remove();
      meMarkerRef.current = null;
      pickupMarkerRef.current?.remove();
      pickupMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // theme switch
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(resolved === "dark" ? MAP_STYLE_DARK : MAP_STYLE_LIGHT);
    map.once("style.load", () => {
      if (!map.getSource("coverage")) {
        map.addSource("coverage", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "coverage-fill",
          type: "fill",
          source: "coverage",
          paint: { "fill-color": "#2563eb", "fill-opacity": 0.08 },
        });
        map.addLayer({
          id: "coverage-line",
          type: "line",
          source: "coverage",
          paint: {
            "line-color": "#2563eb",
            "line-width": 1.5,
            "line-opacity": 0.45,
            "line-dasharray": [2, 2],
          },
        });
      }
      if (!map.getSource("pickup-route")) {
        map.addSource("pickup-route", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "pickup-route-line",
          type: "line",
          source: "pickup-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#f59e0b",
            "line-width": 4,
            "line-opacity": 0.9,
            "line-dasharray": [1.5, 1.5],
          },
        });
      }
      drawCoverage();
      drawPickupRoute();
    });

  }, [resolved]);

  // me marker + coverage updates when location changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !providerLocation) return;
    const { lat, lng } = providerLocation;
    if (!meMarkerRef.current) {
      const el = document.createElement("div");
      el.className = "provider-me-dot";
      el.style.cssText =
        "width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.18),0 4px 14px rgba(37,99,235,0.45);";
      meMarkerRef.current = new mapboxgl.Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(map);
      map.easeTo({ center: [lng, lat], zoom: 14, duration: 600 });
    } else {
      meMarkerRef.current.setLngLat([lng, lat]);
    }
    drawCoverage();
    drawPickupRoute();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerLocation?.lat, providerLocation?.lng]);

  // coverage redraw when km changes
  useEffect(() => {
    drawCoverage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverageKm]);

  // request pin diff/update
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const next = new Map<string, mapboxgl.Marker>();
    for (const r of requests) {
      const existing = reqMarkersRef.current.get(r.id);
      if (existing) {
        existing.setLngLat([r.lng, r.lat]);
        const el = existing.getElement();
        el.dataset.highlight = r.highlight ? "1" : "0";
        el.style.transform = r.highlight ? "scale(1.15)" : "scale(1)";
        next.set(r.id, existing);
        reqMarkersRef.current.delete(r.id);
      } else {
        const el = document.createElement("div");
        el.dataset.highlight = r.highlight ? "1" : "0";
        el.style.cssText = `width:30px;height:30px;border-radius:9999px;background:hsl(var(--emergency,358 72% 54%));border:3px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,0.25);transition:transform .25s ease;display:grid;place-items:center;color:#fff;font-weight:700;font-size:13px;`;
        el.textContent = "!";
        const m = new mapboxgl.Marker({ element: el })
          .setLngLat([r.lng, r.lat])
          .addTo(map);
        next.set(r.id, m);
      }
    }
    // remove leftover
    reqMarkersRef.current.forEach((m) => m.remove());
    reqMarkersRef.current = next;
  }, [requests]);

  // focus camera on a specific point (incoming overlay)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusOn) return;
    map.easeTo({ center: [focusOn.lng, focusOn.lat], zoom: 14.5, duration: 800 });
  }, [focusOn?.lat, focusOn?.lng]);

  // active pickup marker + route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!activePickup) {
      pickupMarkerRef.current?.remove();
      pickupMarkerRef.current = null;
      drawPickupRoute();
      return;
    }

    const isTow = activePickup.serviceType === "grua";
    const color = isTow ? "#f59e0b" : "#2563eb";
    const label = isTow ? "CARGA" : "RECOGIDA";

    if (!pickupMarkerRef.current) {
      const el = document.createElement("div");
      el.style.cssText = "display:flex;flex-direction:column;align-items:center;pointer-events:none;";
      el.innerHTML = `
        <div style="background:${color};color:#fff;font-size:10px;font-weight:800;letter-spacing:.06em;padding:3px 8px;border-radius:9999px;box-shadow:0 4px 12px rgba(0,0,0,.35);margin-bottom:4px;white-space:nowrap;">${label}</div>
        <div style="width:34px;height:34px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 0 0 6px ${color}33,0 6px 18px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font-weight:800;">📍</div>
      `;
      pickupMarkerRef.current = new mapboxgl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([activePickup.lng, activePickup.lat])
        .addTo(map);
    } else {
      pickupMarkerRef.current.setLngLat([activePickup.lng, activePickup.lat]);
    }

    drawPickupRoute();

    // auto-fit both provider and pickup
    if (providerLocation) {
      const bounds = new mapboxgl.LngLatBounds(
        [providerLocation.lng, providerLocation.lat],
        [providerLocation.lng, providerLocation.lat],
      );
      bounds.extend([activePickup.lng, activePickup.lat]);
      map.fitBounds(bounds, { padding: { top: 120, bottom: 260, left: 60, right: 60 }, maxZoom: 15, duration: 700 });
    } else {
      map.easeTo({ center: [activePickup.lng, activePickup.lat], zoom: 14.5, duration: 700 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePickup?.lat, activePickup?.lng, activePickup?.serviceType, providerLocation?.lat, providerLocation?.lng]);

  function drawCoverage() {
    const map = mapRef.current;
    if (!map || !providerLocation) return;
    const src = map.getSource("coverage") as mapboxgl.GeoJSONSource | undefined;
    if (!src) return;
    const ring = circlePolygon(providerLocation, coverageKm);
    src.setData({
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }],
    } as any);
  }

  function drawPickupRoute() {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource("pickup-route") as mapboxgl.GeoJSONSource | undefined;
    if (!src) return;
    if (!activePickup || !providerLocation) {
      src.setData({ type: "FeatureCollection", features: [] } as any);
      return;
    }
    src.setData({
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: [
            [providerLocation.lng, providerLocation.lat],
            [activePickup.lng, activePickup.lat],
          ],
        },
      }],
    } as any);
  }


  return <div ref={containerRef} className={className ?? "absolute inset-0"} />;
}

function circlePolygon(
  center: { lat: number; lng: number },
  radiusKm: number,
  steps = 64
): [number, number][] {
  const coords: [number, number][] = [];
  const distX = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  const distY = radiusKm / 110.574;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    coords.push([center.lng + distX * Math.cos(t), center.lat + distY * Math.sin(t)]);
  }
  coords.push(coords[0]);
  return coords;
}

export const ProviderMap = memo(ProviderMapImpl);
