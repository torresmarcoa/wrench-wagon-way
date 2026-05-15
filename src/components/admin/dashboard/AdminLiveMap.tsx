import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { supabase } from "@/integrations/supabase/client";
import { Layers, Loader2 } from "lucide-react";

interface ProviderPoint { id: string; lat: number; lng: number; online: boolean; name: string; type: string; }
interface ServicePoint { id: string; lat: number; lng: number; status: string; type: string; }

async function getMapboxToken(): Promise<string | null> {
  // Try public env first, otherwise fall back to existing helper if present.
  const t = (import.meta as any).env?.VITE_MAPBOX_TOKEN;
  if (t) return t;
  try {
    const mod = await import("@/lib/mapbox");
    // @ts-expect-error - optional helper
    if (typeof mod.getMapboxToken === "function") return await mod.getMapboxToken();
    // @ts-expect-error
    return mod.MAPBOX_TOKEN ?? null;
  } catch {
    return null;
  }
}

export function AdminLiveMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState({ providers: 0, services: 0 });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getMapboxToken();
      if (!token) { setError("Mapbox no configurado"); return; }
      if (cancelled || !containerRef.current) return;
      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [-99.1332, 19.4326], // CDMX default
        zoom: 10,
        attributionControl: false,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => { mapRef.current = map; setReady(true); });
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let stopped = false;

    async function refresh() {
      const map = mapRef.current; if (!map) return;
      const [provs, reqs] = await Promise.all([
        supabase.from("providers")
          .select("id, business_name, type, current_lat, current_lng, is_online, status")
          .eq("status", "approved")
          .not("current_lat", "is", null)
          .not("current_lng", "is", null)
          .limit(500),
        supabase.from("service_requests")
          .select("id, service_type, status, origin_lat, origin_lng")
          .not("status", "in", "(completed,cancelled)")
          .limit(300),
      ]);

      if (stopped) return;

      // Clear markers
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];

      const providers: ProviderPoint[] = (provs.data ?? [])
        .filter((p: any) => p.current_lat && p.current_lng)
        .map((p: any) => ({ id: p.id, lat: p.current_lat, lng: p.current_lng, online: !!p.is_online, name: p.business_name, type: p.type }));

      const services: ServicePoint[] = (reqs.data ?? [])
        .filter((r: any) => r.origin_lat && r.origin_lng)
        .map((r: any) => ({ id: r.id, lat: r.origin_lat, lng: r.origin_lng, status: r.status, type: r.service_type }));

      providers.forEach(p => {
        const el = document.createElement("div");
        el.style.cssText = `width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${p.online ? "#10b981" : "#94a3b8"};`;
        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([p.lng, p.lat])
          .setPopup(new mapboxgl.Popup({ offset: 12 }).setHTML(`<strong>${p.name}</strong><br/><span style="font-size:11px;color:#666">${p.type} · ${p.online ? "en línea" : "fuera"}</span>`))
          .addTo(map);
        markersRef.current.push(marker);
      });

      services.forEach(s => {
        const el = document.createElement("div");
        const isEmerg = s.type === "ambulancia" || s.status === "pending";
        el.style.cssText = `width:18px;height:18px;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${isEmerg ? "#ef4444" : "#3b82f6"};transform:rotate(45deg);`;
        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([s.lng, s.lat])
          .setPopup(new mapboxgl.Popup({ offset: 12 }).setHTML(`<strong>${s.type}</strong><br/><span style="font-size:11px;color:#666">${s.status}</span>`))
          .addTo(map);
        markersRef.current.push(marker);
      });

      setCounts({ providers: providers.length, services: services.length });

      // Fit bounds if we have points
      const all = [...providers.map(p => [p.lng, p.lat]), ...services.map(s => [s.lng, s.lat])];
      if (all.length && !map.getZoom()) {
        const bounds = all.reduce((b, c) => b.extend(c as [number, number]), new mapboxgl.LngLatBounds(all[0] as any, all[0] as any));
        map.fitBounds(bounds, { padding: 60, maxZoom: 12, duration: 0 });
      }
    }

    refresh();
    const interval = setInterval(refresh, 15000);
    const ch = supabase
      .channel("admin-livemap")
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, refresh)
      .subscribe();
    return () => { stopped = true; clearInterval(interval); supabase.removeChannel(ch); };
  }, [ready]);

  return (
    <div className="admin-card relative h-full min-h-[420px] overflow-hidden p-0">
      <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-md bg-white/90 px-2.5 py-1.5 text-xs shadow-sm backdrop-blur">
        <Layers className="h-3.5 w-3.5 text-[hsl(var(--admin-navy))]" />
        <span className="font-medium">Operaciones en vivo</span>
        <span className="ml-2 flex items-center gap-1 text-[hsl(var(--admin-muted))]">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> {counts.providers}
        </span>
        <span className="flex items-center gap-1 text-[hsl(var(--admin-muted))]">
          <span className="inline-block h-2 w-2 rounded-sm bg-blue-500 rotate-45" /> {counts.services}
        </span>
      </div>
      {error && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[hsl(var(--admin-subtle))]">
          <p className="text-sm text-[hsl(var(--admin-muted))]">{error}. Configura VITE_MAPBOX_TOKEN.</p>
        </div>
      )}
      {!ready && !error && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[hsl(var(--admin-subtle))]">
          <Loader2 className="h-5 w-5 animate-spin text-[hsl(var(--admin-muted))]" />
        </div>
      )}
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
