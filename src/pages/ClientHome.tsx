import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LiveMap } from "@/components/LiveMap";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { AlertTriangle, MapPin, Clock, Car, Award, HelpCircle, User, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/Logo";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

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

  return (
    <div className="fixed inset-0 bg-background overflow-hidden">
      {/* Map background */}
      <LiveMap className="absolute inset-0" />

      {/* Top floating header */}
      <div className="absolute top-0 inset-x-0 z-20 p-3 pointer-events-none">
        <div className="flex items-center justify-between bg-card/90 backdrop-blur-xl rounded-full shadow-elevated px-4 py-2 pointer-events-auto border">
          <Logo className="h-7 w-auto" />
          <button
            onClick={() => nav("/perfil")}
            aria-label="Perfil"
            className="h-9 w-9 rounded-full bg-primary-soft grid place-items-center"
          >
            <User className="h-4 w-4 text-primary" />
          </button>
        </div>
      </div>

      {/* Bottom sheet */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 z-30 bg-card rounded-t-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.15)] transition-[height] duration-300 ease-out flex flex-col",
          sheetExpanded ? "h-[78vh]" : "h-[42vh]"
        )}
      >
        <button
          onClick={() => setSheetExpanded((v) => !v)}
          className="pt-2 pb-1 grid place-items-center"
          aria-label={sheetExpanded ? "Contraer" : "Expandir"}
        >
          <span className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
        </button>

        <div className="px-5 pb-28 overflow-y-auto flex-1">
          {/* Greeting */}
          <div className="flex items-end justify-between mb-4">
            <div>
              <p className="text-xs text-muted-foreground">Hola{profile?.full_name ? `,` : ""}</p>
              <h1 className="text-2xl font-bold tracking-tight">
                {profile?.full_name?.split(" ")[0] ?? "Bienvenido"} 👋
              </h1>
            </div>
            {!sheetExpanded && (
              <button onClick={() => setSheetExpanded(true)} className="text-xs text-primary font-medium flex items-center gap-1">
                Ver más <ChevronUp className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Active request card */}
          {activeRequest && (
            <Card className="p-4 mb-4 border-warning/40 bg-warning-soft/40">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs uppercase tracking-wider font-semibold text-warning">En curso</p>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-warning text-warning-foreground font-semibold">
                  {REQUEST_STATUS_LABEL[activeRequest.status]}
                </span>
              </div>
              <p className="font-semibold capitalize">{activeRequest.service_type}</p>
              <p className="text-xs text-muted-foreground truncate">{activeRequest.origin_address ?? "Tu ubicación"}</p>
              <Button size="sm" className="w-full mt-3 rounded-full" onClick={() => nav(`/request/${activeRequest.id}`)}>
                Ver detalle y mapa
              </Button>
            </Card>
          )}

          {/* Emergency CTA */}
          <button
            onClick={() => nav("/request/new?type=librador")}
            className="w-full bg-gradient-emergency text-emergency-foreground rounded-2xl p-4 flex items-center gap-3 shadow-emergency active:scale-[0.98] transition-smooth mb-5"
          >
            <div className="h-11 w-11 rounded-full bg-white/20 grid place-items-center shrink-0">
              <AlertTriangle className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div className="text-left flex-1">
              <p className="text-[10px] uppercase tracking-[0.18em] opacity-90 font-semibold">Emergencia</p>
              <p className="font-bold leading-tight">Solicitar Asistencia</p>
            </div>
          </button>

          {/* Services grid */}
          <h3 className="font-semibold text-sm mb-2">Servicios</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              ...SERVICES.map((s) => ({ to: `/servicio/${s.type}`, label: s.label, icon: s.icon, color: s.color })),
              { to: "/vehiculos", label: "Mis Vehículos", icon: Car, color: "bg-[hsl(25_90%_55%)]" },
              { to: "/historial", label: "Historial", icon: Clock, color: "bg-[hsl(220_10%_45%)]" },
              { to: "/cobertura", label: "Cobertura", icon: MapPin, color: "bg-[hsl(340_82%_52%)]" },
              { to: "/lealtad", label: "Lealtad", icon: Award, color: "bg-[hsl(260_55%_55%)]" },
              { to: "/ayuda", label: "Ayuda", icon: HelpCircle, color: "bg-[hsl(210_85%_45%)]" },
            ].map((s) => (
              <button
                key={s.label + s.to}
                onClick={() => nav(s.to)}
                className="flex items-center gap-2.5 bg-background rounded-full pl-1 pr-3 py-1 shadow-card hover:shadow-elevated active:scale-[0.98] transition-smooth border border-border/40 text-left"
              >
                <div className={`h-9 w-9 rounded-full grid place-items-center shrink-0 ${s.color}`}>
                  <s.icon className="h-4 w-4 text-white" strokeWidth={2.2} />
                </div>
                <span className="font-semibold text-xs text-primary leading-tight">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
