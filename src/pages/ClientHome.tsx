import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { AlertTriangle, MapPin, Clock, ShieldCheck, ChevronRight, Truck, Ambulance, Wrench, Hammer, Car, Award, FileText, HelpCircle, User, Fuel, Battery, Key } from "lucide-react";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);

  useEffect(() => {
    if (!user) return;
    loadActive();
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle()
      .then(({ data }) => setProfile(data));
    const ch = supabase
      .channel("client-active")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter: `client_id=eq.${user.id}` },
        () => loadActive())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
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

  if (activeRequest) {
    return (
      <div className="min-h-screen bg-background pb-32">
        <AppHeader />
        <main className="container max-w-2xl py-6 space-y-4">
          <Card className="p-6 shadow-card border-0 ring-1 ring-border/60">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">En curso</p>
                <h2 className="text-xl font-bold mt-0.5">Solicitud activa</h2>
              </div>
              <span className="text-[11px] px-3 py-1.5 rounded-full bg-warning-soft text-warning font-semibold">
                {REQUEST_STATUS_LABEL[activeRequest.status]}
              </span>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-full bg-emergency-soft grid place-items-center shrink-0">
                  <MapPin className="h-4 w-4 text-emergency" />
                </div>
                <div className="pt-1">
                  <p className="text-xs text-muted-foreground">Ubicación</p>
                  <p className="font-medium">{activeRequest.origin_address ?? "Tu ubicación"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-full bg-primary-soft grid place-items-center shrink-0">
                  <Clock className="h-4 w-4 text-primary" />
                </div>
                <div className="pt-1">
                  <p className="text-xs text-muted-foreground">Servicio</p>
                  <p className="font-medium capitalize">{activeRequest.service_type}</p>
                </div>
              </div>
              {activeRequest.quoted_price && (
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-muted-foreground">Cotización</span>
                  <strong className="text-lg">${activeRequest.quoted_price} <span className="text-xs text-muted-foreground font-normal">MXN</span></strong>
                </div>
              )}
            </div>
            <Button className="w-full mt-6 rounded-full h-12" onClick={() => nav(`/request/${activeRequest.id}`)}>
              Ver detalle y mapa
            </Button>
          </Card>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-7">
        {/* Greeting */}
        <div>
          <p className="text-sm text-muted-foreground">Hola{profile?.full_name ? `,` : ""}</p>
          <h1 className="text-3xl font-bold tracking-tight mt-0.5">
            {profile?.full_name?.split(" ")[0] ?? "Bienvenido"} 👋
          </h1>
        </div>

        {/* Emergency hero card */}
        <Card className="relative overflow-hidden border-0 shadow-emergency">
          <div className="absolute inset-0 bg-gradient-emergency" />
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -right-4 -bottom-8 h-32 w-32 rounded-full bg-white/5" />
          <div className="relative p-6 text-emergency-foreground">
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold opacity-90">Emergencia</p>
            <h2 className="text-2xl font-bold mt-1.5 leading-tight">¿Necesitas ayuda<br/>ahora mismo?</h2>
            <p className="text-sm opacity-90 mt-2">Conectamos contigo en menos de 8 minutos.</p>
            <button
              onClick={() => nav("/request/new?type=librador")}
              className="mt-5 inline-flex items-center gap-2 bg-white text-emergency font-semibold rounded-full px-5 py-3 text-sm shadow-lg hover:scale-[1.02] active:scale-95 transition-smooth"
            >
              <AlertTriangle className="h-4 w-4" strokeWidth={2.5} />
              Solicitar Asistencia
            </button>
          </div>
        </Card>

        {/* Trust badge */}
        <div className="flex items-center gap-3 bg-primary-soft rounded-2xl p-4">
          <div className="h-10 w-10 rounded-full bg-primary grid place-items-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-primary">Protección Garantizada</p>
            <p className="text-xs text-muted-foreground">Te enviamos primero un Librador que protege tu economía.</p>
          </div>
        </div>

        {/* Services grid - icon pills */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Servicios</h3>
            <span className="text-xs text-muted-foreground">Toca para solicitar</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { to: "/request/new?type=librador", label: "Librador", icon: ShieldCheck, color: "bg-[hsl(210_85%_45%)]" },
              { to: "/request/new?type=grua", label: "Grúa", icon: Truck, color: "bg-[hsl(25_90%_55%)]" },
              { to: "/request/new?type=ambulancia", label: "Ambulancia", icon: Ambulance, color: "bg-[hsl(340_82%_52%)]" },
              { to: "/request/new?type=mecanico", label: "Mecánico", icon: Wrench, color: "bg-[hsl(150_60%_40%)]" },
              { to: "/request/new?type=taller", label: "Taller", icon: Hammer, color: "bg-[hsl(260_55%_55%)]" },
              { to: "/request/new?type=grua", label: "Combustible", icon: Fuel, color: "bg-[hsl(40_95%_50%)]" },
              { to: "/request/new?type=mecanico", label: "Batería", icon: Battery, color: "bg-[hsl(150_60%_40%)]" },
              { to: "/request/new?type=mecanico", label: "Cerrajería", icon: Key, color: "bg-[hsl(210_85%_45%)]" },
              { to: "/vehiculos", label: "Mis Vehículos", icon: Car, color: "bg-[hsl(25_90%_55%)]" },
              { to: "/historial", label: "Historial", icon: Clock, color: "bg-[hsl(220_10%_45%)]" },
              { to: "/cobertura", label: "Cobertura", icon: MapPin, color: "bg-[hsl(340_82%_52%)]" },
              { to: "/lealtad", label: "Lealtad", icon: Award, color: "bg-[hsl(260_55%_55%)]" },
              { to: "/perfil", label: "Perfil", icon: User, color: "bg-[hsl(220_10%_45%)]" },
              { to: "/ayuda", label: "Ayuda", icon: HelpCircle, color: "bg-[hsl(210_85%_45%)]" },
            ].map((s) => (
              <button
                key={s.label + s.to}
                onClick={() => nav(s.to)}
                className="flex items-center gap-3 bg-card rounded-full pl-1.5 pr-4 py-1.5 shadow-card hover:shadow-elevated active:scale-[0.98] transition-smooth border border-border/40 text-left"
              >
                <div className={`h-11 w-11 rounded-full grid place-items-center shrink-0 ${s.color}`}>
                  <s.icon className="h-5 w-5 text-white" strokeWidth={2.2} />
                </div>
                <span className="font-semibold text-sm text-primary leading-tight">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
