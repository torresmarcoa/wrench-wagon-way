import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ServicesPicker } from "@/components/provider/ServicesPicker";
import { SERVICES, type ServiceType } from "@/lib/services";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, FileText, Loader2, ShieldCheck, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

type StepKey = 1 | 2 | 3;

export default function ProviderRegistration() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<StepKey>(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [providerId, setProviderId] = useState<string | null>(null);

  // Step 1
  const [businessName, setBusinessName] = useState("");
  const [services, setServices] = useState<Set<ServiceType>>(new Set(["librador"]));

  // Step 2
  const [baseFee, setBaseFee] = useState("350");
  const [perKm, setPerKm] = useState("0");
  const [radius, setRadius] = useState("10");

  // Step 3
  const [licenseUrl, setLicenseUrl] = useState<string | null>(null);
  const [ineUrl, setIneUrl] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<"license" | "ine" | null>(null);

  // Bootstrap: if provider already exists, prefill and jump to docs step.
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
        if (p.status === "approved") {
          nav("/proveedor", { replace: true });
          return;
        }
        // missing docs → jump to step 3
        if (!p.license_url || !p.ine_url) setStep(3);
      }
      setLoading(false);
    })();
  }, [user, nav]);

  function toggleService(t: ServiceType, next: boolean) {
    setServices((prev) => {
      const n = new Set(prev);
      if (next) n.add(t); else n.delete(t);
      return n;
    });
  }

  function validateStep1(): boolean {
    if (!businessName.trim()) { toast.error("Pon el nombre de tu negocio"); return false; }
    if (services.size === 0) { toast.error("Selecciona al menos un servicio"); return false; }
    return true;
  }
  function validateStep2(): boolean {
    if (!baseFee || isNaN(Number(baseFee))) { toast.error("Tarifa base inválida"); return false; }
    if (!radius || Number(radius) <= 0) { toast.error("Radio de cobertura inválido"); return false; }
    return true;
  }

  // Persist provider row + services after step 2 (so we have providerId for uploads in step 3)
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

    // Reset and reinsert services (simple sync)
    await supabase.from("provider_services").delete().eq("provider_id", pid);
    if (services.size > 0) {
      await supabase.from("provider_services").insert(
        Array.from(services).map((service_type) => ({ provider_id: pid, service_type, active: true }))
      );
    }
    return pid;
  }

  async function handleNext() {
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
    } else if (step === 2) {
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
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Formato no permitido. Usa JPG, PNG, WEBP o PDF.";
    }
    if (file.size > MAX_SIZE) {
      return `El archivo pesa ${(file.size / 1024 / 1024).toFixed(1)} MB. Máximo 10 MB.`;
    }
    if (file.size < 1024) {
      return "El archivo parece estar vacío o dañado.";
    }
    return null;
  }

  function describeUploadError(e: any): string {
    const msg = (e?.message ?? "").toLowerCase();
    if (!navigator.onLine) return "Sin conexión a internet. Revisa tu red.";
    if (msg.includes("payload") || msg.includes("too large")) return "El archivo es demasiado grande.";
    if (msg.includes("permission") || msg.includes("not authorized") || msg.includes("rls"))
      return "No tienes permisos para subir este archivo. Inicia sesión otra vez.";
    if (msg.includes("network") || msg.includes("fetch")) return "Error de red. Reintentando…";
    if (msg.includes("duplicate")) return "Ya existe un archivo con ese nombre.";
    return e?.message ?? "No se pudo subir el archivo.";
  }

  async function uploadDoc(kind: "license" | "ine", file: File) {
    if (!user) return;
    const validationError = validateFile(file);
    if (validationError) { toast.error(validationError); return; }

    setUploadingDoc(kind);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${user.id}/${kind}-${Date.now()}.${ext}`;
    const MAX_RETRIES = 3;
    let lastError: any = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const { error: upErr } = await supabase.storage
          .from("provider-docs")
          .upload(path, file, { upsert: true, contentType: file.type });
        if (upErr) throw upErr;

        let pid = providerId;
        if (!pid) pid = await persistProvider();
        if (!pid) throw new Error("No se encontró tu registro de proveedor.");
        const patch = kind === "license" ? { license_url: path } : { ine_url: path };
        const { error: updErr } = await supabase.from("providers").update(patch).eq("id", pid);
        if (updErr) throw updErr;

        if (kind === "license") setLicenseUrl(path); else setIneUrl(path);
        toast.success(attempt > 1 ? `Documento subido (intento ${attempt})` : "Documento subido");
        setUploadingDoc(null);
        return;
      } catch (e: any) {
        lastError = e;
        const isLast = attempt === MAX_RETRIES;
        const msg = describeUploadError(e);
        // Don't retry on permission/validation errors
        const fatal = /permission|not authorized|rls|payload|too large|duplicate/i.test(e?.message ?? "");
        if (fatal || isLast) {
          toast.error(`${msg}${!fatal && isLast ? " (sin reintentos restantes)" : ""}`);
          setUploadingDoc(null);
          return;
        }
        toast.message(`${msg} Reintento ${attempt + 1}/${MAX_RETRIES}…`);
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
    if (lastError) toast.error(describeUploadError(lastError));
    setUploadingDoc(null);
  }

  async function finalizeRegistration() {
    if (!licenseUrl || !ineUrl) {
      toast.error("Sube ambos documentos para enviar tu registro");
      return;
    }
    toast.success("Registro enviado. El equipo LIBRA revisará tu cuenta.");
    nav("/proveedor", { replace: true });
  }

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  const progress = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader />
      <main className="container max-w-md py-6 space-y-4">
        <div className="text-center space-y-1">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 grid place-items-center">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold">Únete como proveedor</h1>
          <p className="text-sm text-muted-foreground">Paso {step} de 3</p>
        </div>

        <Progress value={progress} className="h-1.5" />

        {step === 1 && (
          <Card className="p-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="biz">Nombre del negocio</Label>
              <Input id="biz" value={businessName} onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ej. Grúas Hernández" />
            </div>
            <div>
              <Label className="mb-2 block">Servicios que ofreces</Label>
              <ServicesPicker active={services} onToggle={toggleService} busy={busy} />
            </div>
          </Card>
        )}

        {step === 2 && (
          <Card className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="base">Banderazo ($)</Label>
                <Input id="base" type="number" inputMode="decimal" value={baseFee}
                  onChange={(e) => setBaseFee(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="km">Por km ($)</Label>
                <Input id="km" type="number" inputMode="decimal" value={perKm}
                  onChange={(e) => setPerKm(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rad">Radio de cobertura (km)</Label>
              <Input id="rad" type="number" inputMode="decimal" value={radius}
                onChange={(e) => setRadius(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">
                Solo recibirás solicitudes dentro de este radio desde tu ubicación actual.
              </p>
            </div>
          </Card>
        )}

        {step === 3 && (
          <Card className="p-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Sube tus documentos para verificar tu identidad. El admin los revisará antes de aprobarte.
            </p>
            <DocUploader
              label="Licencia de conducir"
              uploaded={!!licenseUrl}
              uploading={uploadingDoc === "license"}
              onFile={(f) => uploadDoc("license", f)}
              validate={validateFile}
            />
            <DocUploader
              label="INE / identificación oficial"
              uploaded={!!ineUrl}
              uploading={uploadingDoc === "ine"}
              onFile={(f) => uploadDoc("ine", f)}
              validate={validateFile}
            />
          </Card>
        )}

        <div className="flex gap-2">
          {step > 1 && (
            <Button variant="outline" className="flex-1" onClick={() => setStep((s) => (s - 1) as StepKey)} disabled={busy}>
              <ArrowLeft className="h-4 w-4" /> Atrás
            </Button>
          )}
          {step < 3 ? (
            <Button className="flex-1" onClick={handleNext} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Continuar <ArrowRight className="h-4 w-4 ml-1" /></>}
            </Button>
          ) : (
            <Button className="flex-1" onClick={finalizeRegistration} disabled={!licenseUrl || !ineUrl || busy}>
              Enviar registro
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}

function DocUploader({
  label, uploaded, uploading, onFile, validate,
}: {
  label: string;
  uploaded: boolean;
  uploading: boolean;
  onFile: (f: File) => void;
  validate: (f: File) => string | null;
}) {
  const id = `doc-${label.replace(/\s+/g, "-")}`;
  const [pending, setPending] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) { setPreviewUrl(null); return; }
    if (!pending.type.startsWith("image/")) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(pending);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pending]);

  function handleSelect(f: File) {
    const err = validate(f);
    if (err) { setError(err); setPending(null); return; }
    setError(null);
    setPending(f);
  }

  function confirmUpload() {
    if (!pending) return;
    onFile(pending);
    setPending(null);
  }

  // Preview state
  if (pending) {
    const isImage = pending.type.startsWith("image/");
    return (
      <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-3 space-y-2">
        <div className="flex items-center gap-3">
          {isImage && previewUrl ? (
            <img src={previewUrl} alt="vista previa" className="h-16 w-16 rounded-lg object-cover border border-border" />
          ) : (
            <span className="h-16 w-16 rounded-lg bg-muted grid place-items-center text-muted-foreground">
              <FileText className="h-6 w-6" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="text-sm font-medium truncate">{pending.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {(pending.size / 1024).toFixed(0)} KB · {pending.type || "archivo"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" className="flex-1" onClick={confirmUpload} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar y subir"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPending(null)} disabled={uploading}>
            Cambiar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className={cn(
        "flex items-center gap-3 p-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors",
        uploaded ? "border-success/40 bg-success/5" : "border-border hover:bg-muted/40",
        error && "border-destructive/50 bg-destructive/5"
      )}>
        <span className={cn(
          "h-10 w-10 rounded-xl grid place-items-center shrink-0",
          uploaded ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
        )}>
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> :
           uploaded ? <Check className="h-5 w-5" strokeWidth={3} /> :
           <FileText className="h-5 w-5" />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-[11px] text-muted-foreground">
            {uploading ? "Subiendo… no cierres la app" :
             uploaded ? "Cargado · toca para reemplazar" :
             "JPG, PNG, WEBP o PDF · máx 10 MB"}
          </p>
        </div>
        <Upload className="h-4 w-4 text-muted-foreground" />
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleSelect(f);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p className="text-[11px] text-destructive px-1">{error}</p>}
    </div>
  );
}
