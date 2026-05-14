import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Ambulance, AlertTriangle, Phone, Loader2, Brain, Clock, MapPin, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageMeta } from "@/components/PageMeta";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ServicePaymentCheckout } from "@/components/ServicePaymentCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Incident = "accidente_grave" | "persona_inconsciente" | "lesion_leve" | "solo_traslado";
type Patient = "respira_normal" | "dificultad_respirar" | "sangrado";

const INCIDENTS: { id: Incident; label: string; icon: string; severity: number }[] = [
  { id: "accidente_grave", label: "Accidente grave", icon: "🚑", severity: 3 },
  { id: "persona_inconsciente", label: "Persona inconsciente", icon: "👤", severity: 3 },
  { id: "lesion_leve", label: "Lesión leve", icon: "🩹", severity: 1 },
  { id: "solo_traslado", label: "Solo traslado", icon: "🚐", severity: 1 },
];

const PATIENTS: { id: Patient; label: string; icon: string; severity: number }[] = [
  { id: "respira_normal", label: "Respira normal", icon: "🫁", severity: 0 },
  { id: "dificultad_respirar", label: "Dificultad para respirar", icon: "💨", severity: 2 },
  { id: "sangrado", label: "Sangrado", icon: "🩸", severity: 2 },
];

export default function RequestAmbulanciaWizard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);

  const result = useMemo(() => {
    if (!incident) return null;
    const sev = (INCIDENTS.find((i) => i.id === incident)?.severity ?? 0) +
                (PATIENTS.find((p) => p.id === patient!)?.severity ?? 0);
    const level = sev >= 4 ? "ALTA" : sev >= 2 ? "MEDIA" : "BAJA";
    const type = sev >= 4 ? "AVANZADA" : sev >= 2 ? "INTERMEDIA" : "BÁSICA";
    const price = sev >= 4 ? 5200 : sev >= 2 ? 3620 : 2400;
    const eta = sev >= 4 ? 6 : 8;
    return { sev, level, type, price, eta };
  }, [incident, patient]);

  async function submit() {
    if (!user || !incident || !result) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.from("service_requests").insert({
        client_id: user.id,
        service_type: "ambulancia",
        origin_lat: 0,
        origin_lng: 0,
        origin_address: "Ubicación actual",
        estimated_distance_km: 3.2,
        quoted_price: result.price,
        payment_method: "card",
        notes: `Incidente: ${incident}${patient ? ` · Paciente: ${patient}` : ""} · Nivel: ${result.level} · Ambulancia: ${result.type}`,
        status: "pending",
      }).select().single();
      if (error) throw error;
      setCheckoutId(data.id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageMeta title="Solicitar Ambulancia · Libra" description="Atención médica de emergencia" />
      <PaymentTestModeBanner />
      <div className="min-h-screen bg-background flex flex-col pb-32">
        <header className="bg-primary text-primary-foreground px-5 py-3 flex items-center gap-2 sticky top-0 z-10">
          <button onClick={() => nav(-1)} aria-label="Volver" className="p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold flex-1">Solicitar ambulancia</h1>
          <button className="text-xs px-3 py-1 rounded-full bg-white/15">Ayuda</button>
        </header>

        <main className="flex-1 px-4 py-4 space-y-4">
          {/* Step 1 */}
          <Section number={1} title="¿Qué pasó?">
            <div className="grid grid-cols-2 gap-2">
              {INCIDENTS.map((i) => (
                <ChoiceTile
                  key={i.id}
                  selected={incident === i.id}
                  onClick={() => setIncident(i.id)}
                  icon={i.icon}
                  label={i.label}
                />
              ))}
            </div>
          </Section>

          {/* Step 2 */}
          <Section number={2} title="¿Estado del paciente?">
            <div className="grid grid-cols-3 gap-2">
              {PATIENTS.map((p) => (
                <ChoiceTile
                  key={p.id}
                  selected={patient === p.id}
                  onClick={() => setPatient(p.id)}
                  icon={p.icon}
                  label={p.label}
                  small
                />
              ))}
            </div>
          </Section>

          {/* AI hint */}
          {incident && (
            <div className="flex items-start gap-2 px-2 text-xs text-muted-foreground">
              <Brain className="h-4 w-4 text-svc-safety mt-0.5 shrink-0" />
              <p>El sistema está determinando el tipo de ambulancia, nivel de urgencia y precio estimado.</p>
            </div>
          )}

          {/* Result */}
          {result && (
            <Card className="p-4 space-y-3">
              <p className="text-center text-xs uppercase tracking-wider text-muted-foreground font-semibold">Resultado automático</p>
              <div className="grid grid-cols-3 gap-2">
                <ResultStat color="primary" icon={<Ambulance className="h-4 w-4" />} label="Tipo" value={result.type} />
                <ResultStat color={result.level === "ALTA" ? "destructive" : result.level === "MEDIA" ? "fuel" : "success"} icon={<AlertTriangle className="h-4 w-4" />} label="Urgencia" value={result.level} />
                <ResultStat color="success" icon={<Tag className="h-4 w-4" />} label="Precio" value={`$${result.price.toLocaleString()} MXN`} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Mini icon={<Clock className="h-3 w-3" />} label="Tiempo estimado" value={`${result.eta} minutos`} />
                <Mini icon={<MapPin className="h-3 w-3" />} label="Unidad más cercana" value="A 3.2 km de ti" />
              </div>
            </Card>
          )}

          {/* SOS */}
          <Card className="p-3 bg-destructive/10 border-destructive/30">
            <p className="text-xs text-destructive font-semibold mb-2">En caso de emergencia grave, llama al 911 inmediatamente</p>
            <Button asChild variant="destructive" size="sm" className="w-full">
              <a href="tel:911"><Phone className="h-4 w-4 mr-2" />LLAMAR 911</a>
            </Button>
          </Card>

          {result && (
            <Card className="p-3 bg-primary-soft text-xs space-y-1">
              <p className="font-semibold text-primary">Ejemplo</p>
              <p>• Nivel detectado: <b>URGENCIA {result.level}</b></p>
              <p>• Ambulancia asignada: <b>{result.type}</b></p>
              <p>• Tiempo estimado: <b>{result.eta} minutos</b></p>
            </Card>
          )}
        </main>

        <footer className="fixed bottom-0 left-0 right-0 bg-background border-t px-4 py-3 z-20">
          <Button
            size="lg"
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            disabled={submitting || !incident}
            onClick={submit}
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Ambulance className="h-4 w-4 mr-2" />}
            CONFIRMAR Y SOLICITAR
          </Button>
          <p className="text-[10px] text-center text-muted-foreground mt-1">🔒 Tu información viaja 100% segura</p>
        </footer>
      </div>

      <Dialog open={!!checkoutId} onOpenChange={(o) => !o && setCheckoutId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Confirma el pago</DialogTitle></DialogHeader>
          {checkoutId && result && (
            <ServicePaymentCheckout
              serviceKey="ambulancia_basica"
              requestId={checkoutId}
              overrideAmountCents={result.price * 100}
              returnUrl={`${window.location.origin}/pago/exitoso/${checkoutId}`}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Section({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold grid place-items-center">{number}</span>
        <h2 className="font-semibold">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

function ChoiceTile({ selected, onClick, icon, label, small }: { selected: boolean; onClick: () => void; icon: string; label: string; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-xl border-2 p-3 flex flex-col items-center gap-1 text-center transition-all",
        selected ? "border-primary bg-primary-soft shadow-sm" : "border-border bg-card hover:border-primary/40",
        small ? "py-2" : ""
      )}
    >
      <span className={small ? "text-2xl" : "text-3xl"}>{icon}</span>
      <span className={cn("font-medium", small ? "text-[11px]" : "text-xs")}>{label}</span>
    </button>
  );
}

function ResultStat({ color, icon, label, value }: { color: "primary" | "destructive" | "success" | "fuel"; icon: React.ReactNode; label: string; value: string }) {
  const map = {
    primary: "text-primary bg-primary/10",
    destructive: "text-destructive bg-destructive/10",
    success: "text-success bg-success/10",
    fuel: "text-svc-fuel bg-svc-fuel/10",
  } as const;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className={`h-8 w-8 rounded-full grid place-items-center ${map[color]}`}>{icon}</div>
      <p className="text-[10px] uppercase text-muted-foreground">{label}</p>
      <p className="text-xs font-bold">{value}</p>
    </div>
  );
}

function Mini({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 bg-muted/40 rounded-lg p-2">
      <span className="text-muted-foreground">{icon}</span>
      <div className="leading-tight">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="font-semibold">{value}</p>
      </div>
    </div>
  );
}
