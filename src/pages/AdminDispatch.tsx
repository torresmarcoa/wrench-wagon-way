import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { PageMeta } from "@/components/PageMeta";
import { LiveMap } from "@/components/LiveMap";
import type { MapMarker } from "@/components/LiveMap/types";
import { REQUEST_STATUS_LABEL } from "@/lib/services";
import { toast } from "sonner";
import { format } from "date-fns";
import { Phone, MapPin, RefreshCw, X, AlertTriangle, Truck } from "lucide-react";

type Req = any;
type Prov = any;

const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  matched: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  accepted: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  enroute: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  arrived: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  in_progress: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export default function AdminDispatch() {
  const [requests, setRequests] = useState<Req[]>([]);
  const [providers, setProviders] = useState<Prov[]>([]);
  const [selected, setSelected] = useState<Req | null>(null);
  const [filter, setFilter] = useState("active");
  const [q, setQ] = useState("");

  useEffect(() => {
    load();
    const ch = supabase.channel("dispatch")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const [{ data: rs }, { data: ps }] = await Promise.all([
      supabase.from("service_requests").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("providers").select("id, business_name, type, status, is_online, current_lat, current_lng, user_id, rating"),
    ]);
    setRequests(rs ?? []);
    setProviders(ps ?? []);
    if (selected) {
      const updated = (rs ?? []).find((r: any) => r.id === selected.id);
      if (updated) setSelected(updated);
    }
  }

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (filter === "active" && ["completed", "cancelled"].includes(r.status)) return false;
      if (filter === "pending" && r.status !== "pending") return false;
      if (filter === "enroute" && !["enroute", "arrived", "in_progress"].includes(r.status)) return false;
      if (filter === "completed" && r.status !== "completed") return false;
      if (q && !`${r.service_type} ${r.origin_address ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [requests, filter, q]);

  const markers: MapMarker[] = useMemo(() => {
    const out: MapMarker[] = [];
    providers.filter(p => p.is_online && p.current_lat && p.current_lng).forEach(p => {
      out.push({ id: `p-${p.id}`, lng: p.current_lng, lat: p.current_lat, color: "#10b981", label: p.business_name });
    });
    requests.filter(r => !["completed", "cancelled"].includes(r.status) && r.origin_lat && r.origin_lng).forEach(r => {
      out.push({ id: `r-${r.id}`, lng: r.origin_lng, lat: r.origin_lat, color: r.status === "pending" ? "#f59e0b" : "#3b82f6", label: r.service_type });
    });
    return out;
  }, [providers, requests]);

  const center: [number, number] | undefined = useMemo(() => {
    const first = markers[0];
    return first ? [first.lng, first.lat] : undefined;
  }, [markers]);

  const onlineCount = providers.filter(p => p.is_online && p.status === "approved").length;
  const pendingCount = requests.filter(r => r.status === "pending").length;
  const activeCount = requests.filter(r => !["pending", "completed", "cancelled"].includes(r.status)).length;

  async function cancelRequest(r: Req) {
    if (!confirm("¿Cancelar esta solicitud desde dispatch?")) return;
    const { error } = await supabase.from("service_requests").update({
      status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: "admin",
    }).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Solicitud cancelada");
  }

  async function reassign(r: Req, providerId: string) {
    const { error } = await supabase.from("service_requests").update({
      provider_id: providerId, status: "matched",
    }).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Proveedor reasignado");
  }

  return (
    <>
      <PageMeta title="Dispatch Center · LIBRA" description="Centro de despacho en tiempo real" />
      <div className="p-4 lg:p-6 space-y-4">
        {/* Strip */}
        <div className="grid grid-cols-3 gap-3">
          <StripCard label="Pendientes" value={pendingCount} tone="warning" icon={AlertTriangle} />
          <StripCard label="En curso" value={activeCount} tone="info" icon={Truck} />
          <StripCard label="Online" value={onlineCount} tone="success" icon={RefreshCw} />
        </div>

        <div className="grid lg:grid-cols-[420px_1fr] gap-4 min-h-[600px]">
          {/* Left: list */}
          <Card className="flex flex-col overflow-hidden">
            <div className="p-3 border-b space-y-2">
              <Input placeholder="Buscar por tipo o dirección…" value={q} onChange={e => setQ(e.target.value)} />
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activas</SelectItem>
                  <SelectItem value="pending">Pendientes</SelectItem>
                  <SelectItem value="enroute">En ruta / en sitio</SelectItem>
                  <SelectItem value="completed">Completadas</SelectItem>
                  <SelectItem value="all">Todas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 overflow-y-auto divide-y">
              {filtered.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Sin resultados</p>}
              {filtered.map((r) => (
                <button key={r.id}
                  onClick={() => setSelected(r)}
                  className={`w-full text-left p-3 hover:bg-accent/50 transition-colors ${selected?.id === r.id ? "bg-accent/60" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium capitalize text-sm">{r.service_type}</p>
                    <Badge className={`text-[10px] ${STATUS_TONE[r.status] ?? ""}`} variant="secondary">
                      {REQUEST_STATUS_LABEL[r.status] ?? r.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-1">
                    <MapPin className="h-3 w-3" />{r.origin_address ?? "Sin dirección"}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">{format(new Date(r.created_at), "dd MMM HH:mm")}</p>
                </button>
              ))}
            </div>
          </Card>

          {/* Right: map + detail */}
          <div className="flex flex-col gap-4 min-w-0">
            <Card className="overflow-hidden h-[400px] relative">
              <LiveMap markers={markers} center={center} zoom={11} followUser={false} showRecenter={false} />
            </Card>

            {selected ? (
              <Card className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Servicio</p>
                    <h3 className="text-lg font-semibold capitalize">{selected.service_type}</h3>
                    <p className="text-xs text-muted-foreground">ID {selected.id.slice(0, 8)}</p>
                  </div>
                  <Badge className={STATUS_TONE[selected.status] ?? ""} variant="secondary">
                    {REQUEST_STATUS_LABEL[selected.status] ?? selected.status}
                  </Badge>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <Detail label="Origen" value={selected.origin_address ?? "—"} />
                  <Detail label="Destino" value={selected.destination_address ?? "—"} />
                  <Detail label="Distancia" value={selected.estimated_distance_km ? `${selected.estimated_distance_km} km` : "—"} />
                  <Detail label="Cotización" value={selected.quoted_price ? `$${selected.quoted_price}` : "—"} />
                  <Detail label="Creado" value={format(new Date(selected.created_at), "dd MMM yyyy HH:mm")} />
                  {selected.accepted_at && <Detail label="Aceptado" value={format(new Date(selected.accepted_at), "dd MMM HH:mm")} />}
                </div>

                <div className="border-t pt-3">
                  <p className="text-xs text-muted-foreground mb-2">Reasignar proveedor</p>
                  <div className="flex gap-2 flex-wrap">
                    <Select onValueChange={(v) => reassign(selected, v)}>
                      <SelectTrigger className="w-64"><SelectValue placeholder="Elegir proveedor disponible" /></SelectTrigger>
                      <SelectContent>
                        {providers.filter(p => p.status === "approved" && p.is_online).map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.business_name} · ⭐ {p.rating}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="outline"><Phone className="h-4 w-4 mr-1" />Llamar cliente</Button>
                  <Button size="sm" variant="outline"><Phone className="h-4 w-4 mr-1" />Llamar proveedor</Button>
                  <Button size="sm" variant="destructive" className="ml-auto" onClick={() => cancelRequest(selected)}>
                    <X className="h-4 w-4 mr-1" />Cancelar
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="p-8 text-center text-sm text-muted-foreground">Selecciona un servicio del listado para ver detalles y acciones.</Card>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function StripCard({ label, value, tone, icon: Icon }: { label: string; value: number; tone: string; icon: any }) {
  const colors: Record<string, string> = {
    warning: "text-amber-600", info: "text-sky-600", success: "text-emerald-600",
  };
  return (
    <Card className="p-4 flex items-center justify-between">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold tabular-nums ${colors[tone]}`}>{value}</p>
      </div>
      <Icon className={`h-5 w-5 ${colors[tone]} opacity-70`} />
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="font-medium truncate">{value}</p>
    </div>
  );
}
