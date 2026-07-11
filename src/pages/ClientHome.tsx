import { useCallback, useEffect, useMemo, useState } from "react";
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
import { BottomSheet, type SheetSnap } from "@/components/BottomSheet";
import { ClientSheetContent } from "./ClientHome.SheetContent";
import { useActiveRequest } from "@/hooks/use-active-request";
import { SUPPORT_HREF } from "@/lib/support";
import {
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
  Repeat,
  ShieldCheck,
  FileText,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSosRemainingMs } from "@/lib/sos-cooldown";
import { toast } from "sonner";

export default function ClientHome() {
  const { user, role, roles, setActiveRole } = useAuth();
  const nav = useNavigate();
  const layout = useLayout();
  const { breakpoint, height: vh, prefersSidePanel } = layout;
  const isDesktop = breakpoint === "desktop";
  const isTablet = breakpoint === "tablet";
  const useBottomSheet = !prefersSidePanel; // mobile (any) + tablet portrait

  const { request: activeRequest } = useActiveRequest(user?.id);
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");
  const sheetExpanded = sheetSnap === "expanded";
  const [userCoords, setUserCoords] = useState<{ lng: number; lat: number; accuracy?: number } | null>(null);
  const [userAddress, setUserAddress] = useState<string | null>(null);
  const [searchMarker, setSearchMarker] = useState<MapMarker | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | undefined>(undefined);
  const [mapZoom, setMapZoom] = useState<number>(14);
  const [sosRemainingMs, setSosRemainingMs] = useState(() => getSosRemainingMs());
  const hasAssistancePoint = Boolean(searchMarker || userCoords);
  const hasGps = Boolean(userCoords);

  // Sheet snap heights (px) used to position floating elements above sheet.
  const collapsedRatio = isTablet ? 0.3 : 0.32;
  const collapsedHeight = Math.round((vh || window.innerHeight || 700) * collapsedRatio);

  useEffect(() => {
    if (prefersSidePanel) setSheetSnap("collapsed");
  }, [prefersSidePanel]);

  useEffect(() => {
    if (sosRemainingMs <= 0) return;
    const id = window.setInterval(() => {
      const remaining = getSosRemainingMs();
      setSosRemainingMs(remaining);
      if (remaining <= 0) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [sosRemainingMs > 0]);

  const handleSelectLocation = useCallback((r: SearchResult) => {
    setSearchMarker({ id: "search", lng: r.lng, lat: r.lat, color: "hsl(var(--accent-electric))" });
    setMapCenter([r.lng, r.lat]);
    setMapZoom(16);
  }, []);

  const handleManualMapLocation = useCallback(({ lng, lat }: { lng: number; lat: number }) => {
    setSearchMarker({ id: "manual", lng, lat, color: "hsl(var(--accent-electric))", label: "•" });
    setMapCenter([lng, lat]);
    setMapZoom(16);
  }, []);

  const goToActiveRequest = useCallback(() => {
    if (activeRequest) nav(`/request/${activeRequest.id}`);
  }, [activeRequest, nav]);

  const requestAssistanceHere = useCallback(() => {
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
  }, [searchMarker, userCoords, userAddress, nav]);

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

  const recenter = useCallback(() => {
    window.dispatchEvent(new CustomEvent("livemap:recenter"));
  }, []);

  const requestLocation = useCallback(() => {
    window.dispatchEvent(new Event("livemap:request-location"));
  }, []);

  const shareLocation = useCallback(async () => {
    if (!userCoords) {
      window.dispatchEvent(new Event("livemap:request-location"));
      return;
    }
    const url = `https://maps.google.com/?q=${userCoords.lat},${userCoords.lng}`;
    const text = `Mi ubicación en LIBRA: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Mi ubicación", text, url });
      } catch {
        /* share dismissal is not an error */
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  }, [userCoords]);

  const navigateTo = useCallback((to: string) => nav(to), [nav]);
  const handleSosTap = useCallback(() => {
    const remaining = getSosRemainingMs();
    if (remaining > 0) {
      setSosRemainingMs(remaining);
      toast.info(`Espera ${Math.ceil(remaining / 1000)}s antes de enviar otra emergencia`);
      return;
    }
    nav("/emergencia");
  }, [nav]);
  const toggleExpand = useCallback(
    () => setSheetSnap((s) => (s === "expanded" ? "collapsed" : "expanded")),
    []
  );
  const collapseSheet = useCallback(() => setSheetSnap("collapsed"), []);


  const services = useMemo(
    () => [
      ...SERVICES.map((s) => ({
        to: s.type === "librador" ? "/request/abogado" : `/servicio/${s.type}`,
        label: s.label,
        icon: s.icon,
        color: s.color,
      })),
      { to: "/cotizar", label: "Cotizar plan", icon: FileText, color: "bg-accent-electric" },
      { to: "/mi-poliza", label: "Mi póliza", icon: ShieldCheck, color: "bg-primary" },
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
  const hasSearchMarker = Boolean(searchMarker);
  const hasUserCoords = Boolean(userCoords);
  const isAdmin = roles.includes("admin");
  const showProviderSwitch = roles.includes("proveedor") || isAdmin;
  const sosCooling = sosRemainingMs > 0;
  const sosRemainingSec = Math.ceil(sosRemainingMs / 1000);

  const switchRole = useCallback(
    (nextRole: "proveedor" | "admin") => {
      if (!roles.includes(nextRole) && !isAdmin) return;
      setActiveRole(nextRole);
      window.location.assign(nextRole === "admin" ? "/admin" : "/proveedor");
    },
    [isAdmin, roles, setActiveRole]
  );

  // Stable identity to keep <LiveMap /> markers prop from changing every render.
  const mapMarkers = useMemo(
    () => (searchMarker ? [searchMarker] : []),
    [searchMarker]
  );

  const quickActions = useMemo(
    () => [
      { id: "share", label: "Compartir", icon: Share2, onClick: shareLocation },
      {
        id: "checkin",
        label: "Check-in",
        icon: CheckCircle2,
        onClick: () => userCoords && nav(`/historial`),
      },
      { id: "support", label: "Soporte", icon: Phone, href: SUPPORT_HREF },
      { id: "layers", label: "Capas", icon: Layers, onClick: () => {} },
    ],
    [shareLocation, userCoords, nav]
  );

  // Light, primitive snapshot for the memoized sheet content.
  const activeRequestId = activeRequest?.id ?? null;
  const activeRequestStatus = activeRequest?.status ?? null;
  const activeRequestServiceType = activeRequest?.service_type ?? null;
  const sheetActiveRequest = useMemo(
    () =>
      activeRequestId && activeRequestStatus && activeRequestServiceType
        ? {
            id: activeRequestId,
            status: activeRequestStatus,
            service_type: activeRequestServiceType,
          }
        : null,
    [activeRequestId, activeRequestStatus, activeRequestServiceType]
  );

  const bottomSheetContent = useMemo(
    () => (
      <ClientSheetContent
        services={services}
        hasGps={hasGps}
        hasAssistancePoint={hasAssistancePoint}
        hasSearchMarker={hasSearchMarker}
        userAddress={userAddress}
        hasUserCoords={hasUserCoords}
        activeRequest={sheetActiveRequest}
        isExpanded={sheetExpanded}
        onNavigate={navigateTo}
        onPrimary={requestAssistanceHere}
        onActive={goToActiveRequest}
        onRequestLocation={requestLocation}
        onToggleExpand={toggleExpand}
        onCollapse={useCallback(() => setSheetSnap("collapsed"), []) as unknown as () => void}

      />
    ),
    [
      services,
      hasGps,
      hasAssistancePoint,
      hasSearchMarker,
      userAddress,
      hasUserCoords,
      sheetActiveRequest,
      sheetExpanded,
      navigateTo,
      requestAssistanceHere,
      goToActiveRequest,
      requestLocation,
      toggleExpand,
    ]
  );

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
      <button
        onClick={() => nav("/proveedor/registro")}
        className="mt-4 w-full flex items-center gap-3 p-3 rounded-2xl border border-border/60 hover:bg-muted/40 transition-smooth text-left"
      >
        <span className="h-9 w-9 rounded-xl bg-primary/10 grid place-items-center text-primary shrink-0">
          <ArrowRight className="h-4 w-4" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold">Conviértete en proveedor</span>
          <span className="block text-[11px] text-muted-foreground">Atiende solicitudes en tu zona y genera ingresos.</span>
        </span>
      </button>
    </>
  );

  // ============== BOTTOM-SHEET LAYOUT (mobile + tablet portrait) ==============
  if (useBottomSheet) {
    // Floating quick-action row is anchored at collapsed snap height and fades on expand.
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
              autoCenterOnUser={false}
              center={mapCenter}
              zoom={mapZoom}
              markers={mapMarkers}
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

              {/* Emergency */}
              <button
                onClick={handleSosTap}
                disabled={sosCooling}
                aria-label="Emergencia SOS"
                className={cn(
                  "h-11 px-3 rounded-full grid grid-flow-col place-items-center gap-1.5 shrink-0",
                  "bg-emergency text-emergency-foreground shadow-emergency",
                  "active:scale-95 transition-transform touch-manipulation",
                  "disabled:opacity-70 disabled:grayscale"
                )}
              >
                <AlertTriangle className="h-[16px] w-[16px]" strokeWidth={2.6} />
                <span className="text-[12px] font-bold tracking-wide tabular-nums">
                  {sosCooling ? `${sosRemainingSec}s` : "SOS"}
                </span>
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
                onClick={() => nav("/perfil/config")}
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

            {(showProviderSwitch || isAdmin) && role === "cliente" && (
              <div className="mt-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
                {showProviderSwitch && (
                  <button
                    onClick={() => switchRole("proveedor")}
                    aria-label="Cambiar a vista proveedor"
                    className="h-10 px-4 surface-float rounded-full inline-flex items-center gap-2 active:scale-95 transition-transform shrink-0"
                  >
                    <Repeat className="h-[15px] w-[15px] text-primary" strokeWidth={2.3} />
                    <span className="text-[12px] font-semibold text-foreground/90">Vista proveedor</span>
                  </button>
                )}
                {isAdmin && (
                  <button
                    onClick={() => switchRole("admin")}
                    aria-label="Cambiar a vista admin"
                    className="h-10 px-4 surface-float rounded-full inline-flex items-center gap-2 active:scale-95 transition-transform shrink-0"
                  >
                    <Repeat className="h-[15px] w-[15px] text-primary" strokeWidth={2.3} />
                    <span className="text-[12px] font-semibold text-foreground/90">Vista admin</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ===== Floating quick actions (above sheet) ===== */}
          <div
            style={{ bottom: collapsedHeight + 14 }}
            className={cn(
              "absolute inset-x-0 z-30 px-3 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
              sheetSnap !== "collapsed" && "opacity-0 pointer-events-none translate-y-2"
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

          {/* ===== Collapse Sheet FAB ===== */}
          <div
            style={{ bottom: collapsedHeight + 72 }}
            className={cn(
              "absolute right-3 z-30 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
              sheetSnap === "collapsed" ? "opacity-0 pointer-events-none translate-y-2" : "opacity-100 translate-y-0"
            )}
          >
            <button
              type="button"
              onClick={() => setSheetSnap("collapsed")}
              aria-label="Contraer panel y ver mapa"
              className="h-11 w-11 surface-float rounded-full grid place-items-center active:scale-90 transition-transform touch-manipulation"
            >
              <ChevronDown className="h-[18px] w-[18px] text-foreground/80" strokeWidth={2} />
            </button>
          </div>

          {/* ===== Bottom Sheet ===== */}
          <BottomSheet snap={sheetSnap} onSnapChange={setSheetSnap}>
            {bottomSheetContent}
          </BottomSheet>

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
                onClick={handleSosTap}
                disabled={sosCooling}
                aria-label="Emergencia SOS"
                className={cn(
                  "h-10 px-3 rounded-full bg-emergency text-emergency-foreground inline-flex items-center gap-1.5",
                  "shadow-emergency hover:bg-emergency/90 active:scale-95 transition-smooth touch-manipulation",
                  "disabled:opacity-70 disabled:grayscale"
                )}
              >
                <AlertTriangle className="h-4 w-4" strokeWidth={2.5} />
                <span className="text-xs font-bold tabular-nums">{sosCooling ? `${sosRemainingSec}s` : "SOS"}</span>
              </button>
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
            autoCenterOnUser={false}
            center={mapCenter}
            zoom={mapZoom}
            markers={mapMarkers}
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
