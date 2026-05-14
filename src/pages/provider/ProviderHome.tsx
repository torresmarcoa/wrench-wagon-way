import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Clock, MapPin, Loader2, Navigation } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ProviderMap, type RequestPin } from "@/components/provider/ProviderMap";
import { AvailabilityToggle } from "@/components/provider/AvailabilityToggle";
import {
  IncomingRequestOverlay,
  type IncomingRequest,
} from "@/components/provider/IncomingRequestOverlay";
import {
  distanceKm,
  estimatePayout,
  etaMinutes,
  type ProviderOperationalState,
  OPERATIONAL_LABEL,
} from "@/lib/provider";
import { getService, REQUEST_STATUS_LABEL, type ServiceType } from "@/lib/services";
import { cn } from "@/lib/utils";
import { ProviderStatusChecklist } from "@/components/provider/ProviderStatusChecklist";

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
  const dismissedRef = useRef<Set<string>>(new Set());
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  // bootstrap provider + services
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: p } = await supabase.from("providers").select("*").eq("user_id", user.id).maybeSingle();
      setProvider(p);
      if (p) {
        if (p.current_lat && p.current_lng) {
          setLocation({ lat: p.current_lat, lng: p.current_lng });
        }
        const { data: svc } = await supabase
          .from("provider_services")
          .select("service_type, active")
          .eq("provider_id", p.id);
        setServices(new Set((svc ?? []).filter((s) => s.active).map((s) => s.service_type as ServiceType)));
      }
      setLoading(false);
    })();
  }, [user]);

  // Realtime: react to status changes on own provider row (e.g. admin approves)
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`provider-self-${user.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "providers", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setProvider((prev: any) => ({ ...(prev ?? {}), ...(payload.new as any) }));
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  // GPS watch
  useEffect(() => {
    if (!provider) return;
    if (!("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(next);
        // throttle DB updates: only push every ~30s OR if moved > 100m
        pushLocation(next);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 }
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

  // realtime requests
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

  // Filter pending requests by enabled services + coverage radius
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

  // Surface incoming overlay for the freshest eligible pending request
  useEffect(() => {
    if (incoming) return;
    if (activeReq) return;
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
    if (activeReq) {
      out.push({
        id: activeReq.id,
        lat: activeReq.origin_lat,
        lng: activeReq.origin_lng,
        highlight: true,
      });
    } else {
      eligible.slice(0, 12).forEach((r) =>
        out.push({ id: r.id, lat: r.origin_lat, lng: r.origin_lng, highlight: incoming?.id === r.id })
      );
    }
    return out;
  }, [eligible, activeReq, incoming]);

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
    toast.success(next ? "Conectado" : "Desconectado");
  }

  async function acceptIncoming() {
    if (!incoming || !provider) return;
    const reqId = incoming.id;
    const { error } = await supabase
      .from("service_requests")
      .update({ provider_id: provider.id, status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", reqId)
      .eq("status", "pending");
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("providers").update({ operational_state: "en_route" }).eq("id", provider.id);
    setIncoming(null);
    toast.success("Solicitud aceptada");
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

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  // Provider not yet registered → wizard
  if (!provider) {
    nav("/proveedor/registro", { replace: true });
    return null;
  }
  if (provider.status !== "approved") {
    return <ProviderStatusChecklist provider={provider} servicesCount={services.size} />;
  }

  const opState: ProviderOperationalState =
    (provider.operational_state as ProviderOperationalState) ??
    (provider.is_online ? "available" : "offline");

  const activeSvc = activeReq ? (() => { try { return getService(activeReq.service_type); } catch { return null; } })() : null;
  const activeDist = activeReq && location
    ? distanceKm(location, { lat: activeReq.origin_lat, lng: activeReq.origin_lng })
    : null;
  const activeEta = activeDist != null ? etaMinutes(activeDist) : null;

  return (
    <div className="fixed inset-0 bg-background overflow-hidden">
      {/* MAP layer */}
      <ProviderMap
        providerLocation={location}
        requests={pins}
        coverageKm={Number(provider.coverage_radius_km ?? 10)}
        focusOn={incoming ? { lat: incoming.origin_lat, lng: incoming.origin_lng } : null}
        className="absolute inset-0"
      />

      {/* TOP status pill */}
      <div className="absolute top-0 inset-x-0 pt-[calc(env(safe-area-inset-top)+0.5rem)] px-3 z-30 pointer-events-none">
        <div className="flex items-center justify-between gap-2">
          <div className="surface-float rounded-full px-3 py-1.5 flex items-center gap-2 pointer-events-auto">
            <span className={cn(
              "h-2.5 w-2.5 rounded-full",
              opState === "offline" ? "bg-muted-foreground" :
              opState === "available" ? "bg-success animate-pulse" :
              "bg-primary"
            )} />
            <span className="text-xs font-semibold">{OPERATIONAL_LABEL[opState]}</span>
          </div>
          <button
            onClick={() => location && nav(0)}
            className="surface-float rounded-full h-9 w-9 grid place-items-center pointer-events-auto"
            aria-label="Recentrar"
          >
            <Navigation className="h-4 w-4 text-primary" />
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
                  Number(provider.commission_pct ?? 15)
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
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 4.5rem)" }}
      >
        <div className="mx-3">
          <Card className="surface-float p-4 space-y-3 max-h-[55vh] overflow-y-auto">
            {activeReq ? (
              <ActiveServicePanel
                req={activeReq}
                svc={activeSvc}
                distKm={activeDist}
                etaMin={activeEta}
                onAdvance={advanceStatus}
                onDetail={() => nav(`/request/${activeReq.id}`)}
              />
            ) : (
              <>
                <AvailabilityToggle
                  online={!!provider.is_online}
                  busy={busyOnline}
                  onToggle={toggleOnline}
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      {provider.is_online ? "Solicitudes cercanas" : "Activa para ver solicitudes"}
                    </p>
                    {provider.is_online && (
                      <Badge variant="secondary" className="text-[10px]">
                        {eligible.length}
                      </Badge>
                    )}
                  </div>
                  {provider.is_online && eligible.length === 0 && (
                    <div className="text-center py-6 text-sm text-muted-foreground">
                      <Clock className="h-5 w-5 mx-auto mb-1 opacity-60" />
                      Sin solicitudes en tu zona ahora.
                    </div>
                  )}
                  <ul className="space-y-1.5">
                    {eligible.slice(0, 5).map((r) => {
                      const sv = (() => { try { return getService(r.service_type); } catch { return null; } })();
                      const Ic = sv?.icon;
                      const d = location ? distanceKm(location, { lat: r.origin_lat, lng: r.origin_lng }) : null;
                      return (
                        <li key={r.id}>
                          <button
                            onClick={() => setIncoming({
                              id: r.id, service_type: r.service_type,
                              origin_lat: r.origin_lat, origin_lng: r.origin_lng,
                              origin_address: r.origin_address, quoted_price: r.quoted_price,
                              priority: (r.notes ?? "").includes("priority=sos") ? "sos" : "normal",
                            })}
                            className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-muted/40 transition-colors"
                          >
                            {Ic && (
                              <span className={cn("h-9 w-9 rounded-lg grid place-items-center text-white shrink-0", sv?.color)}>
                                <Ic className="h-4 w-4" />
                              </span>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold capitalize truncate">{sv?.label ?? r.service_type}</p>
                              <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                                <MapPin className="h-3 w-3" />{r.origin_address ?? "Ubicación"}
                              </p>
                            </div>
                            {d != null && <span className="text-xs tabular-nums text-muted-foreground">{d.toFixed(1)} km</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      <ProviderBottomNav />
    </div>
  );
}

function ActiveServicePanel({
  req, svc, distKm: dKm, etaMin, onAdvance, onDetail,
}: {
  req: any; svc: any; distKm: number | null; etaMin: number | null;
  onAdvance: (s: string) => void; onDetail: () => void;
}) {
  const Ic = svc?.icon;
  const next = nextStatus(req.status);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {Ic && (
          <span className={cn("h-12 w-12 rounded-2xl grid place-items-center text-white shrink-0", svc?.color)}>
            <Ic className="h-6 w-6" />
          </span>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-bold capitalize truncate">{svc?.label ?? req.service_type}</p>
          <p className="text-xs text-muted-foreground truncate">{req.origin_address ?? "Ubicación"}</p>
        </div>
        <Badge variant="secondary">{REQUEST_STATUS_LABEL[req.status] ?? req.status}</Badge>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Distancia" value={dKm != null ? `${dKm.toFixed(1)} km` : "—"} />
        <Stat label="ETA" value={etaMin != null ? `${etaMin} min` : "—"} />
        <Stat label="Pago" value={req.quoted_price ? `$${req.quoted_price}` : "—"} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {next ? (
          <Button onClick={() => onAdvance(next.value)}>{next.label}</Button>
        ) : (
          <Button disabled>Completado</Button>
        )}
        <Button variant="outline" onClick={onDetail}>Detalle</Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 py-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function nextStatus(s: string): { value: string; label: string } | null {
  switch (s) {
    case "accepted": return { value: "enroute", label: "En camino" };
    case "enroute": return { value: "arrived", label: "Llegué" };
    case "arrived": return { value: "in_progress", label: "Iniciar servicio" };
    case "in_progress": return { value: "completed", label: "Completar" };
    default: return null;
  }
}

