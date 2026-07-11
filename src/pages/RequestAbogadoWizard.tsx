import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  ArrowLeft, MapPin, Crosshair, Camera, Video, Mic, Plus, X, Loader2,
  Building2, User as UserIcon, Phone, ChevronRight, ShieldCheck, Scale, Check, AlertTriangle,
} from "lucide-react";
import { reverseGeocode, MAPBOX_TOKEN } from "@/lib/mapbox";
import { MapSearch } from "@/components/MapSearch";
import {
  EMPTY_DRAFT, INCIDENT_OPTIONS, type AbogadoDraft, type IncidentType, type ClientKind,
  buildNotes, INCIDENT_LABEL,
} from "@/lib/abogado";
import { quote } from "@/lib/services";
import { PageMeta } from "@/components/PageMeta";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EvidencePreviewDialog } from "@/components/EvidencePreviewDialog";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ServicePaymentCheckout } from "@/components/ServicePaymentCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";

const TOTAL_STEPS = 6;

export default function RequestAbogadoWizard({ emergency = false }: { emergency?: boolean } = {}) {
  const { user } = useAuth();
  const nav = useNavigate();
  const DRAFT_KEY = emergency ? "emergencia-wizard-draft" : "abogado-wizard-draft";
  const [draft, setDraft] = useState<AbogadoDraft>(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) return { ...EMPTY_DRAFT, ...JSON.parse(raw) };
    } catch {}
    return EMPTY_DRAFT;
  });
  const [submitting, setSubmitting] = useState(false);
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);

  function cancelEmergency() {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch {}
    nav("/emergencia", { replace: true });
  }

  // persist draft
  useEffect(() => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch {}
  }, [draft]);

  // prefill desde profile
  useEffect(() => {
    if (!user || draft.fullName || draft.phone) return;
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data) setDraft((d) => ({ ...d, fullName: d.fullName || data.full_name || "", phone: d.phone || data.phone || "" }));
      });
  }, [user]);

  function update(p: Partial<AbogadoDraft>) { setDraft((d) => ({ ...d, ...p })); }
  function back() { if (draft.step === 1) nav(-1); else update({ step: draft.step - 1 }); }
  function next() { if (draft.step < TOTAL_STEPS) update({ step: draft.step + 1 }); }

  async function submit() {
    if (!user || !draft.coords || !draft.incident || !draft.acceptedTerms) return;
    setSubmitting(true);
    try {
      // 1) Sync client_type to profile so backend pricing uses the correct splits/discounts.
      const profileClientType = draft.clientKind === "moral" ? "persona_moral" : "persona_fisica";
      await supabase.from("profiles").update({ client_type: profileClientType }).eq("id", user.id);

      // 2) Create the service request.
      const { data, error } = await supabase.from("service_requests").insert({
        client_id: user.id,
        service_type: "librador",
        origin_lat: draft.coords.lat,
        origin_lng: draft.coords.lng,
        origin_address: draft.address || `${draft.coords.lat.toFixed(4)}, ${draft.coords.lng.toFixed(4)}`,
        estimated_distance_km: 0,
        quoted_price: quote("librador", 0),
        payment_method: "card",
        notes: emergency ? `[EMERGENCIA][priority=sos]\n${buildNotes(draft)}` : buildNotes(draft),
        status: "pending",
      }).select().single();
      if (error) throw error;

      // 3) Link evidence.
      const evidenceIds = draft.evidence.map((e) => e.id).filter((x): x is string => !!x);
      if (evidenceIds.length) {
        const { data: linked, error: linkErr } = await supabase
          .from("evidence")
          .update({ request_id: data.id })
          .in("id", evidenceIds)
          .select("id");
        if (linkErr) {
          console.error("[wizard] error vinculando evidencia", linkErr);
          toast.warning("La solicitud se envió, pero no pudimos vincular toda la evidencia.");
        } else if ((linked?.length ?? 0) !== evidenceIds.length) {
          toast.warning(`Solo se vincularon ${linked?.length ?? 0} de ${evidenceIds.length} evidencias.`);
        }
      }

      sessionStorage.removeItem(DRAFT_KEY);

      // 4) Open the embedded checkout for the first stage.
      setCheckoutRequestId(data.id);
    } catch (e: any) {
      toast.error(e.message ?? "No pudimos enviar la solicitud");
    } finally {
      setSubmitting(false);
    }
  }

  const canNext =
    (draft.step === 1 && !!draft.coords) ||
    (draft.step === 2 && !!draft.incident) ||
    (draft.step === 3 && draft.fullName.trim().length > 1 && draft.phone.trim().length >= 8) ||
    (draft.step === 4) ||
    (draft.step === 5);

  return (
    <>
      <PageMeta
        title={emergency ? "Emergencia · Libra" : "Solicitar Abogado · Libra"}
        description={emergency ? "Solicita asistencia de emergencia paso a paso." : "Pide un Abogado en sitio paso a paso."}
      />
      <div className="min-h-screen bg-background">
        {/* Header con progreso */}
        <header className={cn(
          "sticky top-0 z-30 backdrop-blur border-b pt-[env(safe-area-inset-top)]",
          emergency ? "bg-emergency/10 border-emergency/30" : "bg-background/95 border-border/60",
        )}>
          <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-3">
            <button onClick={back} aria-label="Atrás" className="-ml-2 h-10 w-10 grid place-items-center rounded-full hover:bg-muted/60">
              <ArrowLeft className="h-5 w-5" />
            </button>
            {emergency && (
              <span className="text-xs font-extrabold tracking-wide text-emergency uppercase flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> Emergencia
              </span>
            )}
            <div className="flex-1">
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn("h-full transition-all", emergency ? "bg-emergency" : "bg-primary")}
                  style={{ width: `${(draft.step / TOTAL_STEPS) * 100}%` }}
                />
              </div>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">Paso {draft.step} de {TOTAL_STEPS}</span>
            {emergency && (
              <ConfirmDialog
                title="¿Cancelar la emergencia?"
                description="Se descartará la información ingresada en este flujo. Podrás iniciar otra emergencia o usar el botón SOS."
                confirmLabel="Sí, cancelar"
                cancelLabel="Continuar"
                destructive
                onConfirm={cancelEmergency}
                trigger={
                  <button
                    aria-label="Cancelar emergencia"
                    className="ml-1 h-9 px-2 rounded-full text-xs font-semibold text-emergency hover:bg-emergency/10 flex items-center gap-1"
                  >
                    <X className="h-4 w-4" /> Cancelar
                  </button>
                }
              />
            )}
          </div>
        </header>

        <main className="max-w-md mx-auto px-4 py-5 pb-32 space-y-5">
          {draft.step === 1 && <StepLocation draft={draft} update={update} />}
          {draft.step === 2 && <StepIncident draft={draft} update={update} />}
          {draft.step === 3 && <StepClient draft={draft} update={update} />}
          {draft.step === 4 && <StepEvidence draft={draft} update={update} userId={user?.id ?? ""} />}
          {draft.step === 5 && <StepSummary draft={draft} />}
          {draft.step === 6 && <StepConfirm draft={draft} update={update} />}
        </main>

        {/* 911 FAB visible en modo emergencia */}
        {emergency && (
          <a
            href="tel:911"
            aria-label="Llamar al 911"
            className="fixed right-4 z-40 h-14 w-14 rounded-full bg-emergency text-emergency-foreground shadow-lg grid place-items-center hover:scale-105 active:scale-95 transition"
            style={{ bottom: "calc(env(safe-area-inset-bottom) + 6.5rem)" }}
          >
            <Phone className="h-6 w-6" strokeWidth={2.6} />
          </a>
        )}

        <div className="fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur border-t border-border/60 pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-md mx-auto px-4 py-3 space-y-2">
            {draft.step < TOTAL_STEPS ? (
              <Button
                size="lg"
                className={cn(
                  "w-full h-12 rounded-full font-semibold",
                  emergency && "bg-emergency text-emergency-foreground hover:bg-emergency/90",
                )}
                disabled={!canNext}
                onClick={next}
              >
                Continuar
              </Button>
            ) : (
              <>
                <Button
                  size="lg"
                  className={cn(
                    "w-full h-12 rounded-full font-semibold",
                    emergency && "bg-emergency text-emergency-foreground hover:bg-emergency/90",
                  )}
                  disabled={!draft.acceptedTerms || submitting}
                  onClick={submit}
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {emergency ? "Solicitar ayuda urgente" : "Solicitar Abogado"}
                </Button>
                <Button variant="outline" size="lg" className="w-full h-12 rounded-full" onClick={() => nav(-1)} disabled={submitting}>
                  Cancelar
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <Dialog open={!!checkoutRequestId} onOpenChange={(o) => { if (!o) setCheckoutRequestId(null); }}>
        <DialogContent className="max-w-lg p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4">
            <DialogTitle>Confirma el pago de tu servicio</DialogTitle>
          </DialogHeader>
          <PaymentTestModeBanner />
          <div className="max-h-[80vh] overflow-y-auto">
            {checkoutRequestId && (
              <ServicePaymentCheckout
                serviceKey="librador_crucero"
                requestId={checkoutRequestId}
                returnUrl={`${window.location.origin}/pago/exitoso/${checkoutRequestId}`}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ─────────────── Paso 1: Ubicación ─────────────── */
function StepLocation({ draft, update }: { draft: AbogadoDraft; update: (p: Partial<AbogadoDraft>) => void }) {
  const [locating, setLocating] = useState(false);

  function detect() {
    setLocating(true);
    navigator.geolocation?.getCurrentPosition(async (p) => {
      const c = { lat: p.coords.latitude, lng: p.coords.longitude };
      const place = await reverseGeocode(c.lat, c.lng);
      update({ coords: c, address: place || draft.address });
      setLocating(false);
    }, () => {
      toast.error("No pudimos obtener tu ubicación");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  const lat = draft.coords?.lat;
  const lng = draft.coords?.lng;
  const mapUrl = lat && lng
    ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l-marker+2563eb(${lng},${lat})/${lng},${lat},15,0/640x320@2x?access_token=${MAPBOX_TOKEN}`
    : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight">¿Dónde necesitas<br />al abogado?</h1>
        <p className="text-sm text-muted-foreground mt-1">Indica la ubicación exacta del incidente para que podamos enviarte ayuda.</p>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="relative w-full h-48 bg-muted grid place-items-center">
          {mapUrl ? (
            <img src={mapUrl} alt="Mapa de ubicación" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center text-muted-foreground text-sm px-4">
              <MapPin className="h-8 w-8 mx-auto mb-2 text-primary" />
              Toca "Usar mi ubicación actual" para empezar
            </div>
          )}
        </div>
      </Card>

      <Button
        variant="outline"
        className="w-full h-12 rounded-xl border-primary/30 text-primary hover:bg-primary/5"
        onClick={detect}
        disabled={locating}
      >
        {locating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Crosshair className="h-4 w-4 mr-2" />}
        Usar mi ubicación actual
      </Button>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Buscar dirección</Label>
        <MapSearch
          proximity={draft.coords}
          initialValue={draft.address}
          placeholder="Escribe calle, colonia o lugar"
          onSelect={(r) => update({
            coords: { lat: r.lat, lng: r.lng },
            address: r.secondary ? `${r.primary}, ${r.secondary}` : r.primary,
          })}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Referencias del lugar (opcional)</Label>
        <Input
          value={draft.references}
          onChange={(e) => update({ references: e.target.value })}
          placeholder="Ej. Frente al Oxxo, esquina con Insurgentes"
        />
      </div>
    </div>
  );
}

/* ─────────────── Paso 2: Incidente ─────────────── */
function StepIncident({ draft, update }: { draft: AbogadoDraft; update: (p: Partial<AbogadoDraft>) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight">¿Qué está pasando?</h1>
        <p className="text-sm text-muted-foreground mt-1">Selecciona el tipo de incidente para asignar al abogado adecuado.</p>
      </div>
      <div className="space-y-2.5">
        {INCIDENT_OPTIONS.map((opt) => {
          const active = draft.incident === opt.type;
          return (
            <button
              key={opt.type}
              onClick={() => update({ incident: opt.type as IncidentType })}
              className={cn(
                "w-full text-left rounded-2xl border p-4 flex items-center gap-3 transition-all active:scale-[0.99]",
                active ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:bg-muted/40",
              )}
            >
              <span className="h-11 w-11 rounded-xl bg-primary/10 grid place-items-center text-2xl shrink-0">
                {opt.icon}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{opt.label}</p>
                <p className="text-xs text-muted-foreground">{opt.sub}</p>
              </div>
              {active ? (
                <Check className="h-5 w-5 text-primary shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────── Paso 3: Datos del cliente ─────────────── */
function StepClient({ draft, update }: { draft: AbogadoDraft; update: (p: Partial<AbogadoDraft>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold leading-tight">Tus datos</h1>
        <p className="text-sm text-muted-foreground mt-1">Necesitamos algunos datos para poder contactarte.</p>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tipo de cliente</Label>
        <div className="grid grid-cols-2 gap-3">
          {([
            { k: "fisica" as ClientKind, label: "Persona Física", icon: UserIcon },
            { k: "moral" as ClientKind, label: "Persona Moral", icon: Building2 },
          ]).map(({ k, label, icon: Icon }) => {
            const active = draft.clientKind === k;
            return (
              <button
                key={k}
                onClick={() => update({ clientKind: k })}
                className={cn(
                  "rounded-2xl border p-4 flex flex-col items-center gap-2 transition-all",
                  active ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:bg-muted/40",
                )}
              >
                <Icon className={cn("h-6 w-6", active ? "text-primary" : "text-muted-foreground")} />
                <span className="text-sm font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nombre completo</Label>
        <div className="relative">
          <UserIcon className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={draft.fullName}
            onChange={(e) => update({ fullName: e.target.value })}
            placeholder="Ingresa tu nombre completo"
            className="pl-9"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Teléfono de contacto</Label>
        <div className="relative">
          <Phone className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={draft.phone}
            onChange={(e) => update({ phone: e.target.value })}
            placeholder="55 1234 5678"
            inputMode="tel"
            className="pl-9"
          />
        </div>
        <p className="text-xs text-muted-foreground">Te contactaremos en este número.</p>
      </div>
    </div>
  );
}

/* ─────────────── Paso 4: Evidencia ─────────────── */
function StepEvidence({
  draft, update, userId,
}: { draft: AbogadoDraft; update: (p: Partial<AbogadoDraft>) => void; userId: string }) {
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File, kind: "photo" | "video" | "audio", durationSeconds?: number): Promise<void> {
    if (!userId) { toast.error("Inicia sesión para subir evidencia"); return; }

    // Límite de almacenamiento por archivo: 500 MB (soporta ~15+ min de video/audio en calidad estándar).
    const MAX_BYTES = 500 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      toast.error(`El archivo pesa ${(file.size / 1024 / 1024).toFixed(0)} MB. El máximo es 500 MB.`);
      return;
    }

    // Para video/audio subidos desde el selector, medimos la duración cuando el navegador la expone.
    if ((kind === "video" || kind === "audio") && durationSeconds == null) {
      try {
        durationSeconds = await new Promise<number>((resolve) => {
          const el = document.createElement(kind === "video" ? "video" : "audio") as HTMLMediaElement;
          el.preload = "metadata";
          el.onloadedmetadata = () => {
            const d = Number.isFinite(el.duration) ? Math.round(el.duration) : 0;
            URL.revokeObjectURL(el.src);
            resolve(d);
          };
          el.onerror = () => resolve(0);
          el.src = URL.createObjectURL(file);
        });
      } catch { /* ignore */ }
      if (durationSeconds && durationSeconds > 20 * 60) {
        toast.info(`Duración: ${Math.floor(durationSeconds / 60)} min. Se subirá completo.`);
      }
    }

    setUploading(true);
    try {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase();
      const path = `evidence/${userId}/${Date.now()}-${kind}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("support-attachments")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from("support-attachments")
        .createSignedUrl(path, 60 * 60 * 24 * 30);
      if (signErr || !signed) throw signErr ?? new Error("No se pudo firmar la URL");

      const { data: row, error: insErr } = await supabase
        .from("evidence")
        .insert({
          user_id: userId,
          kind,
          storage_path: path,
          mime_type: file.type,
          duration_seconds: durationSeconds ?? null,
        })
        .select("id")
        .single();
      if (insErr) throw insErr;

      update({
        evidence: [
          ...draft.evidence,
          { id: row.id, path, url: signed.signedUrl, type: file.type, kind, durationSeconds },
        ],
      });

      const kindLabel = kind === "photo" ? "Foto" : kind === "video" ? "Video" : "Audio";
      const sizeMb = file.size / 1024 / 1024;
      const sizeStr = sizeMb >= 1 ? `${sizeMb.toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      const durStr =
        durationSeconds && durationSeconds > 0
          ? ` · ${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, "0")} min`
          : "";
      toast.success(`${kindLabel} adjuntada correctamente`, {
        description: `${file.name} · ${sizeStr}${durStr}`,
      });
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo subir el archivo");
    } finally {
      setUploading(false);
    }
  }

  async function remove(idx: number) {
    const item = draft.evidence[idx];
    if (item?.id) {
      await supabase.from("evidence").delete().eq("id", item.id);
      await supabase.storage.from("support-attachments").remove([item.path]);
    }
    update({ evidence: draft.evidence.filter((_, i) => i !== idx) });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight">Agrega evidencia <span className="text-muted-foreground font-normal text-base">(opcional)</span></h1>
        <p className="text-sm text-muted-foreground mt-1">Las fotos, videos o notas de voz ayudan al abogado a entender mejor la situación.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <EvidenceTrigger label="Fotos" icon={Camera} color="text-primary" onClick={() => photoRef.current?.click()} disabled={uploading} />
        <EvidenceTrigger label="Video" icon={Video} color="text-success" onClick={() => videoRef.current?.click()} disabled={uploading} />
      </div>
      <p className="text-[11px] text-muted-foreground -mt-1">Video y audio: hasta 15+ min (máx. 500 MB por archivo).</p>


      <VoiceRecorder
        disabled={uploading}
        onComplete={(file, dur) => handleFile(file, "audio", dur)}
      />

      <input ref={photoRef} type="file" accept="image/*" capture="environment" hidden
             onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0], "photo")} />
      <input ref={videoRef} type="file" accept="video/*" capture="environment" hidden
             onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0], "video")} />

      {uploading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Subiendo evidencia…</div>
      )}

      {draft.evidence.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {draft.evidence.map((e, i) => (
            <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-border bg-muted group">
              <EvidencePreviewDialog
                item={e}
                caption={`Evidencia ${i + 1} · ${e.kind === "photo" ? "Foto" : e.kind === "video" ? "Video" : "Nota de voz"}`}
                trigger={
                  <button
                    type="button"
                    aria-label={`Ver ${e.kind === "photo" ? "foto" : e.kind === "video" ? "video" : "nota de voz"} ${i + 1}`}
                    className="absolute inset-0 w-full h-full focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {e.kind === "photo" ? (
                      <img src={e.url} alt={`Evidencia ${i + 1}`} className="w-full h-full object-cover" />
                    ) : e.kind === "video" ? (
                      <>
                        <video src={e.url} className="w-full h-full object-cover pointer-events-none" muted />
                        <span className="absolute inset-0 grid place-items-center bg-black/30">
                          <span className="h-9 w-9 rounded-full bg-background/90 grid place-items-center">
                            <Video className="h-4 w-4 text-foreground" />
                          </span>
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full grid place-items-center bg-accent-electric/10">
                        <Mic className="h-8 w-8 text-accent-electric" />
                        <span className="absolute bottom-1 left-1 text-[10px] font-semibold text-accent-electric bg-background/80 rounded px-1.5">
                          {e.durationSeconds ? `${Math.floor(e.durationSeconds / 60)}:${String(e.durationSeconds % 60).padStart(2, "0")}` : "Voz"}
                        </span>
                      </div>
                    )}
                  </button>
                }
              />
              <ConfirmDialog
                title="¿Quitar esta evidencia?"
                description={
                  <>
                    Vas a eliminar esta {e.kind === "photo" ? "foto" : e.kind === "video" ? "video" : "nota de voz"} de tu solicitud.
                    Esta acción no se puede deshacer.
                  </>
                }
                confirmLabel="Sí, eliminar"
                destructive
                onConfirm={() => remove(i)}
                trigger={
                  <button
                    type="button"
                    aria-label="Quitar evidencia"
                    className="absolute top-1 right-1 z-10 h-6 w-6 rounded-full bg-foreground/70 text-background grid place-items-center hover:bg-destructive transition"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                }
              />
            </div>
          ))}
          <button
            onClick={() => photoRef.current?.click()}
            className="aspect-square rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:bg-muted/40 hover:text-foreground transition"
          >
            <Plus className="h-5 w-5" />
            <span className="text-xs">Agregar más</span>
          </button>
        </div>
      )}
    </div>
  );
}

function EvidenceTrigger({
  label, icon: Icon, color, onClick, disabled,
}: { label: string; icon: any; color: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-2xl border border-border bg-card p-3 flex flex-col items-center gap-2 hover:bg-muted/40 active:scale-[0.98] transition disabled:opacity-50"
    >
      <span className="h-11 w-11 rounded-xl bg-muted/60 grid place-items-center">
        <Icon className={cn("h-5 w-5", color)} />
      </span>
      <span className="text-xs font-semibold">{label}</span>
    </button>
  );
}

/* ─────────────── Paso 5: Resumen previo ─────────────── */
function StepSummary({ draft }: { draft: AbogadoDraft }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight">Revisa tu solicitud</h1>
        <p className="text-sm text-muted-foreground mt-1">Verifica que todo esté correcto antes de continuar.</p>
      </div>
      <SummaryCards draft={draft} />
    </div>
  );
}

/* ─────────────── Paso 6: Confirmación con términos ─────────────── */
function StepConfirm({ draft, update }: { draft: AbogadoDraft; update: (p: Partial<AbogadoDraft>) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold leading-tight">Confirma tu solicitud</h1>
        <p className="text-sm text-muted-foreground mt-1">Revisa los detalles antes de enviar.</p>
      </div>
      <SummaryCards draft={draft} />

      <Card className="p-4 bg-primary/5 border-primary/20">
        <p className="text-xs font-bold text-primary uppercase tracking-wide mb-2">Información importante</p>
        <ul className="space-y-1.5 text-xs text-foreground/80 leading-relaxed">
          <li>✓ El servicio inicia al asignarse el abogado.</li>
          <li>✓ Se generan cargos por avance (tiempo, distancia o intervención).</li>
          <li>✓ Arribo o intervención = 100% del servicio.</li>
          <li>✓ Cancelaciones generan cargo según avance.</li>
          <li>✓ "Aviso" no genera costo.</li>
        </ul>
      </Card>

      <label className="flex items-start gap-3 rounded-2xl border border-border p-3 cursor-pointer">
        <Checkbox
          checked={draft.acceptedTerms}
          onCheckedChange={(v) => update({ acceptedTerms: !!v })}
          className="mt-0.5"
        />
        <span className="text-sm">
          He leído y acepto los <a href="/terminos" target="_blank" className="text-primary underline">términos y condiciones</a> del servicio.
        </span>
      </label>
    </div>
  );
}

function SummaryCards({ draft }: { draft: AbogadoDraft }) {
  const items = [
    { icon: MapPin, color: "text-primary", label: "Ubicación", value: draft.address || (draft.coords ? `${draft.coords.lat.toFixed(4)}, ${draft.coords.lng.toFixed(4)}` : "—") },
    { icon: Scale, color: "text-success", label: "Incidente", value: draft.incident ? INCIDENT_LABEL[draft.incident] : "—" },
    { icon: UserIcon, color: "text-accent-electric", label: "Cliente", value: `${draft.clientKind === "fisica" ? "Persona Física" : "Persona Moral"} · ${draft.fullName || "—"}` },
    { icon: ShieldCheck, color: "text-primary", label: "Servicio", value: "Abogado en sitio" },
  ];
  return (
    <Card className="p-0 overflow-hidden divide-y divide-border">
      {items.map(({ icon: Icon, color, label, value }) => (
        <div key={label} className="flex items-start gap-3 p-3.5">
          <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", color)} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">{label}</p>
            <p className="text-sm font-medium truncate">{value}</p>
          </div>
        </div>
      ))}
    </Card>
  );
}
