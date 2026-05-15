import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN, MAP_STYLE_LIGHT } from "@/lib/mapbox";
import type { DispatchProvider, DispatchRequest } from "@/lib/admin/useDispatch";

interface Props {
  request: DispatchRequest | null;
  nearby: (DispatchProvider & { distance: number })[];
  selectedProviderId: string | null;
  onSelectProvider: (id: string) => void;
}

export function DispatchMap({ request, nearby, selectedProviderId, onSelectProvider }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || !MAPBOX_TOKEN) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAP_STYLE_LIGHT,
      center: [-99.1332, 19.4326],
      zoom: 11,
      attributionControl: false,
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!request) return;

    // Origin marker
    const origin = document.createElement("div");
    origin.style.cssText =
      "width:18px;height:18px;border-radius:50%;border:3px solid #fff;background:#0ea5e9;box-shadow:0 2px 6px rgba(0,0,0,.3);";
    markersRef.current.push(
      new mapboxgl.Marker({ element: origin })
        .setLngLat([request.origin_lng, request.origin_lat])
        .setPopup(new mapboxgl.Popup({ offset: 14 }).setText("Origen del servicio"))
        .addTo(map)
    );

    // Destination
    if (request.destination_lat && request.destination_lng) {
      const dst = document.createElement("div");
      dst.style.cssText =
        "width:14px;height:14px;border:3px solid #fff;background:#1e293b;box-shadow:0 2px 6px rgba(0,0,0,.3);";
      markersRef.current.push(
        new mapboxgl.Marker({ element: dst })
          .setLngLat([request.destination_lng, request.destination_lat])
          .setPopup(new mapboxgl.Popup({ offset: 14 }).setText("Destino"))
          .addTo(map)
      );
    }

    // Nearby providers
    nearby.forEach((p) => {
      if (p.current_lat == null || p.current_lng == null) return;
      const el = document.createElement("button");
      const isSelected = p.id === selectedProviderId;
      el.style.cssText = `width:${isSelected ? 22 : 16}px;height:${isSelected ? 22 : 16}px;border-radius:50%;border:2px solid #fff;background:${
        p.is_online ? "#10b981" : "#94a3b8"
      };box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer;${isSelected ? "outline:3px solid hsl(215 90% 55% / .4);" : ""}`;
      el.title = p.business_name;
      el.addEventListener("click", () => onSelectProvider(p.id));
      markersRef.current.push(
        new mapboxgl.Marker({ element: el }).setLngLat([p.current_lng, p.current_lat]).addTo(map)
      );
    });

    // Fit bounds
    const points: [number, number][] = [
      [request.origin_lng, request.origin_lat],
      ...(request.destination_lat && request.destination_lng
        ? ([[request.destination_lng, request.destination_lat]] as [number, number][])
        : []),
      ...nearby
        .filter((p) => p.current_lat != null && p.current_lng != null)
        .map((p) => [p.current_lng as number, p.current_lat as number] as [number, number]),
    ];
    if (points.length > 1) {
      const bounds = points.reduce(
        (b, c) => b.extend(c),
        new mapboxgl.LngLatBounds(points[0], points[0])
      );
      map.fitBounds(bounds, { padding: 70, maxZoom: 14, duration: 400 });
    } else {
      map.flyTo({ center: points[0], zoom: 13, duration: 400 });
    }
  }, [request, nearby, selectedProviderId, onSelectProvider]);

  return (
    <div className="admin-card relative h-full min-h-[420px] overflow-hidden p-0">
      <div ref={containerRef} className="h-full w-full" />
      {!request && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[hsl(var(--admin-bg))]/60 text-xs text-[hsl(var(--admin-muted))]">
          Selecciona una solicitud para ver el mapa
        </div>
      )}
    </div>
  );
}
