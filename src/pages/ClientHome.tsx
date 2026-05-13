import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BottomNav } from "@/components/BottomNav";
import { LiveMap, MapMarker } from "@/components/LiveMap";
import { MapSearch, SearchResult } from "@/components/MapSearch";
import { PageMeta } from "@/components/PageMeta";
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
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const layout = useLayout();
  const { breakpoint, orientation, height: vh, prefersSidePanel } = layout;
  const isDesktop = breakpoint === "desktop";
  const isTablet = breakpoint === "tablet";
  const useBottomSheet = !prefersSidePanel; // mobile (any) + tablet portrait

  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [loadingActive, setLoadingActive] = useState(true);
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lng: number; lat: number; accuracy?: number } | null>(null);
  const [userAddress, setUserAddress] = useState<string | null>(null);
  const [searchMarker, setSearchMarker] = useState<MapMarker | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | undefined>(undefined);
  const [mapZoom, setMapZoom] = useState<number>(14);
  const hasAssistancePoint = Boolean(searchMarker || userCoords);
  const hasGps = Boolean(userCoords);

  // Sheet snap heights (px) — adapt to viewport. Mobile collapsed at ~40% so CTA + a few services fit.
  const collapsedRatio = isTablet ? 0.36 : 0.4;
  const expandedRatio = isTablet ? 0.7 : 0.82;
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

  const goToActiveRequest = () => {
    if (activeRequest) nav(`/request/${activeRequest.id}`);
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

  const loadActive = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("service_requests")
        .select("*")
        .eq("client_id", user.id)
        .not("status", "in", "(completed,cancelled)")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      setActiveRequest(data);
    } catch (e: any) {
      console.error("[ClientHome] loadActive failed", e);
      // Silent: not critical for first paint. Toast only on transient errors.
      if (e?.message && !String(e.message).includes("PGRST")) {
        toast.error("No se pudo cargar tu solicitud activa");
      }
    } finally {
      setLoadingActive(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadActive();
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setProfile(data);
        setProfileLoaded(true);
      });
    // Per-user channel name to avoid collisions when switching accounts.
    const ch = supabase
      .channel(`client-active:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "service_requests", filter: `client_id=eq.${user.id}` },
        () => loadActive()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, loadActive]);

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

  const compact = useBottomSheet;

  const servicesGrid = (
    <div className="grid grid-cols-2 gap-2">
      {services.map((s) => (
        <button
          key={s.label + s.to}
          onClick={() => nav(s.to)}
          className="min-h-[52px] flex items-center gap-2.5 bg-muted/40 hover:bg-muted/70 rounded-2xl px-2.5 py-2 active:scale-[0.97] transition-all duration-200 motion-reduce:transition-none text-left touch-manipulation select-none"
        >
          <div className={`h-8 w-8 rounded-xl grid place-items-center shrink-0 ${s.color}`}>
            <s.icon className="h-[14px] w-[14px] text-white" strokeWidth={2} />
          </div>
          <span className="font-medium text-[12.5px] text-foreground leading-tight truncate">{s.label}</span>
        </button>
      ))}
    </div>
  );

  // CTA — dynamic. If active request, route there; otherwise primary "Solicitar asistencia".
  const primaryCta = activeRequest ? (
    <button
      onClick={goToActiveRequest}
      className={cn(
        "w-full rounded-2xl flex items-center justify-between gap-3 px-4 transition-all duration-200 motion-reduce:transition-none touch-manipulation",
        "bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98]",
        compact ? "h-14 mb-4" : "h-16 mb-5"
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-full bg-warning-foreground/15 grid place-items-center shrink-0">
          <Clock className="h-4 w-4" strokeWidth={2.2} />
        </div>
        <div className="min-w-0 text-left">
          <p className="text-[10px] uppercase tracking-[0.16em] font-semibold opacity-90 leading-none">
            En curso
          </p>
          <p className="text-[14px] font-semibold truncate leading-tight mt-0.5">
            {REQUEST_STATUS_LABEL[activeRequest.status] ?? activeRequest.status}
            <span className="opacity-80 font-normal"> · {activeRequest.service_type}</span>
          </p>
        </div>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2.2} />
    </button>
  ) : (
    <button
      onClick={requestAssistanceHere}
      disabled={!hasAssistancePoint}
      className={cn(
        "w-full rounded-2xl flex items-center justify-center gap-2 transition-all duration-200 motion-reduce:transition-none touch-manipulation",
        "bg-foreground text-background hover:bg-foreground/90 active:scale-[0.98]",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        compact ? "h-12 mb-4 text-[13.5px] font-medium" : "h-14 mb-5 text-[15px] font-semibold"
      )}
    >
      <AlertTriangle className="h-4 w-4" strokeWidth={2.2} />
      Solicitar asistencia
    </button>
  );

  const greetingName = profile?.full_name?.split(" ")[0] ?? "Bienvenido";

  const panelContent = (
    <>
      {/* Greeting — only on side-panel layouts */}
      {!compact && (
        <div className="mb-4">
          <p className="text-xs text-muted-foreground tracking-wide">
            Hola{profile?.full_name ? `,` : ""}
          </p>
          {profileLoaded ? (
            <h1 className={cn("font-semibold tracking-tight", isDesktop ? "text-3xl" : "text-2xl")}>
              {greetingName}
            </h1>
          ) : (
            <div
              className={cn(
                "rounded-md bg-muted/60 animate-pulse motion-reduce:animate-none mt-1",
                isDesktop ? "h-8 w-40" : "h-7 w-32"
              )}
              aria-hidden
            />
          )}
        </div>
      )}

      {/* Punto de asistencia — slim inline row on mobile */}
      <div className={cn(
        "mb-3 flex items-center gap-3",
        compact
          ? "px-1 py-1"
          : "p-4 rounded-2xl bg-background/70 backdrop-blur-md border border-border/50"
      )}>
        <div className={cn(
          "rounded-full bg-primary/10 grid place-items-center shrink-0",
          compact ? "h-8 w-8" : "h-10 w-10"
        )}>
          <MapPin className={cn(compact ? "h-3.5 w-3.5" : "h-4 w-4", "text-primary")} strokeWidth={2.2} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.14em] font-medium text-muted-foreground/80">
            Punto de asistencia
          </p>
          {searchMarker ? (
            <p className="text-[13px] font-medium truncate">
              Ubicación seleccionada
              {!hasGps && (
                <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">(sin GPS)</span>
              )}
            </p>
          ) : userAddress ? (
            <p className="text-[13px] font-medium truncate">{userAddress}</p>
          ) : userCoords ? (
            <p className="text-[13px] font-medium">Tu ubicación actual</p>
          ) : (
            <p className="text-[13px] text-muted-foreground">Detectando ubicación…</p>
          )}
        </div>
      </div>

      {!hasAssistancePoint && (
        <div className="mb-3 rounded-2xl bg-warning-soft/40 px-3.5 py-2.5 text-[12px] text-muted-foreground flex items-center gap-2.5">
          <p className="flex-1">Aún sin GPS confirmado.</p>
          <button
            onClick={() => window.dispatchEvent(new Event("livemap:request-location"))}
            aria-label="Reintentar ubicación"
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-card border border-border/50 px-2.5 py-1 text-[11px] font-medium text-foreground active:scale-95 transition-smooth motion-reduce:transition-none touch-manipulation"
          >
            <Locate className="h-3 w-3" />
            Reintentar
          </button>
        </div>
      )}

      {primaryCta}

      <div className="flex items-center justify-between mb-2">
        <h3 className="font-medium text-[13px] text-foreground/70 tracking-wide">Servicios</h3>
      </div>
      {servicesGrid}
    </>
  );

  // ============== BOTTOM-SHEET LAYOUT (mobile + tablet portrait) ==============
  if (useBottomSheet) {
    const sheetHeight = sheetExpanded ? expandedHeight : collapsedHeight;
    return (
      <>
        <PageMeta
          title="LIORA · Asistencia en carretera"
          description="Solicita asistencia vial, médica o mecánica con un toque. Cobertura inmediata y proveedores certificados cerca de ti."
        />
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

          <div className="pointer-events-none absolute top-0 inset-x-0 h-28 z-10 bg-gradient-to-b from-black/15 to-transparent" />

          <div
            className={cn(
              "absolute top-0 inset-x-0 z-40 px-3.5 pt-[max(env(safe-area-inset-top),0.625rem)]",
              isTablet && "max-w-2xl mx-auto"
            )}
          >
            <MapSearch
              proximity={userCoords}
              onSelect={handleSelectLocation}
              placeholder="¿Dónde brindarás el servicio?"
            />
          </div>

          <button
            onClick={recenter}
            aria-label="Mi ubicación"
            style={{ bottom: sheetHeight + 14 }}
            className="absolute right-3.5 z-30 h-11 w-11 rounded-full bg-card/85 backdrop-blur-2xl border border-white/30 shadow-[0_4px_14px_rgba(0,0,0,0.10)] grid place-items-center active:scale-90 transition-[bottom] duration-300 motion-reduce:transition-none touch-manipulation"
          >
            <Locate className="h-[18px] w-[18px] text-foreground/80" strokeWidth={2} />
          </button>

          <div
            style={{
              height: sheetHeight,
              transform,
              transition: dragging
                ? "none"
                : "height 380ms cubic-bezier(0.32,0.72,0,1), transform 320ms cubic-bezier(0.32,0.72,0,1)",
            }}
            className="absolute inset-x-0 bottom-0 z-30 bg-card/92 backdrop-blur-2xl rounded-t-[32px] shadow-[0_-8px_28px_rgba(0,0,0,0.10)] border-t border-white/40 flex flex-col will-change-transform motion-reduce:!transition-none"
          >
            {/* Drag handle: tap/keyboard to toggle, drag to expand/collapse */}
            <div
              ref={handleRef}
              onClick={() => !dragging && setSheetExpanded((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSheetExpanded((v) => !v);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={sheetExpanded ? "Contraer panel" : "Expandir panel"}
              aria-expanded={sheetExpanded}
              className="pt-2 pb-3 grid place-items-center cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-t-[32px]"
              style={{ touchAction: "none" }}
            >
              <span
                className={cn(
                  "h-1.5 rounded-full bg-muted-foreground/30 transition-all motion-reduce:transition-none",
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

          <BottomNav hideSOS={sheetExpanded} />
        </div>
      </>
    );
  }

  // ============== SIDE-PANEL LAYOUT (desktop + tablet landscape) ==============
  // Panel narrows in tablet landscape so the map keeps its proportion.
  const panelWidth = isDesktop ? "w-[440px]" : "w-[340px]";
  const searchWidth = isDesktop ? "w-[460px]" : "w-[320px]";

  return (
    <>
      <PageMeta
        title="LIORA · Asistencia en carretera"
        description="Solicita asistencia vial, médica o mecánica con un toque. Cobertura inmediata y proveedores certificados cerca de ti."
      />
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
                className="h-10 w-10 rounded-full hover:bg-muted active:scale-95 grid place-items-center transition-smooth motion-reduce:transition-none touch-manipulation"
              >
                <Clock className="h-4 w-4 text-foreground" />
              </button>
              <button
                onClick={() => nav("/perfil")}
                aria-label="Perfil"
                className="h-10 w-10 rounded-full hover:bg-muted active:scale-95 grid place-items-center transition-smooth motion-reduce:transition-none touch-manipulation"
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
              placeholder="Buscar ubicación del servicio"
            />
          </div>

          <button
            onClick={recenter}
            aria-label="Mi ubicación"
            className="absolute right-6 bottom-6 z-30 h-14 w-14 rounded-full bg-card/95 backdrop-blur-xl border border-border/60 shadow-elevated grid place-items-center hover:scale-105 active:scale-95 transition-smooth motion-reduce:transition-none touch-manipulation"
          >
            <Locate className="h-5 w-5 text-foreground" />
          </button>
        </main>
      </div>
    </>
  );
}
