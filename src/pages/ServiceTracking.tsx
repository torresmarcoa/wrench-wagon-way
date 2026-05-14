import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Phone, MessageSquare, Star, MapPin, Clock, CheckCircle2, Loader2, Truck, Ambulance, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PageMeta } from "@/components/PageMeta";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type RequestRow = {
  id: string;
  service_type: "grua" | "ambulancia" | "librador" | string;
  status: string;
  origin_address: string | null;
  destination_address: string | null;
  estimated_distance_km: number | null;
  provider_id: string | null;
  providers?: {
    business_name: string;
    rating: number | null;
    total_services: number | null;
  } | null;
};

const ICON: Record<string, any> = { grua: Truck, ambulancia: Ambulance, librador: ShieldCheck };
const TITLE: Record<string, string> = {
  grua: "¡Tu grúa va en camino!",
  ambulancia: "¡La ambulancia va en camino!",
  librador: "¡Tu Librador va en camino!",
};
const SUB: Record<string, string> = {
  grua: "Tu servicio ha sido asignado y nuestra grúa ya va en camino.",
  ambulancia: "Unidad médica asignada, en ruta a tu ubicación.",
  librador: "Tu asesor está en ruta para acompañarte.",
};

export default function ServiceTracking() {
  const { requestId } = useParams();
  const nav = useNavigate();
  const [req, setReq] = useState<RequestRow | null>(null);
  const [eta, setEta] = useState(12);

  useEffect(() => {
    if (!requestId) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("service_requests")
        .select("id, service_type, status, origin_address, destination_address, estimated_distance_km, provider_id, providers(business_name, rating, total_services)")
        .eq("id", requestId)
        .maybeSingle();
      if (error) toast.error(error.message);
      if (!cancelled) setReq(data as any);
    })();

    const channel = supabase
      .channel(`req-${requestId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "service_requests", filter: `id=eq.${requestId}` }, (p: any) => {
        setReq((r) => (r ? { ...r, ...p.new } : r));
        if (p.new.status === "completed") nav(`/pago/exitoso/${requestId}`, { replace: true });
      })
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, [requestId, nav]);

  useEffect(() => {
    const t = setInterval(() => setEta((e) => Math.max(1, e - 1)), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!req) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const Icon = ICON[req.service_type] ?? Truck;
  const provName = req.providers?.business_name ?? "Asignación pendiente";
  const rating = req.providers?.rating ?? 4.9;
  const total = req.providers?.total_services ?? 0;
  const txn = `TXN-${req.id.slice(0, 8).toUpperCase()}`;

  return (
    <>
      <PageMeta title={TITLE[req.service_type] ?? "Seguimiento"} description="Seguimiento del servicio" />
      <div className="min-h-screen bg-background flex flex-col pb-6">
        {/* Hero */}
        <header className="bg-primary text-primary-foreground px-5 pt-4 pb-8 rounded-b-3xl relative">
          <button onClick={() => nav("/")} aria-label="Volver" className="absolute left-4 top-4 p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex flex-col items-center text-center pt-6">
            <div className="h-16 w-16 rounded-full bg-white/15 grid place-items-center backdrop-blur">
              <Icon className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-extrabold mt-3">{TITLE[req.service_type] ?? "En camino"}</h1>
            <p className="text-sm opacity-90 mt-1 max-w-xs">{SUB[req.service_type]}</p>
            <div className="mt-3 px-3 py-1 rounded-full bg-white/15 text-xs">Llegada estimada: {eta} min</div>
          </div>
        </header>

        <main className="flex-1 px-4 -mt-6 space-y-3">
          {/* Provider */}
          <Card className="p-4 flex items-center gap-3 shadow-md">
            <Avatar className="h-14 w-14">
              <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                {provName[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{provName}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Star className="h-3 w-3 fill-svc-fuel text-svc-fuel" /> {Number(rating).toFixed(1)} · {total} servicios
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 capitalize flex items-center gap-1">
                <Icon className="h-3 w-3" />
                {req.service_type} · {txn}
              </p>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" asChild>
              <a href="tel:5555555555"><Phone className="h-4 w-4 mr-2" />Llamar</a>
            </Button>
            <Button variant="outline" onClick={() => toast.info("Chat próximamente")}>
              <MessageSquare className="h-4 w-4 mr-2" />Enviar mensaje
            </Button>
          </div>

          {/* Map placeholder */}
          <Card className="overflow-hidden relative h-56">
            <div className="absolute inset-0 bg-gradient-to-br from-muted via-background to-muted/60" />
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 220" preserveAspectRatio="none">
              <path d="M40,180 C 120,160 180,120 240,80 S 360,40 380,30" stroke="hsl(var(--primary))" strokeWidth="4" strokeDasharray="6 6" fill="none" />
            </svg>
            <div className="absolute left-6 bottom-6 flex flex-col items-center">
              <span className="px-2 py-0.5 rounded-full bg-card border text-[10px] shadow">Tu ubicación</span>
              <div className="h-4 w-4 rounded-full bg-primary border-2 border-card mt-1 shadow" />
            </div>
            <div className="absolute right-6 top-6 flex flex-col items-center">
              <span className="px-2 py-0.5 rounded-full bg-card border text-[10px] shadow">Va en camino</span>
              <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground grid place-items-center mt-1 shadow">
                <Icon className="h-4 w-4" />
              </div>
            </div>
          </Card>

          {/* ETA */}
          <Card className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 text-primary grid place-items-center">
              <Clock className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-sm">Llegada estimada</p>
              <p className="text-xs text-muted-foreground">Te notificaremos cuando esté cerca.</p>
            </div>
            <span className="text-lg font-bold text-primary">{eta} min</span>
          </Card>

          <div className="flex items-center gap-2 text-sm text-success bg-success-soft border border-success/20 rounded-lg p-3">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Te llegaremos al lugar indicado.</span>
          </div>

          {req.origin_address && (
            <Card className="p-3 text-xs space-y-1">
              <p className="flex items-start gap-2"><MapPin className="h-3 w-3 mt-0.5 text-svc-towing" /><span><b>Origen:</b> {req.origin_address}</span></p>
              {req.destination_address && (
                <p className="flex items-start gap-2"><MapPin className="h-3 w-3 mt-0.5 text-success" /><span><b>Destino:</b> {req.destination_address}</span></p>
              )}
            </Card>
          )}
        </main>
      </div>
    </>
  );
}
