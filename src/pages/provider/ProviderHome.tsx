import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Bell, LifeBuoy, Loader2, MapPin, Navigation, Phone, Camera,
  CheckCircle2, ChevronUp, Clock, Wrench,
} from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ProviderMap, type RequestPin } from "@/components/provider/ProviderMap";
import { AvailabilityToggle } from "@/components/provider/AvailabilityToggle";
import {
  IncomingRequestOverlay,
  type IncomingRequest,
} from "@/components/provider/IncomingRequestOverlay";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { ClientInfoCard } from "@/components/provider/ClientInfoCard";

import {
  distanceKm,
  estimatePayout,
  etaMinutes,
  type ProviderOperationalState,
  OPERATIONAL_LABEL,
} from "@/lib/provider";
import { getService, REQUEST_STATUS_LABEL, type ServiceType } from "@/lib/services";
import { cn } from "@/lib/utils";


/* ---------- status pill helpers ---------- */
const STATE_CLASS: Record<ProviderOperationalState, string> = {
  offline: "op-status--offline",
  available: "op-status--available",
  pending_request: "op-status--busy",
  en_route: "op-status--enroute",
  arrived: "op-status--enroute",
  servicing: "op-status--service",
  completed: "op-status--available",
};

export default function ProviderHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [provider, setProvider] = useState<any>(null);
  const [services, setServices] = useState<Set<ServiceType>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busyOnline, setBusyOnline] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [activeReq, setActiveReq] = useState<any | null>(null);
  const [incoming, setIncoming] = useState<IncomingRequest | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const dismissedRef = useRef<Set<string>>(new Set());
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  /* ---------- bootstrap ---------- */
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: p } = await supabase.from("providers").select("*").eq("user_id", user.id).maybeSingle();
      setProvider(p);
      if (p) {
        if (p.current_lat && p.current_lng) setLocation({ lat: p.current_lat, lng: p.current_lng });
        const { data: svc } = await supabase
          .from("provider_services")
          .select("service_type, active")
          .eq("provider_id", p.id);
        setServices(new Set((svc ?? []).filter((s) => s.active).map((s) => s.service_type as ServiceType)));
      }
      // notifications count (best-effort)
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .is("read_at", null);
      setUnreadAlerts(count ?? 0);
      setLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`provider-self-${user.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "providers", filter: `user_id=eq.${user.id}` },
        (payload) => setProvider((prev: any) => ({ ...(prev ?? {}), ...(payload.new as any) })),
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  /* ---------- GPS watch ---------- */
  useEffect(() => {
    if (!provider) return;
    if (!("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(next);
        pushLocation(next);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider?.id]);

  const lastPushRef = useRef(0);
  async function pushLocation(loc: { lat: number; lng: number }) {
    if (!provider) return;
    const now = Date.now();
    if (now - lastPushRef.current < 25_000) return;
    lastPushRef.current = now;
    await supabase
      .from("providers")
      .update({ current_lat: loc.lat, current_lng: loc.lng, last_location_at: new Date().toISOString() })
      .eq("id", provider.id);
  }

  /* ---------- realtime requests ---------- */
  useEffect(() => {
    if (!provider) return;
    loadRequests();
    const ch = supabase
      .channel(`provider-${provider.id}-feed`)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, () => loadRequests())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider?.id]);

  async function loadRequests() {
    if (!provider) return;
    const { data: r } = await supabase
      .from("service_requests")
      .select("*")
      .or(`status.eq.pending,provider_id.eq.${provider.id}`)
      .not("status", "in", "(completed,cancelled)")
      .order("created_at", { ascending: false })
      .limit(40);
    setRequests(r ?? []);
    const mine = (r ?? []).find((x) => x.provider_id === provider.id);
    setActiveReq(mine ?? null);
  }

  const eligible = useMemo(() => {
    if (!provider || provider.status !== "approved" || !provider.is_online) return [];
    const radius = Number(provider.coverage_radius_km ?? 10);
    return requests.filter((r) => {
      if (r.status !== "pending") return false;
      if (r.provider_id) return false;
      if (services.size > 0 && !services.has(r.service_type)) return false;
      if (!location) return true;
      return distanceKm(location, { lat: r.origin_lat, lng: r.origin_lng }) <= radius;
    });
  }, [requests, services, location, provider]);

  useEffect(() => {
    if (incoming || activeReq) return;
    const next = eligible.find((r) => !dismissedRef.current.has(r.id));
    if (!next) return;
    setIncoming({
      id: next.id,
      service_type: next.service_type,
      origin_lat: next.origin_lat,
      origin_lng: next.origin_lng,
      origin_address: next.origin_address,
      quoted_price: next.quoted_price,
      priority: (next.notes ?? "").includes("priority=sos") ? "sos" : "normal",
    });
  }, [eligible, incoming, activeReq]);

  const pins: RequestPin[] = useMemo(() => {
    const out: RequestPin[] = [];
    // When there's an active job, hide the generic pin — the pickup marker takes over.
    if (!activeReq) {
      eligible.slice(0, 12).forEach((r) =>
        out.push({ id: r.id, lat: r.origin_lat, lng: r.origin_lng, highlight: incoming?.id === r.id }),
      );
    }
    return out;
  }, [eligible, activeReq, incoming]);

  const activePickup = activeReq
    ? {
        lat: Number(activeReq.origin_lat),
        lng: Number(activeReq.origin_lng),
        serviceType: activeReq.service_type as string,
        address: activeReq.origin_address as string | null,
      }
    : null;


  /* ---------- actions ---------- */
  async function toggleOnline(next: boolean) {
    if (!provider) return;
    setBusyOnline(true);
    const { error } = await supabase
      .from("providers")
      .update({ is_online: next, operational_state: next ? "available" : "offline" })
      .eq("id", provider.id);
    setBusyOnline(false);
    if (error) return toast.error(error.message);
    setProvider({ ...provider, is_online: next, operational_state: next ? "available" : "offline" });
    toast.success(next ? "En servicio" : "Fuera de servicio");
  }

  async function acceptIncoming() {
    if (!incoming || !provider) return;
    const reqId = incoming.id;
    const { error } = await supabase
      .from("service_requests")
      .update({ provider_id: provider.id, status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", reqId)
      .eq("status", "pending");
    if (error) return toast.error(error.message);
    await supabase.from("providers").update({ operational_state: "en_route" }).eq("id", provider.id);
    setIncoming(null);
    toast.success("Trabajo aceptado");
    loadRequests();
  }
  function rejectIncoming() {
    if (!incoming) return;
    dismissedRef.current.add(incoming.id);
    setIncoming(null);
  }

  async function advanceStatus(target: string) {
    if (!activeReq) return;
    const patch: any = { status: target };
    if (target === "completed") patch.completed_at = new Date().toISOString();
    const { error } = await supabase.from("service_requests").update(patch).eq("id", activeReq.id);
    if (error) return toast.error(error.message);
    const stateMap: Record<string, ProviderOperationalState> = {
      enroute: "en_route", arrived: "arrived", in_progress: "servicing", completed: "available",
    };
    if (stateMap[target]) {
      await supabase.from("providers").update({ operational_state: stateMap[target] }).eq("id", provider.id);
    }
  }

  /* ---------- early returns ---------- */
  if (loading) {
    return (
      <ProviderShell fullscreen>
        <div className="absolute inset-0 grid place-items-center">
          <Loader2 className="animate-spin" style={{ color: "hsl(var(--op-blue))" }} />
        </div>
      </ProviderShell>
    );
  }
  if (!provider) return null;
  if (provider.status !== "approved") return null;

  const opState: ProviderOperationalState =
    (provider.operational_state as ProviderOperationalState) ??
    (provider.is_online ? "available" : "offline");

  const activeSvc = activeReq
    ? (() => { try { return getService(activeReq.service_type); } catch { return null; } })()
    : null;
  const activeDist = activeReq && location
    ? distanceKm(location, { lat: activeReq.origin_lat, lng: activeReq.origin_lng })
    : null;
  const activeEta = activeDist != null ? etaMinutes(activeDist) : null;

  return (
    <ProviderShell fullscreen>
      {/* MAP */}
      <ProviderMap
        providerLocation={location}
        requests={pins}
        coverageKm={Number(provider.coverage_radius_km ?? 10)}
        focusOn={incoming ? { lat: incoming.origin_lat, lng: incoming.origin_lng } : null}
        activePickup={activePickup}
        className="absolute inset-0"
      />


      {/* dim gradient for legibility */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-32"
        style={{ background: "linear-gradient(180deg, hsl(222 47% 5% / 0.55), transparent)" }}
      />

      {/* TOP BAR */}
      <div
        className="absolute top-0 inset-x-0 z-30 px-3 pointer-events-none"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.55rem)" }}
      >
        <div className="flex items-center gap-2">
          {/* Status pill (left) */}
          <div className="op-float rounded-full px-3 py-1.5 flex items-center gap-2 pointer-events-auto">
            <span className={cn("op-status-dot", STATE_CLASS[opState])} />
            <span className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--op-fg))" }}>
              {OPERATIONAL_LABEL[opState]}
            </span>
          </div>

          <div className="flex-1" />

          {/* Notifications */}
          <button
            type="button"
            onClick={() => toast.message(unreadAlerts ? `${unreadAlerts} alertas pendientes` : "Sin alertas")}
            className="op-float rounded-full h-10 w-10 grid place-items-center pointer-events-auto relative"
            aria-label="Alertas"
          >
            <Bell className="h-4 w-4" style={{ color: "hsl(var(--op-fg))" }} />
            {unreadAlerts > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full grid place-items-center text-[10px] font-bold"
                style={{ background: "hsl(var(--op-amber))", color: "hsl(35 100% 10%)" }}
              >
                {unreadAlerts > 9 ? "9+" : unreadAlerts}
              </span>
            )}
          </button>

          {/* Recenter */}
          <button
            type="button"
            onClick={() => location && nav(0)}
            className="op-float rounded-full h-10 w-10 grid place-items-center pointer-events-auto"
            aria-label="Recentrar"
          >
            <Navigation className="h-4 w-4" style={{ color: "hsl(var(--op-blue))" }} />
          </button>

          {/* Quick support */}
          <button
            type="button"
            onClick={() => nav("/ayuda")}
            className="op-float rounded-full h-10 w-10 grid place-items-center pointer-events-auto"
            aria-label="Soporte"
          >
            <LifeBuoy className="h-4 w-4" style={{ color: "hsl(var(--op-amber))" }} />
          </button>
        </div>
      </div>

      {/* INCOMING REQUEST overlay */}
      {incoming && (
        <IncomingRequestOverlay
          request={incoming}
          providerLocation={location}
          estimatedPayout={
            location
              ? estimatePayout(
                  incoming.service_type as ServiceType,
                  distanceKm(location, { lat: incoming.origin_lat, lng: incoming.origin_lng }),
                  Number(provider.base_fee ?? 0),
                  Number(provider.per_km_fee ?? 0),
                  Number(provider.commission_pct ?? 15),
                )
              : undefined
          }
          onAccept={acceptIncoming}
          onReject={rejectIncoming}
        />
      )}

      {/* BOTTOM SHEET */}
      <div
        className="absolute left-0 right-0 z-30"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 4rem)" }}
      >
        <div className="mx-2">
          <div
            className={cn(
              "op-float rounded-2xl p-3 transition-all",
              sheetExpanded ? "max-h-[65vh]" : "max-h-[44vh]",
              "overflow-y-auto",
            )}
          >
            {/* drag handle */}
            <button
              type="button"
              onClick={() => setSheetExpanded((v) => !v)}
              className="w-full flex flex-col items-center -mt-1 mb-2 pointer-events-auto"
              aria-label="Expandir panel"
            >
              <span className="h-1 w-10 rounded-full" style={{ background: "hsl(var(--op-line))" }} />
            </button>

            {activeReq ? (
              <ActiveServicePanel
                req={activeReq}
                svc={activeSvc}
                distKm={activeDist}
                etaMin={activeEta}
                userId={user!.id}
                onAdvance={advanceStatus}
                onDetail={() => nav(`/request/${activeReq.id}`)}
                onEvidence={() => nav("/proveedor/evidencia")}
              />
            ) : (
              <IdlePanel
                provider={provider}
                online={!!provider.is_online}
                busy={busyOnline}
                eligibleCount={eligible.length}
                eligible={eligible}
                location={location}
                onToggle={toggleOnline}
                onPick={(r) => setIncoming({
                  id: r.id, service_type: r.service_type,
                  origin_lat: r.origin_lat, origin_lng: r.origin_lng,
                  origin_address: r.origin_address, quoted_price: r.quoted_price,
                  priority: (r.notes ?? "").includes("priority=sos") ? "sos" : "normal",
                })}
              />
            )}
          </div>
        </div>
      </div>

      <ProviderBottomNav />
    </ProviderShell>
  );
}

/* ============================ subviews ============================ */

function IdlePanel({
  provider, online, busy, eligibleCount, eligible, location, onToggle, onPick,
}: any) {
  return (
    <div className="space-y-3">
      <AvailabilityToggle online={online} busy={busy} onToggle={onToggle} />

      {/* shift stats */}
      <div className="grid grid-cols-3 gap-2">
        <ShiftStat label="Hoy" value={`${provider.total_jobs ?? 0}`} sub="trabajos" />
        <ShiftStat label="Radio" value={`${provider.coverage_radius_km ?? 10}`} sub="km" />
        <ShiftStat label="Rating" value={`${Number(provider.rating ?? 5).toFixed(1)}★`} sub="" />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--op-muted))" }}>
            {online ? "Cola de solicitudes" : "Activa para recibir trabajos"}
          </p>
          {online && (
            <span className="op-chip op-chip--blue">{eligibleCount} en zona</span>
          )}
        </div>

        {online && eligibleCount === 0 && (
          <div className="op-panel-2 text-center py-6 text-sm" style={{ color: "hsl(var(--op-muted))" }}>
            <Clock className="h-5 w-5 mx-auto mb-1 opacity-70" />
            Esperando trabajos en tu zona…
          </div>
        )}

        <ul className="space-y-1.5">
          {eligible.slice(0, 6).map((r: any) => {
            const sv = (() => { try { return getService(r.service_type); } catch { return null; } })();
            const Ic = sv?.icon;
            const d = location ? distanceKm(location, { lat: r.origin_lat, lng: r.origin_lng }) : null;
            const sos = (r.notes ?? "").includes("priority=sos");
            return (
              <li key={r.id}>
                <button
                  onClick={() => onPick(r)}
                  className="w-full text-left flex items-center gap-3 p-2.5 op-panel-2 hover:brightness-125 transition"
                >
                  <span
                    className="h-10 w-10 rounded-lg grid place-items-center shrink-0"
                    style={{
                      background: "hsl(var(--op-blue-soft))",
                      color: "hsl(var(--op-blue))",
                      border: "1px solid hsl(var(--op-blue) / 0.3)",
                    }}
                  >
                    {Ic ? <Ic className="h-5 w-5" /> : <Wrench className="h-5 w-5" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold capitalize truncate" style={{ color: "hsl(var(--op-fg))" }}>
                        {sv?.label ?? r.service_type}
                      </p>
                      {sos && <span className="op-chip op-chip--red text-[9px] py-0">SOS</span>}
                    </div>
                    <p className="text-[11px] truncate flex items-center gap-1" style={{ color: "hsl(var(--op-muted))" }}>
                      <MapPin className="h-3 w-3" />{r.origin_address ?? "Ubicación"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold tabular-nums" style={{ color: "hsl(var(--op-fg))" }}>
                      {d != null ? `${d.toFixed(1)} km` : "—"}
                    </p>
                    {r.quoted_price && (
                      <p className="text-[11px] tabular-nums font-semibold" style={{ color: "hsl(var(--op-green))" }}>
                        ${Number(r.quoted_price).toLocaleString("es-MX")}
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ShiftStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="op-stat text-center">
      <div className="op-stat__label">{label}</div>
      <div className="op-stat__value">
        {value}
        {sub && <span className="ml-1 text-[10px] font-medium" style={{ color: "hsl(var(--op-muted))" }}>{sub}</span>}
      </div>
    </div>
  );
}

function ActiveServicePanel({
  req, svc, distKm: dKm, etaMin, userId, onAdvance, onDetail, onEvidence,
}: {
  req: any; svc: any; distKm: number | null; etaMin: number | null; userId: string;
  onAdvance: (s: string) => void; onDetail: () => void; onEvidence: () => void;
}) {
  const Ic = svc?.icon;
  const next = nextStatus(req.status);
  const steps = [
    { key: "accepted",   label: "Aceptado" },
    { key: "enroute",    label: "En camino" },
    { key: "arrived",    label: "En sitio" },
    { key: "in_progress",label: "En servicio" },
    { key: "completed",  label: "Completado" },
  ];
  const currentIdx = steps.findIndex((s) => s.key === req.status);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        <span
          className="h-12 w-12 rounded-2xl grid place-items-center shrink-0"
          style={{
            background: "hsl(var(--op-blue-soft))",
            color: "hsl(var(--op-blue))",
            border: "1px solid hsl(var(--op-blue) / 0.35)",
          }}
        >
          {Ic ? <Ic className="h-6 w-6" /> : <Wrench className="h-6 w-6" />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-bold capitalize truncate" style={{ color: "hsl(var(--op-fg))" }}>
            {svc?.label ?? req.service_type}
          </p>
          <p className="text-xs truncate" style={{ color: "hsl(var(--op-muted))" }}>
            {req.origin_address ?? "Ubicación"}
          </p>
        </div>
        <span className="op-chip op-chip--blue">{REQUEST_STATUS_LABEL[req.status] ?? req.status}</span>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-2">
        <div className="op-stat text-center">
          <div className="op-stat__label">Distancia</div>
          <div className="op-stat__value">{dKm != null ? `${dKm.toFixed(1)} km` : "—"}</div>
        </div>
        <div className="op-stat text-center">
          <div className="op-stat__label">ETA</div>
          <div className="op-stat__value">{etaMin != null ? `${etaMin} min` : "—"}</div>
        </div>
        <div className="op-stat text-center">
          <div className="op-stat__label">Pago</div>
          <div className="op-stat__value" style={{ color: "hsl(var(--op-green))" }}>
            {req.quoted_price ? `$${Number(req.quoted_price).toLocaleString("es-MX")}` : "—"}
          </div>
        </div>
      </div>

      {/* Timeline */}
      <ul className="space-y-1.5 px-1">
        {steps.map((s, i) => (
          <li
            key={s.key}
            className={cn(
              "op-tick",
              i < currentIdx && "op-tick--done",
              i === currentIdx && "op-tick--active",
            )}
            style={{ color: i <= currentIdx ? "hsl(var(--op-fg))" : "hsl(var(--op-muted))" }}
          >
            {s.label}
          </li>
        ))}
      </ul>

      {/* Inline evidence capture (until completed) */}
      {req.status !== "completed" && (
        <ActiveEvidenceCapture requestId={req.id} userId={userId} />
      )}

      {/* Big operational actions */}

      <div className="grid grid-cols-1 gap-2 pt-1">
        {next ? (
          <button onClick={() => onAdvance(next.value)} className="op-action op-action--primary">
            <ChevronUp className="h-5 w-5" />{next.label}
          </button>
        ) : (
          <button disabled className="op-action op-action--ghost opacity-60">
            <CheckCircle2 className="h-5 w-5" />Completado
          </button>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button onClick={onEvidence} className="op-action op-action--ghost text-[12px]">
            <Camera className="h-4 w-4" />Evidencia
          </button>
          <button onClick={onDetail} className="op-action op-action--ghost text-[12px]">
            <MapPin className="h-4 w-4" />Detalle
          </button>
          <a
            href="tel:"
            className="op-action op-action--amber text-[12px]"
          >
            <Phone className="h-4 w-4" />Cliente
          </a>
        </div>
      </div>
    </div>
  );
}

function nextStatus(s: string): { value: string; label: string } | null {
  switch (s) {
    case "accepted":    return { value: "enroute",     label: "Iniciar ruta" };
    case "enroute":     return { value: "arrived",     label: "He llegado" };
    case "arrived":     return { value: "in_progress", label: "Iniciar servicio" };
    case "in_progress": return { value: "completed",   label: "Completar servicio" };
    default: return null;
  }
}

/* ---------- Active-service evidence capture ---------- */
function ActiveEvidenceCapture({ requestId, userId }: { requestId: string; userId: string }) {
  const [count, setCount] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { count: c } = await supabase
        .from("evidence")
        .select("id", { count: "exact", head: true })
        .eq("request_id", requestId);
      if (!cancelled) setCount(c ?? 0);
    })();
    const ch = supabase
      .channel(`ev-${requestId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "evidence", filter: `request_id=eq.${requestId}` },
        async () => {
          const { count: c } = await supabase
            .from("evidence")
            .select("id", { count: "exact", head: true })
            .eq("request_id", requestId);
          setCount(c ?? 0);
        },
      )
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [requestId]);

  async function upload(file: File) {
    setUploading(true);
    try {
      const isImg = file.type.startsWith("image/");
      const isVid = file.type.startsWith("video/");
      const kind: "photo" | "video" | "audio" = isImg ? "photo" : isVid ? "video" : "audio";
      const ext = (file.name.split(".").pop() || "bin").toLowerCase();
      const path = `evidence/${userId}/${requestId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("support-attachments")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("evidence").insert({
        user_id: userId,
        request_id: requestId,
        kind,
        storage_path: path,
        mime_type: file.type,
      });
      if (insErr) throw insErr;
      toast.success("Evidencia guardada");
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo subir");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="op-panel-2 p-2.5 space-y-2">
      <div className="flex items-center justify-between px-0.5">
        <p className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--op-muted))" }}>
          Evidencia del servicio
        </p>
        <span className="op-chip op-chip--blue">{count} archivos</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => photoRef.current?.click()}
          disabled={uploading}
          className="op-action op-action--ghost text-[12px]"
          style={{ minHeight: 44 }}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          Foto
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="op-action op-action--ghost text-[12px]"
          style={{ minHeight: 44 }}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronUp className="h-4 w-4" />}
          Archivo
        </button>
      </div>
      <input
        ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
      />
      <input
        ref={fileRef} type="file" accept="image/*,video/*,audio/*,application/pdf" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
      />
    </div>
  );
}
