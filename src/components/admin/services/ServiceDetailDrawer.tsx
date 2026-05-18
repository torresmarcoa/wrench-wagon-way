import { useEffect, useState } from "react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ServiceRow } from "@/lib/admin/useServicesQuery";
import { supabase } from "@/integrations/supabase/client";
import {
  MapPin, Navigation, Phone, User, Truck, Clock, DollarSign,
  CheckCircle2, XCircle, Camera, FileText, AlertOctagon, Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface Props {
  row: ServiceRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged?: () => void;
}

function fmtMoney(n?: number | null) {
  if (n == null) return "—";
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
}
function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
}

interface EvidenceItem { id: string; kind: string; storage_path: string; mime_type?: string | null; created_at: string; url?: string }
interface IncidentItem { id: string; title: string; severity: string; status: string; description?: string | null; created_at: string }

export function ServiceDetailDrawer({ row, open, onOpenChange, onChanged }: Props) {
  const [tab, setTab] = useState("summary");
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [noteText, setNoteText] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [loadingTab, setLoadingTab] = useState(false);

  useEffect(() => {
    if (!open || !row) return;
    setTab("summary"); setNoteText("");
  }, [row?.id, open]);

  useEffect(() => {
    if (!open || !row) return;
    let cancel = false;
    setLoadingTab(true);
    (async () => {
      const [ev, inc] = await Promise.all([
        supabase.from("evidence")
          .select("id, kind, storage_path, mime_type, created_at")
          .eq("request_id", row.id)
          .order("created_at", { ascending: true }),
        supabase.from("incidents")
          .select("id, title, severity, status, description, created_at")
          .eq("request_id", row.id)
          .order("created_at", { ascending: false }),
      ]);
      if (cancel) return;
      const evItems = ev.data ?? [];
      // Sign URLs for evidence
      const withUrls = await Promise.all(evItems.map(async (e: any) => {
        try {
          const { data } = await supabase.storage.from("evidence").createSignedUrl(e.storage_path, 600);
          return { ...e, url: data?.signedUrl };
        } catch { return e; }
      }));
      setEvidence(withUrls);
      setIncidents(inc.data ?? []);
      setLoadingTab(false);
    })();
    return () => { cancel = true; };
  }, [open, row?.id]);

  if (!row) return null;

  async function updateStatus(next: string) {
    if (!row) return;
    setActionLoading(true);
    const patch: any = { status: next };
    if (next === "completed") patch.completed_at = new Date().toISOString();
    if (next === "cancelled") { patch.cancelled_at = new Date().toISOString(); patch.cancelled_by = "admin"; }
    const { error } = await supabase.from("service_requests").update(patch).eq("id", row.id);
    setActionLoading(false);
    if (error) toast.error("No se pudo actualizar"); else { toast.success("Estado actualizado"); onChanged?.(); }
  }

  async function escalate() {
    if (!row) return;
    setActionLoading(true);
    const { error } = await supabase.from("incidents").insert({
      title: `Escalación · ${row.service_type}`,
      description: `Servicio ${row.id} escalado por admin`,
      severity: "high",
      kind: "escalation",
      request_id: row.id,
      user_id: row.client_id,
      status: "open",
    });
    setActionLoading(false);
    if (error) toast.error("No se pudo escalar"); else { toast.success("Incidente abierto"); onChanged?.(); }
  }

  async function saveNote() {
    if (!row || !noteText.trim()) return;
    setActionLoading(true);
    const { error } = await supabase.from("incidents").insert({
      title: "Nota interna admin",
      description: noteText.trim(),
      severity: "low",
      kind: "note",
      request_id: row.id,
      user_id: row.client_id,
      status: "open",
    });
    setActionLoading(false);
    if (error) toast.error("No se pudo guardar"); else { toast.success("Nota guardada"); setNoteText(""); onChanged?.(); }
  }

  type TimelineEvent = { at?: string | null; label: string; tone: "muted" | "info" | "success" | "danger" };
  const timeline: TimelineEvent[] = ([
    { at: row.created_at, label: "Solicitud creada", tone: "info" },
    { at: row.accepted_at, label: "Proveedor asignado", tone: "info" },
    { at: row.completed_at, label: "Servicio completado", tone: "success" },
    { at: row.cancelled_at, label: "Servicio cancelado", tone: "danger" },
  ] as TimelineEvent[]).filter((e) => e.at);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="admin-shell admin-drawer w-full max-w-[520px] p-0 sm:max-w-[520px]">
        <SheetHeader className="border-b border-[hsl(var(--admin-border))] px-5 py-4">
          <div className="flex items-center gap-2">
            <SheetTitle className="text-[15px] font-semibold text-[hsl(var(--admin-fg))]">
              Servicio <code className="ml-1 rounded bg-[hsl(var(--admin-subtle))] px-1.5 py-0.5 font-mono text-[11px]">{row.id.slice(0, 8)}</code>
            </SheetTitle>
            <StatusBadge status={row.status} />
          </div>
          <SheetDescription className="text-[12px] capitalize text-[hsl(var(--admin-muted))]">
            {row.service_type} · creado el {fmtDate(row.created_at)}
          </SheetDescription>
        </SheetHeader>

        <Tabs value={tab} onValueChange={setTab} className="flex h-[calc(100svh-5.5rem)] flex-col">
          <TabsList className="mx-5 mt-3 h-9 w-auto justify-start gap-1 rounded-md bg-[hsl(var(--admin-subtle))] p-1">
            <TabsTrigger value="summary" className="h-7 px-3 text-[12px] data-[state=active]:bg-white">Resumen</TabsTrigger>
            <TabsTrigger value="timeline" className="h-7 px-3 text-[12px] data-[state=active]:bg-white">Timeline</TabsTrigger>
            <TabsTrigger value="evidence" className="h-7 px-3 text-[12px] data-[state=active]:bg-white">
              Evidencias{evidence.length > 0 && <span className="ml-1 rounded bg-[hsl(var(--admin-accent))] px-1 text-[10px] text-white">{evidence.length}</span>}
            </TabsTrigger>
            <TabsTrigger value="notes" className="h-7 px-3 text-[12px] data-[state=active]:bg-white">Notas</TabsTrigger>
          </TabsList>

          <div className="admin-scroll-y flex-1 overflow-y-auto px-5 py-4">
            {/* SUMMARY */}
            <TabsContent value="summary" className="m-0 space-y-4 outline-none">
              <Section title="Cliente" icon={<User className="h-3.5 w-3.5" />}>
                <Row label="Nombre" value={row.client_name ?? "—"} />
                <Row label="Teléfono" value={row.client_phone ? (
                  <a href={`tel:${row.client_phone}`} className="inline-flex items-center gap-1 text-[hsl(var(--admin-accent))] hover:underline">
                    <Phone className="h-3 w-3" />{row.client_phone}
                  </a>
                ) : "—"} />
              </Section>

              <Section title="Proveedor" icon={<Truck className="h-3.5 w-3.5" />}>
                {row.provider_name ? (
                  <Row label="Asignado" value={row.provider_name} />
                ) : (
                  <p className="text-[12px] italic text-[hsl(var(--admin-muted))]">Sin asignación.</p>
                )}
              </Section>

              <Section title="Ubicaciones" icon={<MapPin className="h-3.5 w-3.5" />}>
                <Row label="Origen" value={row.origin_address ?? `${row.origin_lat}, ${row.origin_lng}`} />
                {row.destination_address || row.destination_lat ? (
                  <Row label="Destino" value={row.destination_address ?? `${row.destination_lat}, ${row.destination_lng}`} />
                ) : null}
                {row.estimated_distance_km && (
                  <Row label="Distancia est." value={`${row.estimated_distance_km.toFixed(1)} km`} />
                )}
              </Section>

              <Section title="Pago" icon={<DollarSign className="h-3.5 w-3.5" />}>
                <Row label="Cotizado" value={fmtMoney(row.quoted_price)} />
                <Row label="Final" value={fmtMoney(row.final_price)} />
                <Row label="Método" value={<span className="capitalize">{row.payment_method}</span>} />
              </Section>

              {row.notes && (
                <Section title="Notas del cliente" icon={<FileText className="h-3.5 w-3.5" />}>
                  <p className="text-[12.5px] text-[hsl(var(--admin-fg-soft))]">{row.notes}</p>
                </Section>
              )}

              {/* Quick actions */}
              <div className="flex flex-wrap gap-2 border-t border-[hsl(var(--admin-border))] pt-4">
                {row.status !== "completed" && row.status !== "cancelled" && (
                  <>
                    <Button size="sm" variant="outline" disabled={actionLoading} onClick={() => updateStatus("completed")}>
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Completar
                    </Button>
                    <Button size="sm" variant="outline" disabled={actionLoading} onClick={() => updateStatus("cancelled")}>
                      <XCircle className="mr-1.5 h-3.5 w-3.5" /> Cancelar
                    </Button>
                    <Button size="sm" variant="destructive" disabled={actionLoading} onClick={escalate}>
                      <AlertOctagon className="mr-1.5 h-3.5 w-3.5" /> Escalar emergencia
                    </Button>
                  </>
                )}
              </div>
            </TabsContent>

            {/* TIMELINE */}
            <TabsContent value="timeline" className="m-0 outline-none">
              <ol className="relative space-y-4 border-l border-[hsl(var(--admin-border))] pl-5">
                {timeline.map((e, i) => (
                  <li key={i} className="relative">
                    <span className={`absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white ${
                      e.tone === "success" ? "bg-[hsl(var(--admin-success))]"
                      : e.tone === "danger" ? "bg-[hsl(var(--admin-danger))]"
                      : e.tone === "info" ? "bg-[hsl(var(--admin-accent))]"
                      : "bg-[hsl(var(--admin-muted))]"
                    }`} />
                    <p className="text-[13px] font-medium text-[hsl(var(--admin-fg))]">{e.label}</p>
                    <p className="text-[11.5px] tabular-nums text-[hsl(var(--admin-muted))]">{fmtDate(e.at)}</p>
                  </li>
                ))}
                {timeline.length === 0 && (
                  <li className="text-[12.5px] text-[hsl(var(--admin-muted))]">Sin eventos registrados.</li>
                )}
              </ol>
            </TabsContent>

            {/* EVIDENCE */}
            <TabsContent value="evidence" className="m-0 outline-none">
              {loadingTab ? (
                <Loader2 className="mx-auto h-4 w-4 animate-spin text-[hsl(var(--admin-muted))]" />
              ) : evidence.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-[hsl(var(--admin-muted))]">
                  <Camera className="h-5 w-5" />
                  <p className="text-[12.5px]">No hay evidencias registradas.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {evidence.map((e) => {
                    const isImage = (e.mime_type ?? "").startsWith("image/");
                    const isVideo = (e.mime_type ?? "").startsWith("video/");
                    const isAudio = (e.mime_type ?? "").startsWith("audio/");
                    return (
                      <a
                        key={e.id} href={e.url} target="_blank" rel="noreferrer"
                        className="group overflow-hidden rounded-md border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))]"
                      >
                        {isImage && e.url ? (
                          <img src={e.url} alt={e.kind} className="aspect-square w-full object-cover" />
                        ) : isVideo && e.url ? (
                          <video src={e.url} className="aspect-square w-full object-cover" />
                        ) : isAudio && e.url ? (
                          <div className="flex aspect-square w-full items-center justify-center">
                            <audio src={e.url} controls className="w-full px-2" />
                          </div>
                        ) : (
                          <div className="flex aspect-square w-full items-center justify-center text-[hsl(var(--admin-muted))]">
                            <FileText className="h-6 w-6" />
                          </div>
                        )}
                        <div className="border-t border-[hsl(var(--admin-border))] bg-white px-2 py-1.5">
                          <p className="truncate text-[11px] font-medium text-[hsl(var(--admin-fg-soft))]">{e.kind}</p>
                          <p className="truncate text-[10px] tabular-nums text-[hsl(var(--admin-muted))]">{fmtDate(e.created_at)}</p>
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* NOTES */}
            <TabsContent value="notes" className="m-0 space-y-3 outline-none">
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Añadir nota interna o registrar incidencia…"
                className="min-h-20 resize-none border-[hsl(var(--admin-border))] text-[13px]"
              />
              <Button size="sm" disabled={!noteText.trim() || actionLoading} onClick={saveNote}>
                <FileText className="mr-1.5 h-3.5 w-3.5" /> Guardar nota
              </Button>
              <div className="space-y-2 pt-2">
                <p className="admin-eyebrow">Historial</p>
                {incidents.length === 0 ? (
                  <p className="text-[12.5px] text-[hsl(var(--admin-muted))]">Sin notas o incidencias.</p>
                ) : (
                  incidents.map((i) => (
                    <div key={i.id} className="rounded-md border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[12.5px] font-medium text-[hsl(var(--admin-fg))]">{i.title}</p>
                        <StatusBadge tone={i.severity === "critical" || i.severity === "high" ? "emergency" : "open"} label={i.severity} size="xs" />
                      </div>
                      {i.description && <p className="mt-0.5 text-[12px] text-[hsl(var(--admin-fg-soft))]">{i.description}</p>}
                      <p className="mt-0.5 text-[10.5px] tabular-nums text-[hsl(var(--admin-muted))]">{fmtDate(i.created_at)}</p>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-[hsl(var(--admin-muted))]">
        {icon}
        <span className="admin-eyebrow">{title}</span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[12.5px]">
      <span className="shrink-0 text-[hsl(var(--admin-muted))]">{label}</span>
      <span className="min-w-0 flex-1 text-right text-[hsl(var(--admin-fg-soft))]">{value}</span>
    </div>
  );
}
