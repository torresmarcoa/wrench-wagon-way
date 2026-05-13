import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { REQUEST_STATUS_LABEL } from "@/lib/services";
import { toast } from "sonner";
import { MapPin, Phone, Star, Clock } from "lucide-react";
import { LiveMap } from "@/components/LiveMap";

export default function RequestDetail() {
  const { id } = useParams();
  const { user, role } = useAuth();
  const nav = useNavigate();
  const [req, setReq] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [stars, setStars] = useState(5);

  useEffect(() => {
    if (!id) return;
    load();
    const ch = supabase.channel(`req-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  useEffect(() => {
    if (!req?.provider_id) return;
    const ch = supabase.channel(`prov-${req.provider_id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "providers", filter: `id=eq.${req.provider_id}` }, (payload) => {
        setProvider((prev: any) => prev ? { ...prev, ...payload.new } : prev);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [req?.provider_id]);

  async function load() {
    const { data } = await supabase.from("service_requests").select("*").eq("id", id!).maybeSingle();
    setReq(data);
    if (data?.provider_id) {
      const { data: p } = await supabase.from("providers").select("*").eq("id", data.provider_id).maybeSingle();
      if (p) {
        const { data: prof } = await supabase.from("profiles").select("full_name, phone").eq("id", p.user_id).maybeSingle();
        setProvider({ ...p, profiles: prof });
      }
    }
  }

  async function cancel() {
    if (!confirm("¿Cancelar esta solicitud?")) return;
    const minutesElapsed = (Date.now() - new Date(req.created_at).getTime()) / 60000;
    const penalty = minutesElapsed > 15 && req.quoted_price ? req.quoted_price * 0.5 : 0;
    await supabase.from("service_requests").update({
      status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: "client",
      final_price: penalty,
    }).eq("id", id!);
    toast.success(penalty > 0 ? `Cancelado. Penalización: $${penalty.toFixed(0)}` : "Cancelado sin cargo");
  }

  async function rate() {
    await supabase.from("ratings").insert({
      request_id: id!, client_id: user!.id, provider_id: req.provider_id, stars,
    });
    toast.success("¡Gracias por tu calificación!");
    nav("/");
  }

  if (!req) return <div className="min-h-screen grid place-items-center">Cargando...</div>;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader back title="Detalle de solicitud" />
      <main className="container max-w-2xl py-6 space-y-4">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold capitalize">{req.service_type}</h2>
            <span className="px-3 py-1 rounded-full bg-warning/15 border border-warning/30 text-sm font-medium">
              {REQUEST_STATUS_LABEL[req.status]}
            </span>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex gap-2"><MapPin className="h-4 w-4 text-emergency mt-0.5 shrink-0" /><span>{req.origin_address}</span></div>
            {req.destination_address && <div className="flex gap-2 text-muted-foreground"><MapPin className="h-4 w-4 mt-0.5 shrink-0" />→ {req.destination_address}</div>}
            <div className="flex gap-2"><Clock className="h-4 w-4 mt-0.5 text-muted-foreground" /><span>{new Date(req.created_at).toLocaleTimeString()}</span></div>
            <div className="pt-2 flex justify-between border-t mt-3">
              <span className="text-muted-foreground">Cotización</span>
              <strong>{req.quoted_price === 0 ? "Cubierto" : `$${req.quoted_price} MXN`}</strong>
            </div>
          </div>
        </Card>

        {provider && (
          <Card className="p-6 space-y-3">
            <h3 className="font-semibold">Tu proveedor</h3>
            <p className="text-lg font-bold">{provider.business_name}</p>
            <p className="text-sm text-muted-foreground">{provider.profiles?.full_name}</p>
            <div className="flex items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-warning text-warning" /> {provider.rating} ({provider.total_jobs} servicios)
            </div>
            {provider.profiles?.phone && (
              <Button variant="outline" className="w-full" asChild>
                <a href={`tel:${provider.profiles.phone}`}><Phone className="h-4 w-4 mr-2" />Llamar</a>
              </Button>
            )}
          </Card>
        )}

        {/* Live map */}
        <Card className="overflow-hidden p-0">
          <LiveMap
            className="w-full h-72"
            center={[req.origin_lng, req.origin_lat]}
            zoom={14}
            markers={[
              { id: "origin", lng: req.origin_lng, lat: req.origin_lat, color: "hsl(0 85% 55%)", label: "C" },
              ...(provider?.current_lng && provider?.current_lat
                ? [{ id: "provider", lng: provider.current_lng, lat: provider.current_lat, color: "hsl(220 90% 56%)", label: "P" }]
                : []),
              ...(req.destination_lng && req.destination_lat
                ? [{ id: "dest", lng: req.destination_lng, lat: req.destination_lat, color: "hsl(140 60% 45%)", label: "D" }]
                : []),
            ]}
            routeCoords={
              provider?.current_lng && provider?.current_lat
                ? [[provider.current_lng, provider.current_lat], [req.origin_lng, req.origin_lat]]
                : undefined
            }
            followUser={false}
          />
        </Card>

        {req.status === "completed" && role === "cliente" && (
          <Card className="p-6 space-y-3">
            <h3 className="font-semibold">Califica el servicio</h3>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setStars(n)}>
                  <Star className={`h-8 w-8 ${n <= stars ? "fill-warning text-warning" : "text-muted"}`} />
                </button>
              ))}
            </div>
            <Button className="w-full" onClick={rate}>Enviar calificación</Button>
          </Card>
        )}

        {!["completed", "cancelled"].includes(req.status) && req.client_id === user?.id && (
          <Button variant="outline" className="w-full" onClick={cancel}>Cancelar solicitud</Button>
        )}
      </main>
    </div>
  );
}
