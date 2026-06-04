import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import {
  Car,
  Bike,
  Truck,
  Bus,
  CarTaxiFront,
  MoreHorizontal,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Upload,
  CreditCard,
  Banknote,
  Building2,
  FileText,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageMeta } from "@/components/PageMeta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type VehicleType =
  | "particular"
  | "moto_taxi"
  | "taxi"
  | "combi"
  | "microbus"
  | "camioneta"
  | "tractocamion"
  | "plataforma"
  | "otro";

type PlanType = "semestral" | "anual";
type PaymentMethod = "card" | "transfer" | "cash";

const VEHICLES: { key: VehicleType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "particular", label: "Vehículo particular", icon: Car },
  { key: "moto_taxi", label: "Moto taxi", icon: Bike },
  { key: "taxi", label: "Taxi", icon: CarTaxiFront },
  { key: "combi", label: "Combi", icon: Bus },
  { key: "microbus", label: "Microbús", icon: Bus },
  { key: "camioneta", label: "Camioneta", icon: Truck },
  { key: "tractocamion", label: "Tractocamión", icon: Truck },
  { key: "plataforma", label: "Plataforma", icon: Truck },
  { key: "otro", label: "Otro", icon: MoreHorizontal },
];

const PLANS = {
  semestral: {
    label: "Plan Semestral",
    months: 6,
    price: 899,
    benefits: [
      "Asistencia vial 24/7",
      "Grúa",
      "Ambulancia",
      "Ajustador",
      "Asesoría legal",
      "Cobertura nacional",
    ],
  },
  anual: {
    label: "Plan Anual",
    months: 12,
    price: 1599,
    benefits: [
      "Asistencia vial 24/7",
      "Grúa",
      "Ambulancia",
      "Ajustador",
      "Asesoría legal",
      "Cobertura nacional",
      "Eventos ilimitados",
    ],
  },
} as const;

const personalSchema = z.object({
  holder_name: z.string().trim().min(2, "Nombre requerido").max(120),
  holder_phone: z.string().trim().min(7, "Teléfono inválido").max(20),
  holder_email: z.string().trim().email("Correo inválido").max(255),
  holder_address: z.string().trim().max(255).optional().or(z.literal("")),
});

function StepHeader({ n, title, subtitle }: { n: number; title: string; subtitle?: string }) {
  return (
    <div className="flex items-start gap-3 mb-5">
      <div className="h-10 w-10 rounded-full bg-accent-electric text-accent-electric-foreground grid place-items-center font-bold shrink-0">
        {n}
      </div>
      <div>
        <h1 className="text-[22px] font-bold text-accent-electric leading-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

export default function CotizarPlan() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [vehicleType, setVehicleType] = useState<VehicleType>("particular");
  const [planType, setPlanType] = useState<PlanType | null>(null);

  const [holderName, setHolderName] = useState("");
  const [holderPhone, setHolderPhone] = useState("");
  const [holderEmail, setHolderEmail] = useState(user?.email ?? "");
  const [holderAddress, setHolderAddress] = useState("");
  const [ineFront, setIneFront] = useState<File | null>(null);
  const [ineBack, setIneBack] = useState<File | null>(null);
  const [circulationCard, setCirculationCard] = useState<File | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const planMeta = planType ? PLANS[planType] : null;

  const goNext = useCallback(() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s)), []);
  const goBack = useCallback(() => {
    if (step === 1) nav(-1);
    else setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
  }, [step, nav]);

  const uploadDoc = useCallback(
    async (file: File, kind: string): Promise<string | null> => {
      if (!user) return null;
      const ext = file.name.split(".").pop() || "bin";
      const path = `${user.id}/${Date.now()}-${kind}.${ext}`;
      const { error } = await supabase.storage.from("policy-docs").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (error) throw error;
      return path;
    },
    [user]
  );

  const submitContract = useCallback(async () => {
    if (!user || !planType) return;
    if (!acceptedTerms) {
      toast.error("Debes aceptar los términos y condiciones");
      return;
    }
    setSubmitting(true);
    try {
      const [inePath, ineBackPath, circPath] = await Promise.all([
        ineFront ? uploadDoc(ineFront, "ine-front") : Promise.resolve(null),
        ineBack ? uploadDoc(ineBack, "ine-back") : Promise.resolve(null),
        circulationCard ? uploadDoc(circulationCard, "circulation") : Promise.resolve(null),
      ]);

      const meta = PLANS[planType];
      const startsAt = new Date();
      const endsAt = new Date();
      endsAt.setMonth(endsAt.getMonth() + meta.months);

      const policyNumber = `LIB-${startsAt.getFullYear()}-${String(
        Math.floor(Math.random() * 900000) + 100000
      )}`;

      const { data, error } = await supabase
        .from("policies")
        .insert({
          user_id: user.id,
          policy_number: policyNumber,
          plan_type: planType,
          vehicle_type: vehicleType,
          holder_name: holderName.trim(),
          holder_email: holderEmail.trim(),
          holder_phone: holderPhone.trim(),
          holder_address: holderAddress.trim() || null,
          ine_front_path: inePath,
          ine_back_path: ineBackPath,
          circulation_card_path: circPath,
          amount_cents: meta.price * 100,
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      toast.success("¡Póliza generada!");
      nav(`/mi-poliza/${data.id}`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "No se pudo contratar el plan";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }, [
    user,
    planType,
    acceptedTerms,
    ineFront,
    ineBack,
    circulationCard,
    vehicleType,
    holderName,
    holderEmail,
    holderPhone,
    holderAddress,
    uploadDoc,
    nav,
  ]);

  const canContinueStep1 = vehicleType && planType;
  const canContinueStep2 = useMemo(() => {
    const r = personalSchema.safeParse({
      holder_name: holderName,
      holder_phone: holderPhone,
      holder_email: holderEmail,
      holder_address: holderAddress,
    });
    return r.success && !!ineFront && !!ineBack && !!circulationCard;
  }, [holderName, holderPhone, holderEmail, holderAddress, ineFront, ineBack, circulationCard]);

  return (
    <div className="min-h-[100dvh] bg-background pb-28">
      <PageMeta title="Cotizar plan LIBRA" description="Contrata tu plan de asistencia vial LIBRA en minutos." />

      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur border-b border-border">
        <div className="max-w-xl mx-auto flex items-center gap-3 px-4 py-3">
          <button onClick={goBack} className="h-9 w-9 rounded-full grid place-items-center bg-secondary">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="flex-1">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
              Contratación · Paso {step} de 4
            </p>
            <div className="mt-1 h-1.5 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-accent-electric transition-all"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5">
        {step === 1 && (
          <section>
            <StepHeader n={1} title="Cotiza tu plan" subtitle="Elige el plan que mejor se adapte a ti." />

            <div className="bg-card border border-border rounded-2xl p-4 shadow-card mb-5">
              <div className="flex items-start gap-3 mb-3">
                <div className="h-11 w-11 rounded-xl bg-accent-electric text-white grid place-items-center shrink-0">
                  <Car className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-[16px]">Selecciona tu plan</h2>
                  <p className="text-[12px] text-muted-foreground">
                    Elige el tipo de vehículo y el plan que mejor se adapte a tus necesidades.
                  </p>
                </div>
              </div>

              <p className="text-[13px] font-semibold mb-3">1. Selecciona tu tipo de vehículo</p>
              <div className="grid grid-cols-3 gap-2 mb-4">
                {VEHICLES.map((v) => {
                  const active = vehicleType === v.key;
                  return (
                    <button
                      key={v.key}
                      onClick={() => setVehicleType(v.key)}
                      className={cn(
                        "relative rounded-xl border bg-card px-2 py-3 flex flex-col items-center gap-1.5 transition-all",
                        active
                          ? "border-accent-electric ring-2 ring-accent-electric/30 bg-accent-electric-soft"
                          : "border-border hover:border-accent-electric/40"
                      )}
                    >
                      {active && (
                        <CheckCircle2 className="absolute top-1.5 right-1.5 h-4 w-4 text-accent-electric" />
                      )}
                      <v.icon className="h-7 w-7 text-accent-electric" />
                      <span className="text-[11px] text-center text-foreground/85 leading-tight">
                        {v.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-accent-electric-soft border border-accent-electric/20 p-2.5 flex items-start gap-2 mb-4">
                <div className="h-5 w-5 rounded-full bg-accent-electric text-white grid place-items-center text-[11px] font-bold shrink-0 mt-px">
                  i
                </div>
                <p className="text-[11.5px] text-foreground/80">
                  La cobertura y los beneficios pueden variar según el tipo de vehículo seleccionado.
                </p>
              </div>

              <p className="text-[13px] font-semibold mb-3">2. Selecciona tu plan</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["semestral", "anual"] as PlanType[]).map((k) => {
                  const p = PLANS[k];
                  const active = planType === k;
                  return (
                    <button
                      key={k}
                      onClick={() => setPlanType(k)}
                      className={cn(
                        "text-left rounded-2xl border p-3 transition-all",
                        active
                          ? "border-accent-electric bg-accent-electric-soft ring-2 ring-accent-electric/30"
                          : "border-border hover:border-accent-electric/40"
                      )}
                    >
                      <div
                        className={cn(
                          "inline-block text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md mb-1.5",
                          k === "anual"
                            ? "bg-primary text-primary-foreground"
                            : "bg-accent-electric text-accent-electric-foreground"
                        )}
                      >
                        {p.label}
                      </div>
                      <p className="text-[11px] text-muted-foreground mb-2">{p.months} meses</p>
                      <ul className="space-y-1 mb-2">
                        {p.benefits.map((b) => (
                          <li key={b} className="flex items-center gap-1.5 text-[11.5px]">
                            <CheckCircle2 className="h-3 w-3 text-accent-electric shrink-0" />
                            <span className="text-foreground/85">{b}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-[18px] font-bold">
                        ${p.price.toLocaleString()} <span className="text-[10px] font-medium text-muted-foreground">MXN</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-accent-electric-soft border border-accent-electric/20 px-3 py-2.5 flex items-center gap-2 mb-5">
              <ShieldCheck className="h-4 w-4 text-accent-electric shrink-0" />
              <p className="text-[12px] text-foreground/80">
                Tu tranquilidad es nuestra prioridad. Estamos contigo en cada kilómetro.
              </p>
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <StepHeader n={2} title="Ingresa tus datos" subtitle="Completa la información para continuar con tu contratación." />

            <div className="bg-card border border-border rounded-2xl p-4 shadow-card space-y-4 mb-5">
              <div>
                <h3 className="font-semibold text-[14px] mb-3">Datos personales</h3>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="name">Nombre completo</Label>
                    <Input id="name" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="Juan Pérez García" maxLength={120} />
                  </div>
                  <div>
                    <Label htmlFor="phone">Número telefónico</Label>
                    <Input id="phone" value={holderPhone} onChange={(e) => setHolderPhone(e.target.value)} placeholder="+52 55 1234 5678" maxLength={20} />
                  </div>
                  <div>
                    <Label htmlFor="email">Correo electrónico</Label>
                    <Input id="email" type="email" value={holderEmail} onChange={(e) => setHolderEmail(e.target.value)} placeholder="tu@correo.com" maxLength={255} />
                  </div>
                  <div>
                    <Label htmlFor="addr">Dirección (opcional)</Label>
                    <Input id="addr" value={holderAddress} onChange={(e) => setHolderAddress(e.target.value)} placeholder="Calle, número, colonia" maxLength={255} />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-[14px] mb-1">Documentos obligatorios</h3>
                <p className="text-[12px] text-muted-foreground mb-3">Carga imágenes legibles y vigentes.</p>
                <div className="space-y-2.5">
                  <DocUpload label="INE frente" file={ineFront} onChange={setIneFront} />
                  <DocUpload label="INE reverso" file={ineBack} onChange={setIneBack} />
                  <DocUpload label="Tarjeta de circulación" file={circulationCard} onChange={setCirculationCard} />
                </div>
              </div>

              <div className="rounded-xl bg-accent-electric-soft border border-accent-electric/20 p-2.5 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-accent-electric shrink-0 mt-0.5" />
                <p className="text-[11.5px] text-foreground/80">
                  Tu información está protegida. Solo se utilizará para generar tu póliza y brindarte un mejor servicio.
                </p>
              </div>
            </div>
          </section>
        )}

        {step === 3 && (
          <section>
            <StepHeader n={3} title="Método de pago" subtitle="Selecciona tu método de pago preferido." />

            <div className="bg-card border border-border rounded-2xl p-3 shadow-card space-y-2 mb-5">
              <PayOption
                active={paymentMethod === "card"}
                onClick={() => setPaymentMethod("card")}
                icon={CreditCard}
                title="Tarjeta de crédito / débito"
                subtitle="Visa, Mastercard, Amex"
              />
              <PayOption
                active={paymentMethod === "transfer"}
                onClick={() => setPaymentMethod("transfer")}
                icon={Building2}
                title="Transferencia bancaria"
                subtitle="SPEI · Pago digital"
              />
              <PayOption
                active={paymentMethod === "cash"}
                onClick={() => setPaymentMethod("cash")}
                icon={Banknote}
                title="Pago en efectivo"
                subtitle="En puntos autorizados"
              />
            </div>

            <div className="rounded-xl bg-accent-electric-soft border border-accent-electric/20 px-3 py-2.5 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent-electric shrink-0" />
              <p className="text-[12px] text-foreground/80">Pago 100% seguro. Tus datos están protegidos.</p>
            </div>
          </section>
        )}

        {step === 4 && planMeta && (
          <section>
            <StepHeader n={4} title="Confirmación" subtitle="Revisa tu información antes de finalizar." />

            <div className="bg-card border border-border rounded-2xl shadow-card overflow-hidden mb-5">
              <SummaryRow label="Plan seleccionado" value={planMeta.label} highlight />
              <SummaryRow label="Vigencia" value={`${planMeta.months} meses`} />
              <SummaryRow label="Tipo de vehículo" value={VEHICLES.find((v) => v.key === vehicleType)?.label ?? "—"} />
              <SummaryRow label="Inicio de vigencia" value={new Date().toLocaleDateString("es-MX")} />
              <SummaryRow
                label="Método de pago"
                value={
                  paymentMethod === "card"
                    ? "Tarjeta"
                    : paymentMethod === "transfer"
                    ? "Transferencia (SPEI)"
                    : "Efectivo"
                }
              />
              <div className="flex justify-between items-center px-4 py-3 bg-accent-electric-soft">
                <span className="text-[13px] font-semibold">Total</span>
                <span className="text-[20px] font-bold text-accent-electric">
                  ${planMeta.price.toLocaleString()} <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 mb-5 cursor-pointer">
              <Checkbox checked={acceptedTerms} onCheckedChange={(c) => setAcceptedTerms(c === true)} className="mt-0.5" />
              <span className="text-[12.5px] text-foreground/85">
                He leído y acepto los <a href="/terminos" className="underline text-accent-electric">Términos y Condiciones</a> y el{" "}
                <a href="/privacidad" className="underline text-accent-electric">Aviso de Privacidad</a>.
              </span>
            </label>
          </section>
        )}
      </main>

      {/* Sticky CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur">
        <div className="max-w-xl mx-auto px-4 py-3 flex gap-2">
          {step > 1 && (
            <Button variant="outline" onClick={goBack} className="flex-1">
              Atrás
            </Button>
          )}
          {step < 4 && (
            <Button
              onClick={goNext}
              disabled={(step === 1 && !canContinueStep1) || (step === 2 && !canContinueStep2)}
              className="flex-[2] bg-accent-electric hover:bg-accent-electric/90 text-accent-electric-foreground"
            >
              Continuar
            </Button>
          )}
          {step === 4 && (
            <Button
              onClick={submitContract}
              disabled={!acceptedTerms || submitting}
              className="flex-[2] bg-accent-electric hover:bg-accent-electric/90 text-accent-electric-foreground"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar contratación"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function DocUpload({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (f: File | null) => void;
}) {
  return (
    <label className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-secondary/40 px-3 py-2.5 cursor-pointer hover:border-accent-electric/50 transition-colors">
      <div className="h-9 w-9 rounded-lg bg-accent-electric-soft grid place-items-center shrink-0">
        {file ? (
          <CheckCircle2 className="h-4 w-4 text-accent-electric" />
        ) : (
          <FileText className="h-4 w-4 text-accent-electric" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium">{label}</p>
        <p className="text-[11px] text-muted-foreground truncate">
          {file ? file.name : "Toca para subir imagen"}
        </p>
      </div>
      <div className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent-electric">
        <Upload className="h-3.5 w-3.5" />
        Subir
      </div>
      <input
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

function PayOption({
  active,
  onClick,
  icon: Icon,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all",
        active
          ? "border-accent-electric bg-accent-electric-soft ring-2 ring-accent-electric/30"
          : "border-border hover:border-accent-electric/40"
      )}
    >
      <div className="h-10 w-10 rounded-xl bg-accent-electric text-white grid place-items-center shrink-0">
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1">
        <p className="text-[14px] font-semibold">{title}</p>
        <p className="text-[11.5px] text-muted-foreground">{subtitle}</p>
      </div>
      {active && <CheckCircle2 className="h-5 w-5 text-accent-electric" />}
    </button>
  );
}

function SummaryRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between items-center px-4 py-2.5 border-b border-border last:border-b-0">
      <span className="text-[12.5px] text-muted-foreground">{label}</span>
      <span className={cn("text-[13.5px]", highlight ? "font-bold text-foreground" : "font-medium text-foreground/90")}>
        {value}
      </span>
    </div>
  );
}
