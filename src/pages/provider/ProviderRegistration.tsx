import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { Input } from "@/components/ui/input";
import { ServicesPicker } from "@/components/provider/ServicesPicker";
import { SERVICES, type ServiceType } from "@/lib/services";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Check, FileText, Loader2, ShieldCheck, Upload,
  Radio, DollarSign, IdCard,
} from "lucide-react";
import { cn } from "@/lib/utils";

type StepKey = 1 | 2 | 3;

const STEPS: { n: StepKey; label: string; icon: any }[] = [
  { n: 1, label: "Operación", icon: Radio },
  { n: 2, label: "Tarifa",    icon: DollarSign },
  { n: 3, label: "Identidad", icon: IdCard },
];

export default function ProviderRegistration() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<StepKey>(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [providerId, setProviderId] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [services, setServices] = useState<Set<ServiceType>>(new Set(["librador"]));
  const [baseFee, setBaseFee] = useState("350");
  const [perKm, setPerKm] = useState("0");
  const [radius, setRadius] = useState("10");
  const [licenseUrl, setLicenseUrl] = useState<string | null>(null);
  const [ineUrl, setIneUrl] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<"license" | "ine" | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase
        .from("providers").select("*").eq("user_id", user.id).maybeSingle();
      if (p) {
        setProviderId(p.id);
        setBusinessName(p.business_name ?? "");
        setBaseFee(String(p.base_fee ?? 350));
        setPerKm(String(p.per_km_fee ?? 0));
        setRadius(String(p.coverage_radius_km ?? 10));
        setLicenseUrl(p.license_url ?? null);
        setIneUrl(p.ine_url ?? null);
        const { data: svc } = await supabase
          .from("provider_services").select("service_type, active").eq("provider_id", p.id);
        const set = new Set((svc ?? []).filter((s) => s.active).map((s) => s.service_type as ServiceType));
        if (set.size > 0) setServices(set);
        if (p.status === "approved") { nav("/proveedor", { replace: true }); return; }
        if (!p.license_url || !p.ine_url) setStep(3);
      }
      setLoading(false);
    })();
  }, [user, nav]);

  function toggleService(t: ServiceType, next: boolean) {
    setServices((prev) => { const n = new Set(prev); next ? n.add(t) : n.delete(t); return n; });
  }
  function validateStep1() {
    if (!businessName.trim()) { toast.error("Pon el nombre de tu unidad"); return false; }
    if (services.size === 0) { toast.error("Selecciona al menos un servicio"); return false; }
    return true;
  }
  function validateStep2() {
    if (!baseFee || isNaN(Number(baseFee))) { toast.error("Tarifa base inválida"); return false; }
    if (!radius || Number(radius) <= 0) { toast.error("Radio inválido"); return false; }
    return true;
  }

  async function persistProvider(): Promise<string | null> {
    if (!user) return null;
    const primary = Array.from(services)[0];
    const def = SERVICES.find((s) => s.type === primary);
    const payload = {
      user_id: user.id,
      business_name: businessName.trim(),
      type: primary as any,
      base_fee: parseFloat(baseFee || String(def?.baseFee ?? 0)),
      per_km_fee: parseFloat(perKm || String(def?.perKm ?? 0)),
      coverage_radius_km: parseFloat(radius || "10"),
      status: "pending" as const,
    };
    if (providerId) {
      const { error } = await supabase.from("providers").update(payload).eq("id", providerId);
      if (error) { toast.error(error.message); return null; }
    } else {
      const { data, error } = await supabase.from("providers").insert(payload).select("id").single();
      if (error) { toast.error(error.message); return null; }
      setProviderId(data.id);
    }
    const pid = providerId ?? (await supabase.from("providers").select("id").eq("user_id", user.id).single()).data?.id;
    if (!pid) return null;
    await supabase.from("provider_services").delete().eq("provider_id", pid);
    if (services.size > 0) {
      await supabase.from("provider_services").insert(
        Array.from(services).map((service_type) => ({ provider_id: pid, service_type, active: true }))
      );
    }
    return pid;
  }

  async function handleNext() {
    if (step === 1) { if (!validateStep1()) return; setStep(2); }
    else if (step === 2) {
      if (!validateStep2()) return;
      setBusy(true);
      const pid = await persistProvider();
      setBusy(false);
      if (pid) setStep(3);
    }
  }

  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  const MAX_SIZE = 10 * 1024 * 1024;
  function validateFile(file: File): string | null {
    if (!ALLOWED_TYPES.includes(file.type)) return "Formato no permitido. Usa JPG, PNG, WEBP o PDF.";
    if (file.size > MAX_SIZE) return `Máximo 10 MB.`;
    if (file.size < 1024) return "Archivo vacío o dañado.";
    return null;
  }

  async function uploadDoc(kind: "license" | "ine", file: File) {
    if (!user) return;
    const err = validateFile(file);
    if (err) { toast.error(err); return; }
    setUploadingDoc(kind);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${user.id}/${kind}-${Date.now()}.${ext}`;
    try {
      const { error: upErr } = await supabase.storage.from("provider-docs")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      let pid = providerId;
      if (!pid) pid = await persistProvider();
      if (!pid) throw new Error("Sin registro de proveedor.");
      const patch = kind === "license" ? { license_url: path } : { ine_url: path };
      const { error: updErr } = await supabase.from("providers").update(patch).eq("id", pid);
      if (updErr) throw updErr;
      if (kind === "license") setLicenseUrl(path); else setIneUrl(path);
      toast.success("Documento cargado");
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo subir");
    } finally {
      setUploadingDoc(null);
    }
  }

  async function finalize() {
    if (!licenseUrl || !ineUrl) { toast.error("Sube ambos documentos"); return; }
    toast.success("Registro enviado. El equipo LIBRA revisará tu unidad.");
    nav("/proveedor", { replace: true });
  }

  if (loading) {
    return (
      <ProviderShell fullscreen>
        <div className="h-full grid place-items-center">
          <Loader2 className="animate-spin" style={{ color: "hsl(var(--op-blue))" }} />
        </div>
      </ProviderShell>
    );
  }

  return (
    <ProviderShell className="pb-32">
      {/* Sticky operational header — full-bleed, no centered card */}
      <header className="op-header">
        <div className="flex items-center gap-3">
          <div
            className="h-9 w-9 rounded-lg grid place-items-center shrink-0"
            style={{ background: "hsl(var(--op-blue-soft))", color: "hsl(var(--op-blue))" }}
          >
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-[0.18em] uppercase" style={{ color: "hsl(var(--op-muted))" }}>
              Onboarding · Operador
            </p>
            <h1 className="text-[15px] font-bold leading-tight">Activar unidad</h1>
          </div>
          <span className="op-chip op-chip--amber">PENDIENTE</span>
        </div>

        {/* Segmented step indicator */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {STEPS.map((s) => {
            const done = step > s.n;
            const active = step === s.n;
            const Icon = s.icon;
            return (
              <button
                key={s.n}
                onClick={() => (done ? setStep(s.n) : undefined)}
                className={cn(
                  "rounded-md px-2 py-2 text-left transition-all border",
                  active && "ring-1",
                )}
                style={{
                  background: active
                    ? "hsl(var(--op-blue-soft))"
                    : done
                    ? "hsl(var(--op-panel-2))"
                    : "transparent",
                  borderColor: active
                    ? "hsl(var(--op-blue) / 0.55)"
                    : "hsl(var(--op-line))",
                  color: active
                    ? "hsl(var(--op-blue))"
                    : done
                    ? "hsl(var(--op-fg))"
                    : "hsl(var(--op-muted))",
                }}
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
                  <span className="text-[9.5px] font-bold tracking-[0.12em] uppercase">
                    {String(s.n).padStart(2, "0")}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-semibold leading-tight">{s.label}</p>
              </button>
            );
          })}
        </div>
      </header>

      <main className="px-3 pt-3 space-y-3">
        {step === 1 && (
          <section className="op-panel p-4 space-y-4">
            <SectionHead n="01" title="Identidad operativa" hint="Nombre con el que verás tus solicitudes en pantalla." />
            <Field label="Nombre de la unidad">
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ej. Grúas Hernández"
                className="op-input"
              />
            </Field>
            <Field label="Servicios habilitados">
              <ServicesPicker active={services} onToggle={toggleService} busy={busy} />
            </Field>
          </section>
        )}

        {step === 2 && (
          <section className="op-panel p-4 space-y-4">
            <SectionHead n="02" title="Configuración tarifaria" hint="Estos valores se usarán para calcular cada despacho." />
            <div className="grid grid-cols-2 gap-2">
              <Field label="Banderazo (MXN)">
                <Input type="number" inputMode="decimal" value={baseFee}
                  onChange={(e) => setBaseFee(e.target.value)} className="op-input" />
              </Field>
              <Field label="Por km (MXN)">
                <Input type="number" inputMode="decimal" value={perKm}
                  onChange={(e) => setPerKm(e.target.value)} className="op-input" />
              </Field>
            </div>
            <Field label="Radio de cobertura (km)" hint="Solo recibirás despachos dentro de este radio.">
              <Input type="number" inputMode="decimal" value={radius}
                onChange={(e) => setRadius(e.target.value)} className="op-input" />
            </Field>
          </section>
        )}

        {step === 3 && (
          <section className="op-panel p-4 space-y-3">
            <SectionHead n="03" title="Verificación de identidad" hint="Documentos requeridos por la unidad de control." />
            <DocSlot
              label="Licencia de conducir"
              code="LIC-01"
              uploaded={!!licenseUrl}
              uploading={uploadingDoc === "license"}
              onFile={(f) => uploadDoc("license", f)}
              validate={validateFile}
            />
            <DocSlot
              label="INE / Identificación oficial"
              code="ID-02"
              uploaded={!!ineUrl}
              uploading={uploadingDoc === "ine"}
              onFile={(f) => uploadDoc("ine", f)}
              validate={validateFile}
            />
          </section>
        )}
      </main>

      {/* Sticky operational footer with primary action */}
      <div
        className="fixed bottom-0 inset-x-0 z-40 px-3 pt-3 pb-3 op-float"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.75rem)", borderTopWidth: 1 }}
      >
        <div className="flex gap-2">
          {step > 1 && (
            <button
              className="op-action op-action--ghost"
              style={{ flex: "0 0 38%" }}
              onClick={() => setStep((s) => (s - 1) as StepKey)}
              disabled={busy}
            >
              <ArrowLeft className="h-4 w-4" /> Atrás
            </button>
          )}
          {step < 3 ? (
            <button className="op-action op-action--primary flex-1" onClick={handleNext} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : (<>Continuar <ArrowRight className="h-4 w-4" /></>)}
            </button>
          ) : (
            <button className="op-action op-action--success flex-1"
              onClick={finalize} disabled={!licenseUrl || !ineUrl || busy}>
              <Check className="h-4 w-4" /> Enviar a control
            </button>
          )}
        </div>
      </div>
    </ProviderShell>
  );
}

/* ───────── helpers ───────── */

function SectionHead({ n, title, hint }: { n: string; title: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 pb-1">
      <div>
        <p className="text-[10px] font-bold tracking-[0.16em] uppercase" style={{ color: "hsl(var(--op-muted))" }}>
          BLOQUE {n}
        </p>
        <h2 className="text-[15px] font-bold mt-0.5">{title}</h2>
        {hint && <p className="text-[11px] mt-1" style={{ color: "hsl(var(--op-muted))" }}>{hint}</p>}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[10.5px] font-bold tracking-[0.1em] uppercase"
        style={{ color: "hsl(var(--op-muted))" }}>{label}</label>
      {children}
      {hint && <p className="text-[10.5px]" style={{ color: "hsl(var(--op-muted))" }}>{hint}</p>}
    </div>
  );
}

function DocSlot({
  label, code, uploaded, uploading, onFile, validate,
}: {
  label: string; code: string; uploaded: boolean; uploading: boolean;
  onFile: (f: File) => void; validate: (f: File) => string | null;
}) {
  const id = `doc-${code}`;
  const [pending, setPending] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pending || !pending.type.startsWith("image/")) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(pending);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pending]);

  function handleSelect(f: File) {
    const err = validate(f);
    if (err) { setError(err); setPending(null); return; }
    setError(null); setPending(f);
  }

  if (pending) {
    const isImage = pending.type.startsWith("image/");
    return (
      <div className="op-panel-2 p-3 space-y-2" style={{ borderColor: "hsl(var(--op-blue) / 0.5)" }}>
        <div className="flex items-center gap-3">
          {isImage && previewUrl ? (
            <img src={previewUrl} alt="" className="h-14 w-14 rounded-md object-cover"
              style={{ border: "1px solid hsl(var(--op-line))" }} />
          ) : (
            <span className="h-14 w-14 rounded-md grid place-items-center"
              style={{ background: "hsl(var(--op-panel))", color: "hsl(var(--op-muted))" }}>
              <FileText className="h-6 w-6" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: "hsl(var(--op-blue))" }}>
              {code} · preview
            </p>
            <p className="text-sm font-semibold truncate">{pending.name}</p>
            <p className="text-[10.5px]" style={{ color: "hsl(var(--op-muted))" }}>
              {(pending.size / 1024).toFixed(0)} KB
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="op-action op-action--primary flex-1" style={{ minHeight: 44 }}
            onClick={() => { onFile(pending); setPending(null); }} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subir"}
          </button>
          <button className="op-action op-action--ghost" style={{ minHeight: 44, flex: "0 0 38%" }}
            onClick={() => setPending(null)} disabled={uploading}>
            Cambiar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="block cursor-pointer">
        <div
          className="flex items-center gap-3 p-3 rounded-lg transition-colors"
          style={{
            background: uploaded ? "hsl(var(--op-green-soft))" : "hsl(var(--op-panel-2))",
            border: `1px dashed ${uploaded
              ? "hsl(var(--op-green) / 0.5)"
              : error ? "hsl(var(--op-red) / 0.55)" : "hsl(var(--op-line))"}`,
          }}
        >
          <span className="h-10 w-10 rounded-md grid place-items-center shrink-0"
            style={{
              background: uploaded ? "hsl(var(--op-green) / 0.18)" : "hsl(var(--op-panel))",
              color: uploaded ? "hsl(var(--op-green))" : "hsl(var(--op-muted))",
            }}>
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" />
              : uploaded ? <Check className="h-5 w-5" strokeWidth={3} />
              : <FileText className="h-5 w-5" />}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ color: uploaded ? "hsl(var(--op-green))" : "hsl(var(--op-muted))" }}>
              {code} {uploaded ? "· verificado" : "· requerido"}
            </p>
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-[10.5px]" style={{ color: "hsl(var(--op-muted))" }}>
              {uploading ? "Subiendo…" : uploaded ? "Toca para reemplazar" : "JPG · PNG · WEBP · PDF · máx 10MB"}
            </p>
          </div>
          <Upload className="h-4 w-4" style={{ color: "hsl(var(--op-muted))" }} />
        </div>
        <input id={id} type="file" className="hidden"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          disabled={uploading}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleSelect(f); e.target.value = ""; }}
        />
      </label>
      {error && <p className="text-[11px] mt-1 px-1" style={{ color: "hsl(var(--op-red))" }}>{error}</p>}
    </div>
  );
}
