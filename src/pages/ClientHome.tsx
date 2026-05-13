import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BottomNav } from "@/components/BottomNav";
import { LiveMap, MapMarker } from "@/components/LiveMap";
import { MapSearch, SearchResult } from "@/components/MapSearch";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { useLayout } from "@/hooks/use-breakpoint";
import { useSheetGesture } from "@/hooks/use-sheet-gesture";
import {
  AlertTriangle,
  MapPin,
  Clock,
  Car,
  Award,
  HelpCircle,
  Locate,
  User,
  Home as HomeIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const layout = useLayout();
  const { breakpoint, orientation, height: vh, prefersSidePanel } = layout;
  const isDesktop = breakpoint === "desktop";
  const isTablet = breakpoint === "tablet";
  const useBottomSheet = !prefersSidePanel; // mobile (any) + tablet portrait

  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lng: number; lat: number; accuracy?: number } | null>(null);
  const [userAddress, setUserAddress] = useState<string | null>(null);
  const [searchMarker, setSearchMarker] = useState<MapMarker | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | undefined>(undefined);
  const [mapZoom, setMapZoom] = useState<number>(14);
  const hasAssistancePoint = Boolean(searchMarker || userCoords);

  // Sheet snap heights (px) — adapt to viewport + tablet portrait gets a taller collapsed state.
  const collapsedRatio = isTablet ? 0.36 : 0.42;
  const expandedRatio = isTablet ? 0.7 : 0.78;
  const collapsedHeight = Math.round((vh || window.innerHeight || 700) * collapsedRatio);
  const expandedHeight = Math.round((vh || window.innerHeight || 700) * expandedRatio);

  // Gesture for dragging the sheet handle.
  const { handleRef, transform, dragging } = useSheetGesture({
    expanded: sheetExpanded,
    setExpanded: setSheetExpanded,
    collapsedHeight,
    expandedHeight,
  });

  // Reset to collapsed when switching from bottom sheet to side panel (e.g. rotate to landscape).
  useEffect(() => {
    if (prefersSidePanel) setSheetExpanded(false);
  }, [prefersSidePanel]);

  const handleSelectLocation = (r: SearchResult) => {
    setSearchMarker({ id: "search", lng: r.lng, lat: r.lat, color: "hsl(var(--primary))" });
    setMapCenter([r.lng, r.lat]);
    setMapZoom(16);
  };

  const handleManualMapLocation = ({ lng, lat }: { lng: number; lat: number }) => {
    setSearchMarker({ id: "manual", lng, lat, color: "hsl(var(--primary))", label: "•" });
    setMapCenter([lng, lat]);
    setMapZoom(16);
  };

  const requestAssistanceHere = () => {
    const params = new URLSearchParams();
    const target = searchMarker
      ? { lng: searchMarker.lng, lat: searchMarker.lat, address: undefined as string | undefined }
      : userCoords
      ? { lng: userCoords.lng, lat: userCoords.lat, address: userAddress ?? undefined }
      : null;
    if (target) {
      params.set("lng", String(target.lng));
      params.set("lat", String(target.lat));
      if (target.address) params.set("address", target.address);
    }
    nav(`/request/new?${params.toString()}`);
  };

  useEffect(() => {
    if (!user) return;
    loadActive();
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
    const ch = supabase
      .channel("client-active")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "service_requests", filter: `client_id=eq.${user.id}` },
        () => loadActive()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  async function loadActive() {
    const { data } = await supabase
      .from("service_requests")
      .select("*")
      .eq("client_id", user!.id)
      .not("status", "in", "(completed,cancelled)")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setActiveRequest(data);
  }

  const recenter = () => window.dispatchEvent(new CustomEvent("livemap:recenter"));

  const services = useMemo(
    () => [
      ...SERVICES.map((s) => ({
        to: `/servicio/${s.type}`,
        label: s.label,
        icon: s.icon,
        color: s.color,
      })),
      { to: "/vehiculos", label: "Mis Vehículos", icon: Car, color: "bg-[hsl(25_90%_55%)]" },
      { to: "/historial", label: "Historial", icon: Clock, color: "bg-[hsl(220_10%_45%)]" },
      { to: "/cobertura", label: "Cobertura", icon: MapPin, color: "bg-[hsl(340_82%_52%)]" },
      { to: "/lealtad", label: "Lealtad", icon: Award, color: "bg-[hsl(260_55%_55%)]" },
      { to: "/ayuda", label: "Ayuda", icon: HelpCircle, color: "bg-[hsl(210_85%_45%)]" },
    ],
    []
  );

  const servicesGrid = (
    <div className={cn("grid gap-2.5", isDesktop ? "grid-cols-2" : "grid-cols-2")}>
      {services.map((s) => (
        <button
          key={s.label + s.to}
          onClick={() => nav(s.to)}
          // Bigger tap target (min 48px) + clearer active feedback for precise touch.
          className="min-h-12 flex items-center gap-3 bg-background/60 backdrop-blur-md rounded-2xl pl-1.5 pr-3 py-1.5 border border-border/40 hover:bg-background/80 hover:border-border active:scale-[0.97] active:bg-background transition-smooth text-left touch-manipulation select-none"
        >
          <div className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${s.color}`}>
            <s.icon className="h-4 w-4 text-white" strokeWidth={2.2} />
          </div>
          <span className="font-semibold text-[13px] text-foreground leading-tight">{s.label}</span>
        </button>
      ))}
    </div>
  );

  const panelContent = (
    <>
      <div className="mb-4">
        <p className="text-xs text-muted-foreground tracking-wide">
          Hola{profile?.full_name ? `,` : ""}
        </p>
        <h1 className={cn("font-semibold tracking-tight", isDesktop ? "text-3xl" : "text-2xl")}>
          {profile?.full_name?.split(" ")[0] ?? "Bienvenido"}
        </h1>
      </div>

      {activeRequest && (
        <button
          onClick={() => nav(`/request/${activeRequest.id}`)}
          className="w-full min-h-14 mb-4 p-4 rounded-2xl bg-warning-soft/60 border border-warning/30 text-left hover:border-warning/50 active:scale-[0.99] active:bg-warning-soft/80 transition-smooth touch-manipulation"
        >
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-warning">En curso</p>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-warning text-warning-foreground font-semibold">
              {REQUEST_STATUS_LABEL[activeRequest.status]}
            </span>
          </div>
          <p className="font-semibold capitalize text-sm">{activeRequest.service_type}</p>
          <p className="text-xs text-muted-foreground truncate">
            {activeRequest.origin_address ?? "Tu ubicación"}
          </p>
        </button>
      )}

      <div className="mb-4 p-4 rounded-2xl bg-background/70 backdrop-blur-md border border-border/50 flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-primary/10 grid place-items-center shrink-0">
          <MapPin className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-muted-foreground">
            Punto de asistencia
          </p>
          {searchMarker ? (
            <p className="text-sm font-semibold truncate">Ubicación seleccionada</p>
          ) : userAddress ? (
            <p className="text-sm font-semibold truncate">{userAddress}</p>
          ) : userCoords ? (
            <p className="text-sm font-semibold">Tu ubicación actual</p>
          ) : (
            <p className="text-sm text-muted-foreground">Detectando ubicación…</p>
          )}
          {userCoords?.accuracy != null && !searchMarker && (
            <p className="text-[11px] text-muted-foreground">
              Precisión ±{Math.round(userCoords.accuracy)} m
            </p>
          )}
        </div>
      </div>

      {!hasAssistancePoint && (
        <div className="mb-3 rounded-2xl border border-warning/30 bg-warning-soft/60 px-4 py-3 text-xs text-muted-foreground flex items-start gap-3">
          <p className="flex-1">
            No pudimos confirmar tu GPS todavía. Busca la ubicación del servicio arriba o reintenta el permiso.
          </p>
          <button
            onClick={() => window.dispatchEvent(new Event("livemap:request-location"))}
            aria-label="Reintentar ubicación"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-card border border-border/60 px-3 py-2 text-[11px] font-semibold text-foreground hover:bg-background active:scale-95 transition-smooth touch-manipulation min-h-9"
          >
            <Locate className="h-3.5 w-3.5" />
            Reintentar ubicación
          </button>
        </div>
      )}

      <button
        onClick={requestAssistanceHere}
        disabled={!hasAssistancePoint}
        className={cn(
          "w-full bg-gradient-emergency text-emergency-foreground rounded-2xl flex items-center gap-3 shadow-emergency hover:shadow-[0_20px_45px_-12px_hsl(var(--emergency)/0.5)] active:scale-[0.98] transition-smooth mb-5 disabled:opacity-60 disabled:shadow-none disabled:cursor-not-allowed touch-manipulation",
          isDesktop ? "p-5" : "p-4"
        )}
      >
        <div className={cn("rounded-full bg-white/20 grid place-items-center shrink-0", isDesktop ? "h-12 w-12" : "h-11 w-11")}>
          <AlertTriangle className={cn(isDesktop ? "h-6 w-6" : "h-5 w-5")} strokeWidth={2.5} />
        </div>
        <div className="text-left flex-1">
          <p className="text-[10px] uppercase tracking-[0.18em] opacity-90 font-semibold">Emergencia</p>
          <p className={cn("font-bold leading-tight", isDesktop ? "text-lg" : "")}>Solicitar Asistencia</p>
        </div>
      </button>

      <h3 className="font-semibold text-sm mb-2 text-foreground/80">Servicios</h3>
      {servicesGrid}
    </>
  );

  // ============== BOTTOM-SHEET LAYOUT (mobile + tablet portrait) ==============
  if (useBottomSheet) {
    const sheetHeight = sheetExpanded ? expandedHeight : collapsedHeight;
    return (
      <div className="fixed inset-0 overflow-hidden bg-background">
        <div className="absolute inset-0 z-0">
          <LiveMap
            className="w-full h-full"
            showRecenter={false}
            center={mapCenter}
            zoom={mapZoom}
            markers={searchMarker ? [searchMarker] : []}
            onUserLocation={setUserCoords}
            onAddressResolved={setUserAddress}
            onManualLocationSelect={handleManualMapLocation}
          />
        </div>

        <div className="pointer-events-none absolute top-0 inset-x-0 h-40 z-10 bg-gradient-to-b from-black/25 to-transparent" />

        <div
          className={cn(
            "absolute top-0 inset-x-0 z-40 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]",
            isTablet && "max-w-2xl mx-auto"
          )}
        >
          <MapSearch
            proximity={userCoords}
            onSelect={handleSelectLocation}
            onProfileClick={() => nav("/perfil")}
            ProfileIcon={User}
            placeholder="Buscar ubicación del servicio"
          />
          <p className="mt-1.5 px-1 text-[11px] text-white/90 drop-shadow-sm font-medium">
            Busca la ubicación donde brindarás asistencia
          </p>
        </div>

        <button
          onClick={recenter}
          aria-label="Mi ubicación"
          style={{ bottom: sheetHeight + 16 }}
          className="absolute right-4 z-30 h-12 w-12 rounded-full bg-card/90 backdrop-blur-xl border border-white/40 shadow-[0_8px_24px_rgba(0,0,0,0.18)] grid place-items-center active:scale-90 transition-[bottom] duration-300 touch-manipulation"
        >
          <Locate className="h-5 w-5 text-foreground" />
        </button>

        <div
          style={{
            height: sheetHeight,
            transform,
            transition: dragging ? "none" : "height 380ms cubic-bezier(0.32,0.72,0,1), transform 320ms cubic-bezier(0.32,0.72,0,1)",
          }}
          className="absolute inset-x-0 bottom-0 z-30 bg-card/95 backdrop-blur-2xl rounded-t-[28px] shadow-[0_-12px_40px_rgba(0,0,0,0.18)] border-t border-white/30 flex flex-col will-change-transform"
        >
          {/* Drag handle: tap to toggle, drag to expand/collapse */}
          <div
            ref={handleRef}
            onClick={() => !dragging && setSheetExpanded((v) => !v)}
            role="button"
            tabIndex={0}
            aria-label={sheetExpanded ? "Contraer panel" : "Expandir panel"}
            aria-expanded={sheetExpanded}
            className="pt-2 pb-3 grid place-items-center cursor-grab active:cursor-grabbing touch-none select-none"
            style={{ touchAction: "none" }}
          >
            <span
              className={cn(
                "h-1.5 rounded-full bg-muted-foreground/30 transition-all",
                dragging ? "w-14 bg-muted-foreground/50" : "w-10"
              )}
            />
          </div>

          <div
            className={cn(
              "px-5 pb-28 flex-1 overscroll-contain",
              dragging ? "overflow-hidden" : "overflow-y-auto"
            )}
          >
            {panelContent}
          </div>
        </div>

        <BottomNav />
      </div>
    );
  }

  // ============== SIDE-PANEL LAYOUT (desktop + tablet landscape) ==============
  // Panel narrows in tablet landscape so the map keeps its proportion.
  const panelWidth = isDesktop ? "w-[440px]" : "w-[340px]";
  const searchWidth = isDesktop ? "w-[460px]" : "w-[320px]";

  return (
    <div className="fixed inset-0 overflow-hidden bg-background flex">
      <aside
        className={cn(
          "relative z-30 h-full shrink-0 bg-card/95 backdrop-blur-2xl border-r border-border/60 shadow-elevated flex flex-col",
          panelWidth
        )}
      >
        <div className="px-6 pt-[max(env(safe-area-inset-top),1rem)] pb-3 flex items-center justify-between border-b border-border/50">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-gradient-primary grid place-items-center">
              <HomeIcon className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold tracking-tight">LIORA</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => nav("/historial")}
              aria-label="Historial"
              className="h-10 w-10 rounded-full hover:bg-muted active:scale-95 grid place-items-center transition-smooth touch-manipulation"
            >
              <Clock className="h-4 w-4 text-foreground" />
            </button>
            <button
              onClick={() => nav("/perfil")}
              aria-label="Perfil"
              className="h-10 w-10 rounded-full hover:bg-muted active:scale-95 grid place-items-center transition-smooth touch-manipulation"
            >
              <User className="h-4 w-4 text-foreground" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 overflow-y-auto flex-1">{panelContent}</div>
      </aside>

      <main className="relative flex-1 h-full">
        <LiveMap
          className="w-full h-full"
          showRecenter={false}
          center={mapCenter}
          zoom={mapZoom}
          markers={searchMarker ? [searchMarker] : []}
          onUserLocation={setUserCoords}
          onAddressResolved={setUserAddress}
          onManualLocationSelect={handleManualMapLocation}
        />

        <div className={cn("absolute top-5 left-5 z-40", searchWidth)}>
          <MapSearch
            proximity={userCoords}
            onSelect={handleSelectLocation}
            onProfileClick={() => nav("/perfil")}
            ProfileIcon={User}
            placeholder="Buscar ubicación del servicio"
          />
        </div>

        <button
          onClick={recenter}
          aria-label="Mi ubicación"
          className="absolute right-6 bottom-6 z-30 h-14 w-14 rounded-full bg-card/95 backdrop-blur-xl border border-border/60 shadow-elevated grid place-items-center hover:scale-105 active:scale-95 transition-smooth touch-manipulation"
        >
          <Locate className="h-5 w-5 text-foreground" />
        </button>
      </main>
    </div>
  );
}
