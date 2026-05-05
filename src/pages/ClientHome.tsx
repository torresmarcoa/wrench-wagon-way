import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { AlertTriangle, MapPin, Clock } from "lucide-react";
import { toast } from "sonner";

export default function ClientHome() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [activeRequest, setActiveRequest] = useState<any | null>(null);

  useEffect(() => {
    if (!user) return;
    loadActive();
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
      <div className="min-h-screen bg-background pb-20">
        <AppHeader />
        <main className="container max-w-2xl py-6 space-y-4">
          <Card className="p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Solicitud activa</h2>
              <span className="text-xs px-3 py-1 rounded-full bg-warning/15 text-warning-foreground border border-warning/30 font-medium">
                {REQUEST_STATUS_LABEL[activeRequest.status]}
              </span>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex gap-2"><MapPin className="h-4 w-4 text-emergency mt-0.5" /><span>{activeRequest.origin_address ?? "Tu ubicación"}</span></div>
              <div className="flex gap-2"><Clock className="h-4 w-4 text-muted-foreground mt-0.5" /><span>Servicio: <strong className="capitalize">{activeRequest.service_type}</strong></span></div>
              {activeRequest.quoted_price && <div className="flex gap-2"><span className="text-muted-foreground">Cotización:</span><strong>${activeRequest.quoted_price} MXN</strong></div>}
            </div>
            <Button variant="outline" className="w-full mt-6" onClick={() => nav(`/request/${activeRequest.id}`)}>
              Ver detalle y mapa
            </Button>
          </Card>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-6">
        <div className="text-center pt-4">
          <h1 className="text-3xl font-bold mb-2">¿Necesitas ayuda?</h1>
          <p className="text-muted-foreground">Toca el botón rojo y conectamos con el más cercano.</p>
        </div>

        <button
          onClick={() => nav("/request/new?type=librador")}
          className="w-full aspect-square max-w-xs mx-auto block rounded-full bg-gradient-emergency text-emergency-foreground font-bold text-2xl shadow-emergency animate-pulse-emergency transition-smooth hover:scale-105 active:scale-95"
        >
          <div className="flex flex-col items-center justify-center gap-3">
            <AlertTriangle className="h-16 w-16" strokeWidth={2.5} />
            EMERGENCIA
          </div>
        </button>

        <p className="text-center text-xs text-muted-foreground">Te enviaremos primero a un <strong>Librador</strong> para proteger tu economía.</p>

        <div className="space-y-2 pt-4">
          <p className="text-sm font-medium text-muted-foreground">O elige otro servicio:</p>
          <div className="grid grid-cols-2 gap-3">
            {SERVICES.filter(s => s.type !== "librador").map((s) => (
              <Card key={s.type} className="p-4 cursor-pointer hover:shadow-elevated transition-smooth" onClick={() => nav(`/request/new?type=${s.type}`)}>
                <s.icon className="h-6 w-6 text-primary mb-2" />
                <p className="font-semibold text-sm">{s.label}</p>
                <p className="text-xs text-muted-foreground line-clamp-2">{s.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
