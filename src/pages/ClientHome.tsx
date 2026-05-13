import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BottomNav } from "@/components/BottomNav";
import { LiveMap, MapMarker } from "@/components/LiveMap";
import { MapSearch, SearchResult } from "@/components/MapSearch";
import { PageMeta } from "@/components/PageMeta";
import { Logo } from "@/components/Logo";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { useLayout } from "@/hooks/use-breakpoint";
import { useSheetGesture } from "@/hooks/use-sheet-gesture";
import { useActiveRequest } from "@/hooks/use-active-request";
import { SUPPORT_HREF } from "@/lib/support";
import {
  AlertTriangle,
  MapPin,
  Clock,
  Car,
  Award,
  HelpCircle,
  Locate,
  User,
  Phone,
  ArrowRight,
  Bell,
  Settings,
  Share2,
  Layers,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const layout = useLayout();
  const { breakpoint, height: vh, prefersSidePanel } = layout;
  const isDesktop = breakpoint === "desktop";
  const isTablet = breakpoint === "tablet";
  const useBottomSheet = !prefersSidePanel; // mobile (any) + tablet portrait

  const { request: activeRequest } = useActiveRequest(user?.id);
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

  // Sheet snap heights (px) — collapsed compact ~32%, expanded ~84%.
  const collapsedRatio = isTablet ? 0.3 : 0.32;
  const expandedRatio = isTablet ? 0.72 : 0.84;
  const collapsedHeight = Math.round((vh || window.innerHeight || 700) * collapsedRatio);
  const expandedHeight = Math.round((vh || window.innerHeight || 700) * expandedRatio);

  const { handleRef, transform, dragging } = useSheetGesture({
    expanded: sheetExpanded,
    setExpanded: setSheetExpanded,
    collapsedHeight,
    expandedHeight,
  });

  useEffect(() => {
    if (prefersSidePanel) setSheetExpanded(false);
  }, [prefersSidePanel]);

  const handleSelectLocation = (r: SearchResult) => {
    setSearchMarker({ id: "search", lng: r.lng, lat: r.lat, color: "hsl(var(--accent-electric))" });
    setMapCenter([r.lng, r.lat]);
    setMapZoom(16);
  };

  const handleManualMapLocation = ({ lng, lat }: { lng: number; lat: number }) => {
    setSearchMarker({ id: "manual", lng, lat, color: "hsl(var(--accent-electric))", label: "•" });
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

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setProfile(data);
        setProfileLoaded(true);
      });
  }, [user]);

  const recenter = () => window.dispatchEvent(new CustomEvent("livemap:recenter"));

  const shareLocation = async () => {
    if (!userCoords) {
      window.dispatchEvent(new Event("livemap:request-location"));
      return;
    }
    const url = `https://maps.google.com/?q=${userCoords.lat},${userCoords.lng}`;
    const text = `Mi ubicación en LIBRA: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Mi ubicación", text, url });
      } catch {}
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  };

  const services = useMemo(
    () => [
      ...SERVICES.map((s) => ({
        to: `/servicio/${s.type}`,
        label: s.label,
        icon: s.icon,
        color: s.color,
      })),
      { to: "/vehiculos", label: "Vehículos", icon: Car, color: "bg-svc-towing" },
      { to: "/historial", label: "Historial", icon: Clock, color: "bg-svc-history" },
      { to: "/cobertura", label: "Cobertura", icon: MapPin, color: "bg-svc-coverage" },
      { to: "/lealtad", label: "Lealtad", icon: Award, color: "bg-svc-loyalty" },
      { to: "/ayuda", label: "Ayuda", icon: HelpCircle, color: "bg-svc-help" },
    ],
    []
  );

  const compact = useBottomSheet;
  const greetingName = profile?.full_name?.split(" ")[0] ?? "Bienvenido";
  const greetingInitial = (profile?.full_name?.[0] ?? "L").toUpperCase();

  // ---------- Reusable sub-blocks ----------

  const servicesGrid = (
    <div className="grid grid-cols-4 gap-2.5">
      {services.map((s) => (
        <button
          key={s.label + s.to}
          onClick={() => nav(s.to)}
          className="group flex flex-col items-center gap-1.5 py-1 active:scale-[0.94] transition-transform duration-200 motion-reduce:transition-none touch-manipulation select-none"
        >
          <div
            className={cn(
              "h-12 w-12 rounded-2xl grid place-items-center shrink-0 shadow-card",
              "transition-shadow duration-200 group-active:shadow-sm",
              s.color
            )}
          >
            <s.icon className="h-[18px] w-[18px] text-white" strokeWidth={2.2} />
          </div>
          <span className="text-[11px] font-medium text-foreground/85 leading-tight text-center max-w-full truncate">
            {s.label}
          </span>
        </button>
      ))}
    </div>
  );

  const primaryCta = activeRequest ? (
    <button
      onClick={goToActiveRequest}
      className={cn(
        "w-full rounded-2xl flex items-center justify-between gap-3 px-4 transition-all duration-200 motion-reduce:transition-none touch-manipulation",
        "bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98]",
        "h-14 mb-3"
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
        "bg-primary text-primary-foreground hover:bg-primary/95 active:scale-[0.98] shadow-glow",
        "disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none",
        "h-12 mb-3 text-[14px] font-semibold"
      )}
    >
      Solicitar asistencia
      <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
    </button>
  );

  const assistancePointRow = (
    <div className="mb-3 flex items-center gap-2.5 px-1">
      <div className="h-9 w-9 rounded-full bg-accent-electric-soft grid place-items-center shrink-0">
        {hasGps ? (
          <CheckCircle2 className="h-4 w-4 text-accent-electric" strokeWidth={2.4} />
        ) : (
          <MapPin className="h-4 w-4 text-accent-electric" strokeWidth={2.2} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
          Punto de asistencia
        </p>
        {searchMarker ? (
          <p className="text-[13px] font-medium truncate text-foreground">
            Ubicación seleccionada
            {!hasGps && (
              <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">(sin GPS)</span>
            )}
          </p>
        ) : userAddress ? (
          <p className="text-[13px] font-medium truncate text-foreground">{userAddress}</p>
        ) : userCoords ? (
          <p className="text-[13px] font-medium text-foreground">Tu ubicación actual</p>
        ) : (
          <p className="text-[13px] text-muted-foreground">Detectando ubicación…</p>
        )}
      </div>
    </div>
  );

  const noGpsBanner = !hasAssistancePoint && (
    <div className="mb-3 rounded-2xl bg-warning-soft px-3 py-2.5 text-[12px] flex items-center gap-2 flex-wrap">
      <p className="flex-1 min-w-[140px] text-foreground/80">Aún sin GPS confirmado.</p>
      <button
        onClick={() => window.dispatchEvent(new Event("livemap:request-location"))}
        aria-label="Reintentar ubicación"
        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-card border border-border px-2.5 py-1 text-[11px] font-medium text-foreground active:scale-95 transition-smooth touch-manipulation"
      >
        <Locate className="h-3 w-3" />
        Reintentar
      </button>
      <a
        href={SUPPORT_HREF}
        aria-label="Llamar a soporte 24/7"
        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2.5 py-1 text-[11px] font-medium active:scale-95 transition-smooth touch-manipulation"
      >
        <Phone className="h-3 w-3" />
        Soporte
      </a>
    </div>
  );

  // Used by side-panel layout (desktop/tablet landscape)
  const panelContent = (
    <>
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
      {assistancePointRow}
      {noGpsBanner}
      {primaryCta}
      <div className="flex items-center justify-between mb-2.5 mt-1">
        <h3 className="font-semibold text-[13px] text-foreground/75 tracking-wide">Servicios</h3>
      </div>
      {servicesGrid}
    </>
  );

  // ============== BOTTOM-SHEET LAYOUT (mobile + tablet portrait) ==============
  if (useBottomSheet) {
    const sheetHeight = sheetExpanded ? expandedHeight : collapsedHeight;
    const quickActions = [
      {
        id: "share",
        label: "Compartir",
        icon: Share2,
        onClick: shareLocation,
      },
      {
        id: "checkin",
        label: "Check-in",
        icon: CheckCircle2,
        onClick: () => userCoords && nav(`/historial`),
      },
      {
        id: "support",
        label: "Soporte",
        icon: Phone,
        href: SUPPORT_HREF,
      },
      {
        id: "layers",
        label: "Capas",
        icon: Layers,
        onClick: () => {},
      },
    ];

    return (
      <>
        <PageMeta
          title="LIBRA · Asistencia en carretera"
          description="Solicita asistencia vial, médica o mecánica con un toque. Cobertura inmediata y proveedores certificados cerca de ti."
        />
        <div className="fixed inset-0 overflow-hidden bg-background">
          {/* Map layer */}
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

          {/* Subtle top scrim so floating controls pop */}
          <div className="pointer-events-none absolute top-0 inset-x-0 h-32 z-10 bg-gradient-to-b from-background/35 via-background/10 to-transparent" />

          {/* ===== Top floating row: brand selector + circular controls ===== */}
          <div
            className={cn(
              "absolute top-0 inset-x-0 z-40 px-3 pt-[max(env(safe-area-inset-top),0.625rem)]",
              isTablet && "max-w-2xl mx-auto"
            )}
          >
            <div className="flex items-center gap-2">
              {/* Brand / greeting selector */}
              <button
                onClick={() => nav("/perfil")}
                aria-label="Perfil"
                className="flex-1 min-w-0 h-11 surface-float rounded-full pl-1.5 pr-3 flex items-center gap-2 active:scale-[0.98] transition-transform"
              >
                <span className="h-8 w-8 rounded-full bg-gradient-primary text-primary-foreground grid place-items-center text-[13px] font-semibold shrink-0 shadow-card">
                  {greetingInitial}
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-[10px] uppercase tracking-[0.14em] font-semibold text-muted-foreground leading-none">
                    LIBRA
                  </span>
                  <span className="block text-[13px] font-semibold text-foreground truncate leading-tight mt-0.5">
                    {profileLoaded ? `Hola, ${greetingName}` : "Cargando…"}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" strokeWidth={2.4} />
              </button>

              {/* Notifications */}
              <button
                onClick={() => nav("/historial")}
                aria-label="Notificaciones"
                className="relative h-11 w-11 surface-float rounded-full grid place-items-center active:scale-95 transition-transform shrink-0"
              >
                <Bell className="h-[17px] w-[17px] text-foreground/85" strokeWidth={2} />
                {activeRequest && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-emergency ring-2 ring-card" />
                )}
              </button>

              {/* Settings */}
              <button
                onClick={() => nav("/configuracion")}
                aria-label="Ajustes"
                className="h-11 w-11 surface-float rounded-full grid place-items-center active:scale-95 transition-transform shrink-0"
              >
                <Settings className="h-[17px] w-[17px] text-foreground/85" strokeWidth={2} />
              </button>
            </div>

            {/* Search pill — second row */}
            <div className="mt-2.5">
              <MapSearch
                proximity={userCoords}
                onSelect={handleSelectLocation}
                placeholder="¿Dónde necesitas asistencia?"
              />
            </div>
          </div>

          {/* ===== Floating quick actions (above sheet) ===== */}
          <div
            style={{ bottom: sheetHeight + 14 }}
            className={cn(
              "absolute inset-x-0 z-30 px-3 transition-[bottom,opacity] duration-300 ease-spring motion-reduce:transition-none",
              sheetExpanded && "opacity-0 pointer-events-none translate-y-2"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none -mx-1 px-1">
                {quickActions.map((qa) => {
                  const Icon = qa.icon;
                  const inner = (
                    <>
                      <Icon className="h-[14px] w-[14px] text-primary" strokeWidth={2.2} />
                      <span className="text-[12px] font-semibold text-foreground/90">
                        {qa.label}
                      </span>
                    </>
                  );
                  const cls =
                    "shrink-0 h-10 surface-float rounded-full px-3.5 inline-flex items-center gap-1.5 active:scale-95 transition-transform touch-manipulation";
                  return qa.href ? (
                    <a key={qa.id} href={qa.href} aria-label={qa.label} className={cls}>
                      {inner}
                    </a>
                  ) : (
                    <button
                      key={qa.id}
                      onClick={qa.onClick}
                      aria-label={qa.label}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                })}
              </div>

              {/* Recenter FAB */}
              <button
                onClick={recenter}
                aria-label="Mi ubicación"
                className="shrink-0 h-11 w-11 surface-float rounded-full grid place-items-center active:scale-90 transition-transform touch-manipulation"
              >
                <Locate className="h-[18px] w-[18px] text-foreground/80" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* ===== Bottom Sheet ===== */}
          <div
            style={{
              height: sheetHeight,
              transform,
              transition: dragging
                ? "none"
                : "height 380ms cubic-bezier(0.32,0.72,0,1), transform 320ms cubic-bezier(0.32,0.72,0,1)",
            }}
            className="absolute inset-x-0 bottom-0 z-30 bg-card/94 backdrop-blur-2xl rounded-t-[28px] shadow-elevated border-t border-white/40 flex flex-col will-change-transform motion-reduce:!transition-none"
          >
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
              className="pt-2.5 pb-2 grid place-items-center cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-electric/40 rounded-t-[28px]"
              style={{ touchAction: "none" }}
            >
              <span
                className={cn(
                  "h-[5px] rounded-full bg-muted-foreground/30 transition-all motion-reduce:transition-none",
                  dragging ? "w-14 bg-muted-foreground/50" : "w-9"
                )}
              />
            </div>

            <div
              className={cn(
                "px-4 pb-28 flex-1 overscroll-contain",
                dragging ? "overflow-hidden" : "overflow-y-auto"
              )}
            >
              {assistancePointRow}
              {noGpsBanner}
              {primaryCta}

              <div className="flex items-center justify-between mb-2.5 mt-1 px-1">
                <h3 className="font-semibold text-[13px] text-foreground/85 tracking-wide">
                  Servicios
                </h3>
                <button
                  onClick={() => setSheetExpanded(true)}
                  className="text-[11px] font-medium text-accent-electric"
                >
                  {sheetExpanded ? "" : "Ver todos"}
                </button>
              </div>
              {servicesGrid}
            </div>
          </div>

          <BottomNav hideSOS={sheetExpanded} />
        </div>
      </>
    );
  }

  // ============== SIDE-PANEL LAYOUT (desktop + tablet landscape) ==============
  const panelWidth = isDesktop ? "w-[440px]" : "w-[340px]";
  const searchWidth = isDesktop ? "w-[460px]" : "w-[320px]";

  return (
    <>
      <PageMeta
        title="LIBRA · Asistencia en carretera"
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
            <Logo size={28} />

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
    </>
  );
}
