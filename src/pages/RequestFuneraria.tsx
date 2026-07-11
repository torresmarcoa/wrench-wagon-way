import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Church, Phone, Loader2, Clock, MapPin, Tag,
  Truck, Package, FileText, HeartHandshake, Check, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageMeta } from "@/components/PageMeta";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ServicePaymentCheckout } from "@/components/ServicePaymentCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMembership } from "@/hooks/use-membership";
import { SUPPORT_PHONE_TEL, SUPPORT_PHONE_DISPLAY } from "@/lib/support";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Assistance = "traslado" | "paquete" | "tramites" | "asesoria";
type PackageId = "basico" | "tradicional" | "premium";

const ASSISTANCE: { id: Assistance; label: string; icon: any; sub: string }[] = [
  { id: "traslado", label: "Traslado", icon: Truck, sub: "Recolección y traslado a funeraria" },
  { id: "paquete", label: "Paquete funerario", icon: Package, sub: "Servicio integral" },
  { id: "tramites", label: "Trámites", icon: FileText, sub: "Acta, permisos, traslado interestatal" },
  { id: "asesoria", label: "Asesoría 24/7", icon: HeartHandshake, sub: "Guía en los primeros pasos" },
];

const PACKAGES: { id: PackageId; label: string; price: number; includes: string[]; highlighted?: boolean }[] = [
  {
    id: "basico",
    label: "Básico",
    price: 18500,
    includes: ["Traslado local", "Ataúd económico", "Trámites básicos", "Sala de velación 12 h"],
  },
  {
    id: "tradicional",
    label: "Tradicional",
    price: 32900,
    highlighted: true,
    includes: [
      "Traslado local + preparación",
      "Ataúd de madera",
      "Trámites completos",
      "Sala 24 h + café",
      "Carroza y coordinación",
    ],
  },
  {
    id: "premium",
    label: "Premium",
    price: 58900,
    includes: [
      "Traslado y preparación premium",
      "Ataúd metálico o fino",
      "Trámites completos + gestor",
      "Sala 48 h + servicio",
      "Ceremonia con cortejo",
      "Recordatorios impresos",
    ],
  },
];

export default function RequestFuneraria() {
  const { user } = useAuth();
  const nav = useNavigate();
  const membership = useMembership();

  const [assist, setAssist] = useState<Assistance | null>(null);
  const [pkg, setPkg] = useState<PackageId | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);

  const memberDiscount = membership.isActive
    ? ((membership.plan?.tier ?? 0) >= 2 ? 0.15 : 0.10)
    : 0;


  const result = useMemo(() => {
    if (!assist) return null;
    let base = 1500; // asesoría / trámites
    if (assist === "traslado") base = 3200;
    if (assist === "paquete" && pkg) base = PACKAGES.find((p) => p.id === pkg)!.price;

    const discount = Math.round(base * memberDiscount);
    const price = base - discount;
    const eta = assist === "asesoria" ? 5 : assist === "traslado" ? 25 : 15;
    return { base, discount, price, eta };
  }, [assist, pkg, memberDiscount]);

  const canSubmit =
    !!assist &&
    (assist !== "paquete" || !!pkg) &&
    contactName.trim().length >= 2 &&
    contactPhone.trim().length >= 8;

  async function submit() {
    if (!user || !assist || !result || !canSubmit) return;
    setSubmitting(true);
    try {
      const summary = [
        `Asistencia: ${ASSISTANCE.find((a) => a.id === assist)?.label}`,
        pkg ? `Paquete: ${PACKAGES.find((p) => p.id === pkg)?.label}` : null,
        `Contacto: ${contactName} · ${contactPhone}`,
        notes ? `Notas: ${notes}` : null,
        memberDiscount ? `Descuento membresía: ${Math.round(memberDiscount * 100)}%` : null,
      ].filter(Boolean).join(" · ");

      const { data, error } = await supabase.from("service_requests").insert({
        client_id: user.id,
        service_type: "funeraria",
        origin_lat: 0,
        origin_lng: 0,
        origin_address: "Ubicación actual",
        estimated_distance_km: 5,
        quoted_price: result.price,
        payment_method: "card",
        notes: summary,
        status: "pending",
      }).select().single();
      if (error) throw error;

      // Trámites y asesoría: no van a checkout inmediato — se agenda contacto.
      if (assist === "tramites" || assist === "asesoria") {
        toast.success("Un asesor te contactará en breve.");
        nav(`/seguimiento/${data.id}`);
      } else {
        setCheckoutId(data.id);
      }
    } catch (e: any) {
      toast.error(e.message ?? "No pudimos registrar la solicitud");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageMeta title="Asistencia Funeraria · Libra" description="Servicios funerarios con acompañamiento 24/7" />
      <PaymentTestModeBanner />
      <div className="min-h-screen bg-background flex flex-col pb-32">
        <header className="bg-primary text-primary-foreground px-5 py-3 flex items-center gap-2 sticky top-0 z-10">
          <button onClick={() => nav(-1)} aria-label="Volver" className="p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold flex-1">Asistencia funeraria</h1>
          <a
            href={`tel:${SUPPORT_PHONE_TEL}`}
            className="text-xs px-3 py-1.5 rounded-full bg-white/15 flex items-center gap-1.5"
          >
            <Phone className="h-3.5 w-3.5" /> {SUPPORT_PHONE_DISPLAY}
          </a>
        </header>

        <main className="flex-1 px-4 py-4 space-y-4">
          {/* Guía primeros pasos */}
          <Card className="p-3 bg-primary-soft border-primary/20">
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-primary">Estamos contigo</p>
                <p className="text-muted-foreground">
                  Un asesor está disponible las 24 h. Elige el tipo de asistencia que necesitas y coordinamos todo por ti.
                </p>
              </div>
            </div>
          </Card>

          {/* Paso 1: tipo de asistencia */}
          <Section number={1} title="¿Qué tipo de asistencia necesitas?">
            <div className="grid grid-cols-2 gap-2">
              {ASSISTANCE.map((a) => {
                const Icon = a.icon;
                const selected = assist === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => { setAssist(a.id); if (a.id !== "paquete") setPkg(null); }}
                    className={cn(
                      "rounded-xl border-2 p-3 flex flex-col items-start gap-1.5 text-left transition-all",
                      selected ? "border-primary bg-primary-soft shadow-sm" : "border-border bg-card hover:border-primary/40",
                    )}
                  >
                    <span className="h-8 w-8 rounded-lg bg-svc-funeral/15 grid place-items-center">
                      <Icon className="h-4 w-4 text-svc-funeral" />
                    </span>
                    <span className="text-sm font-semibold">{a.label}</span>
                    <span className="text-[11px] text-muted-foreground leading-tight">{a.sub}</span>
                  </button>
                );
              })}
            </div>
          </Section>

          {/* Paso 2 (condicional): paquete */}
          {assist === "paquete" && (
            <Section number={2} title="Elige el paquete">
              <div className="space-y-2">
                {PACKAGES.map((p) => {
                  const selected = pkg === p.id;
                  const finalPrice = memberDiscount ? Math.round(p.price * (1 - memberDiscount)) : p.price;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setPkg(p.id)}
                      className={cn(
                        "w-full rounded-xl border-2 p-3 text-left transition-all",
                        selected ? "border-primary bg-primary-soft shadow-sm" : "border-border bg-card hover:border-primary/40",
                        p.highlighted && !selected ? "ring-1 ring-primary/30" : "",
                      )}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold">{p.label}</span>
                        <span className="text-sm font-bold text-primary">
                          ${finalPrice.toLocaleString()} MXN
                        </span>
                      </div>
                      {memberDiscount > 0 && (
                        <p className="text-[10px] text-success mt-0.5">
                          −{Math.round(memberDiscount * 100)}% por membresía activa
                        </p>
                      )}
                      <ul className="mt-2 grid gap-1">
                        {p.includes.map((x) => (
                          <li key={x} className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                            <Check className="h-3 w-3 text-success mt-0.5 shrink-0" /> {x}
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          {/* Paso 3: contacto */}
          {assist && (assist !== "paquete" || pkg) && (
            <Section number={assist === "paquete" ? 3 : 2} title="Datos de contacto">
              <div className="space-y-2">
                <Input
                  placeholder="Nombre de quien coordina"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
                <Input
                  placeholder="Teléfono de contacto"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
                <Textarea
                  placeholder="Notas (ubicación del deceso, hospital, referencias, etc.)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </Section>
          )}

          {/* Resultado */}
          {result && (
            <Card className="p-4 space-y-3">
              <p className="text-center text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                Cotización estimada
              </p>
              <div className="grid grid-cols-3 gap-2">
                <ResultStat icon={<Church className="h-4 w-4" />} label="Servicio" value={ASSISTANCE.find((a) => a.id === assist)!.label} />
                <ResultStat icon={<Clock className="h-4 w-4" />} label="Contacto" value={`${result.eta} min`} />
                <ResultStat icon={<Tag className="h-4 w-4" />} label="Total" value={`$${result.price.toLocaleString()}`} />
              </div>
              {result.discount > 0 && (
                <p className="text-[11px] text-success text-center">
                  Ahorro por membresía: ${result.discount.toLocaleString()} MXN
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Mini icon={<MapPin className="h-3 w-3" />} label="Cobertura" value="Nacional 24/7" />
                <Mini icon={<HeartHandshake className="h-3 w-3" />} label="Acompañamiento" value="Asesor asignado" />
              </div>
            </Card>
          )}
        </main>

        <footer className="fixed bottom-0 left-0 right-0 bg-background border-t px-4 py-3 z-20">
          <Button
            size="lg"
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            disabled={submitting || !canSubmit}
            onClick={submit}
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Church className="h-4 w-4 mr-2" />}
            {assist === "tramites" || assist === "asesoria" ? "SOLICITAR CONTACTO" : "CONFIRMAR Y CONTINUAR"}
          </Button>
          <p className="text-[10px] text-center text-muted-foreground mt-1">
            🔒 Tratamos tu información con máxima confidencialidad
          </p>
        </footer>
      </div>

      <Dialog open={!!checkoutId} onOpenChange={(o) => !o && setCheckoutId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Confirma el pago</DialogTitle></DialogHeader>
          {checkoutId && result && (
            <ServicePaymentCheckout
              serviceKey="funeraria_basica"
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

function ResultStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className="h-8 w-8 rounded-full grid place-items-center text-svc-funeral bg-svc-funeral/10">{icon}</div>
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
