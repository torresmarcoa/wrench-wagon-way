import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Plus, RefreshCw } from "lucide-react";

type Incident = {
  id: string;
  title: string;
  description: string | null;
  kind: string;
  severity: string;
  status: string;
  user_id: string | null;
  request_id: string | null;
  assigned_to: string | null;
  metadata: any;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};
type Agent = { id: string; full_name: string | null };

const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];
const KINDS = ["support", "sos", "payment", "provider", "other"];

export default function AdminSupport() {
  const { user } = useAuth();
  const [items, setItems] = useState<Incident[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tab, setTab] = useState<"open" | "in_progress" | "resolved" | "all">("open");
  const [severity, setSeverity] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Incident | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("incidents")
      .select("*").order("created_at", { ascending: false }).limit(500);
    if (error) toast.error(error.message); else setItems((data as any) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    supabase.from("user_roles").select("user_id, role")
      .in("role", ["admin", "super_admin", "support", "agente"] as any)
      .then(async ({ data }) => {
        const ids = Array.from(new Set((data || []).map((r: any) => r.user_id)));
        if (!ids.length) return;
        const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
        setAgents((profs as any) || []);
      });

    const ch = supabase.channel("incidents-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const filtered = useMemo(() => items.filter(i => {
    if (tab !== "all" && i.status !== tab) return false;
    if (severity !== "all" && i.severity !== severity) return false;
    if (search && !`${i.title} ${i.description || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [items, tab, severity, search]);

  const counts = useMemo(() => ({
    open: items.filter(i => i.status === "open").length,
    in_progress: items.filter(i => i.status === "in_progress").length,
    resolved: items.filter(i => i.status === "resolved").length,
    all: items.length,
  }), [items]);

  const updateIncident = async (id: string, patch: Partial<Incident>) => {
    const body: any = { ...patch };
    if (patch.status === "resolved" || patch.status === "closed") body.resolved_at = new Date().toISOString();
    const { error } = await supabase.from("incidents").update(body).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Ticket actualizado");
    setSelected((s) => s && s.id === id ? { ...s, ...body } : s);
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Soporte e incidentes</h1>
          <p className="text-sm text-muted-foreground">Gestión de tickets, asignación y SOS en tiempo real.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-2" />Refrescar</Button>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Nuevo ticket</Button></DialogTrigger>
            <CreateTicketDialog onCreated={() => { setCreateOpen(false); load(); }} userId={user?.id ?? null} />
          </Dialog>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList>
            <TabsTrigger value="open">Abiertos · {counts.open}</TabsTrigger>
            <TabsTrigger value="in_progress">En curso · {counts.in_progress}</TabsTrigger>
            <TabsTrigger value="resolved">Resueltos · {counts.resolved}</TabsTrigger>
            <TabsTrigger value="all">Todos · {counts.all}</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Severidad" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input placeholder="Buscar por título o descripción…" value={search} onChange={e=>setSearch(e.target.value)} className="max-w-sm" />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px] gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Cola de tickets ({filtered.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-[70vh] overflow-y-auto">
            {loading && <p className="text-sm text-muted-foreground">Cargando…</p>}
            {!loading && filtered.length === 0 && <p className="text-sm text-muted-foreground">Sin tickets.</p>}
            {filtered.map(i => (
              <button key={i.id}
                onClick={() => setSelected(i)}
                className={`w-full text-left rounded-lg border p-3 transition-colors hover:bg-accent/40 ${selected?.id === i.id ? "border-primary bg-primary/5" : "border-border/60"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{i.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{i.description || "Sin descripción"}</p>
                  </div>
                  <SeverityBadge sev={i.severity} />
                </div>
                <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
                  <Badge variant="outline" className="font-normal">{i.kind}</Badge>
                  <StatusBadge status={i.status} />
                  <span className="ml-auto">{formatDistanceToNow(new Date(i.created_at), { addSuffix: true, locale: es })}</span>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{selected ? "Detalle del ticket" : "Selecciona un ticket"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!selected && <p className="text-sm text-muted-foreground">Elige un ticket de la cola para asignar, escalar o resolver.</p>}
            {selected && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground">Título</p>
                  <p className="font-medium">{selected.title}</p>
                </div>
                {selected.description && (
                  <div>
                    <p className="text-xs text-muted-foreground">Descripción</p>
                    <p className="text-sm whitespace-pre-wrap">{selected.description}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Estado</Label>
                    <Select value={selected.status} onValueChange={(v) => updateIncident(selected.id, { status: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Severidad</Label>
                    <Select value={selected.severity} onValueChange={(v) => updateIncident(selected.id, { severity: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs">Asignar a</Label>
                    <Select value={selected.assigned_to ?? "none"} onValueChange={(v) => updateIncident(selected.id, { assigned_to: v === "none" ? null : v })}>
                      <SelectTrigger><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin asignar</SelectItem>
                        {agents.map(a => <SelectItem key={a.id} value={a.id}>{a.full_name || a.id.slice(0,8)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground space-y-1 border-t pt-3">
                  <p>Creado: {new Date(selected.created_at).toLocaleString()}</p>
                  <p>Actualizado: {new Date(selected.updated_at).toLocaleString()}</p>
                  {selected.resolved_at && <p>Resuelto: {new Date(selected.resolved_at).toLocaleString()}</p>}
                  {selected.request_id && <p>Servicio: {selected.request_id}</p>}
                </div>
                <div className="flex gap-2 pt-2">
                  {selected.status !== "in_progress" && <Button variant="outline" size="sm" onClick={() => updateIncident(selected.id, { status: "in_progress", assigned_to: selected.assigned_to ?? user?.id ?? null })}>Tomar</Button>}
                  {selected.status !== "resolved" && <Button size="sm" onClick={() => updateIncident(selected.id, { status: "resolved" })}>Resolver</Button>}
                  {selected.status !== "closed" && <Button variant="ghost" size="sm" onClick={() => updateIncident(selected.id, { status: "closed" })}>Cerrar</Button>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SeverityBadge({ sev }: { sev: string }) {
  const color = sev === "critical" ? "bg-red-500/15 text-red-500 border-red-500/30"
    : sev === "high" ? "bg-orange-500/15 text-orange-500 border-orange-500/30"
    : sev === "medium" ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
    : "bg-muted text-muted-foreground border-border";
  return <Badge variant="outline" className={`${color} text-[10px] uppercase`}>{sev}</Badge>;
}
function StatusBadge({ status }: { status: string }) {
  const color = status === "open" ? "text-blue-500"
    : status === "in_progress" ? "text-amber-500"
    : status === "resolved" ? "text-emerald-500"
    : "text-muted-foreground";
  return <span className={`uppercase tracking-wider text-[10px] font-medium ${color}`}>{status}</span>;
}

function CreateTicketDialog({ onCreated, userId }: { onCreated: () => void; userId: string | null }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState("support");
  const [severity, setSeverity] = useState("low");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!title.trim()) return toast.error("Título requerido");
    setSaving(true);
    const { error } = await supabase.from("incidents").insert({ title, description: description || null, kind, severity, status: "open", user_id: userId });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Ticket creado");
    setTitle(""); setDescription(""); setKind("support"); setSeverity("low");
    onCreated();
  };

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>Nuevo ticket</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div><Label>Título</Label><Input value={title} onChange={e=>setTitle(e.target.value)} /></div>
        <div><Label>Descripción</Label><Textarea value={description} onChange={e=>setDescription(e.target.value)} rows={4} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Tipo</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{KINDS.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Severidad</Label>
            <Select value={severity} onValueChange={setSeverity}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <DialogFooter><Button onClick={submit} disabled={saving}>{saving ? "Creando…" : "Crear ticket"}</Button></DialogFooter>
    </DialogContent>
  );
}
