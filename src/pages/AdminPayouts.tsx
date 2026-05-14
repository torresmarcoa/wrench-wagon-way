import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { format } from "date-fns";
import { formatMoney } from "@/lib/stripe";
import {
  Wallet, Download, CheckCircle2, AlertCircle, Clock, Plus, FileText, Loader2,
} from "lucide-react";

type Payout = {
  id: string; provider_id: string;
  period_start: string; period_end: string;
  gross_cents: number; commission_cents: number; net_cents: number; currency: string;
  status: "pending" | "processing" | "paid" | "disputed";
  payment_method: string | null; paid_at: string | null; paid_by: string | null;
  reference: string | null; notes: string | null;
  created_at: string;
};
type Provider = { id: string; business_name: string; type: string; commission_pct: number };
type ProviderRow = Provider & { earned_cents: number; jobs: number; pending_cents: number };

const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  processing: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  disputed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente", processing: "Procesando", paid: "Pagado", disputed: "Disputado",
};

function showError(prefix: string, e: any) {
  console.error(prefix, e);
  toast.error(`${prefix}: ${e?.message ?? "Error"}`);
}

export default function AdminPayouts() {
  const { user } = useAuth();
  const [tab, setTab] = useState("balances");
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerEarnings, setProviderEarnings] = useState<ProviderRow[]>([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const [p, pr, pay] = await Promise.all([
      supabase.from("provider_payouts").select("*").order("created_at", { ascending: false }),
      supabase.from("providers").select("id, business_name, type, commission_pct").order("business_name"),
      supabase.from("payments").select("provider_id, status, total_amount_cents, commission_cents").eq("status", "captured"),
    ]);
    if (p.error) showError("Cargar payouts", p.error);
    if (pr.error) showError("Cargar proveedores", pr.error);
    setPayouts((p.data ?? []) as Payout[]);
    const provs = (pr.data ?? []) as Provider[];
    setProviders(provs);

    const earnedMap = new Map<string, { earned: number; jobs: number }>();
    for (const row of pay.data ?? []) {
      if (!row.provider_id) continue;
      const acc = earnedMap.get(row.provider_id) ?? { earned: 0, jobs: 0 };
      acc.earned += (row.total_amount_cents ?? 0) - (row.commission_cents ?? 0);
      acc.jobs += 1;
      earnedMap.set(row.provider_id, acc);
    }
    const paidMap = new Map<string, number>();
    for (const po of (p.data ?? [])) {
      if (po.status === "paid") paidMap.set(po.provider_id, (paidMap.get(po.provider_id) ?? 0) + (po.net_cents ?? 0));
    }
    setProviderEarnings(provs.map(pv => {
      const e = earnedMap.get(pv.id) ?? { earned: 0, jobs: 0 };
      const paid = paidMap.get(pv.id) ?? 0;
      return { ...pv, earned_cents: e.earned, jobs: e.jobs, pending_cents: Math.max(0, e.earned - paid) };
    }));
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const provName = (id: string) => providers.find(p => p.id === id)?.business_name ?? "";
    return payouts.filter(p => {
      if (filterStatus !== "all" && p.status !== filterStatus) return false;
      if (q && !provName(p.provider_id).toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [payouts, providers, filterStatus, q]);

  const totals = useMemo(() => {
    const pending = payouts.filter(p => p.status === "pending").reduce((s, p) => s + p.net_cents, 0);
    const processing = payouts.filter(p => p.status === "processing").reduce((s, p) => s + p.net_cents, 0);
    const paid = payouts.filter(p => p.status === "paid").reduce((s, p) => s + p.net_cents, 0);
    const totalPending = providerEarnings.reduce((s, p) => s + p.pending_cents, 0);
    return { pending, processing, paid, totalPending };
  }, [payouts, providerEarnings]);

  function exportCsv() {
    const rows = [
      ["Proveedor", "Periodo inicio", "Periodo fin", "Bruto", "Comisión", "Neto", "Estado", "Método", "Pagado", "Referencia"],
      ...filtered.map(p => [
        providers.find(x => x.id === p.provider_id)?.business_name ?? p.provider_id,
        format(new Date(p.period_start), "yyyy-MM-dd"),
        format(new Date(p.period_end), "yyyy-MM-dd"),
        (p.gross_cents / 100).toFixed(2),
        (p.commission_cents / 100).toFixed(2),
        (p.net_cents / 100).toFixed(2),
        STATUS_LABEL[p.status] ?? p.status,
        p.payment_method ?? "",
        p.paid_at ? format(new Date(p.paid_at), "yyyy-MM-dd") : "",
        p.reference ?? "",
      ])
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `payouts-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageMeta title="Payouts · LIBRA Operations" description="Gestión manual de pagos a proveedores" />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label="Saldo pendiente total" value={formatMoney(totals.totalPending, "MXN")} tone="warning" icon={Wallet} sub="Por liquidar a proveedores" />
          <KpiCard label="Payouts pendientes"   value={formatMoney(totals.pending, "MXN")} tone="warning" icon={Clock} />
          <KpiCard label="En proceso"           value={formatMoney(totals.processing, "MXN")} tone="info" icon={AlertCircle} />
          <KpiCard label="Pagado total"         value={formatMoney(totals.paid, "MXN")} tone="success" icon={CheckCircle2} />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <TabsList>
              <TabsTrigger value="balances">Balances por proveedor</TabsTrigger>
              <TabsTrigger value="history">Historial de payouts</TabsTrigger>
            </TabsList>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4 mr-1" />Exportar CSV</Button>
              <NewPayoutDialog providers={providers} onCreated={load} />
            </div>
          </div>

          {/* BALANCES */}
          <TabsContent value="balances" className="mt-4 space-y-2">
            {loading ? (
              <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Cargando…</div>
            ) : providerEarnings.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">No hay proveedores aún.</Card>
            ) : (
              providerEarnings.map(p => (
                <Card key={p.id} className="p-4 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{p.business_name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{p.type} · comisión {p.commission_pct}% · {p.jobs} servicios cobrados</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Saldo pendiente</p>
                    <p className={`text-xl font-semibold tabular-nums ${p.pending_cents > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                      {formatMoney(p.pending_cents, "MXN")}
                    </p>
                  </div>
                  <CreatePayoutQuick provider={p} onCreated={load} />
                </Card>
              ))
            )}
          </TabsContent>

          {/* HISTORY */}
          <TabsContent value="history" className="mt-4 space-y-3">
            <div className="flex gap-2">
              <Input placeholder="Buscar por proveedor…" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="pending">Pendientes</SelectItem>
                  <SelectItem value="processing">En proceso</SelectItem>
                  <SelectItem value="paid">Pagados</SelectItem>
                  <SelectItem value="disputed">Disputados</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {filtered.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">Sin payouts registrados.</Card>
            ) : filtered.map(p => (
              <Card key={p.id} className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold truncate">{providers.find(x => x.id === p.provider_id)?.business_name ?? "Proveedor"}</p>
                      <Badge variant="secondary" className={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Periodo {format(new Date(p.period_start), "dd MMM")} – {format(new Date(p.period_end), "dd MMM yyyy")}
                    </p>
                    {p.reference && <p className="text-xs text-muted-foreground">Ref: {p.reference}</p>}
                    {p.notes && <p className="text-sm mt-1">{p.notes}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Neto</p>
                    <p className="text-xl font-semibold tabular-nums">{formatMoney(p.net_cents, p.currency)}</p>
                    <p className="text-[10px] text-muted-foreground">Bruto {formatMoney(p.gross_cents, p.currency)} · Com {formatMoney(p.commission_cents, p.currency)}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
                  {p.status !== "paid" && <MarkPaidDialog payout={p} userId={user?.id ?? null} onDone={load} />}
                  {p.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={async () => {
                      const { error } = await supabase.from("provider_payouts").update({ status: "processing" }).eq("id", p.id);
                      if (error) return showError("Actualizar", error);
                      toast.success("Marcado como procesando"); load();
                    }}>Marcar en proceso</Button>
                  )}
                  {p.status !== "disputed" && p.status !== "paid" && (
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={async () => {
                      const reason = prompt("Motivo de la disputa:");
                      if (!reason) return;
                      const { error } = await supabase.from("provider_payouts").update({ status: "disputed", notes: reason }).eq("id", p.id);
                      if (error) return showError("Actualizar", error);
                      toast.success("Marcado como disputa"); load();
                    }}>Marcar disputa</Button>
                  )}
                  <span className="text-xs text-muted-foreground ml-auto self-center">
                    {p.paid_at ? `Pagado ${format(new Date(p.paid_at), "dd MMM yyyy")}` : `Creado ${format(new Date(p.created_at), "dd MMM yyyy")}`}
                  </span>
                </div>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        <Card className="p-4 bg-muted/30 border-dashed">
          <div className="flex items-start gap-3 text-sm">
            <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <p className="text-muted-foreground">
              LIBRA cobra el 100% al cliente y paga manualmente a cada proveedor según el periodo. Este módulo
              no transfiere dinero automáticamente: solo te ayuda a llevar el control y la auditoría.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}

function KpiCard({ label, value, tone, icon: Icon, sub }: { label: string; value: string; tone: string; icon: any; sub?: string }) {
  const colors: Record<string, string> = {
    warning: "text-amber-600", info: "text-sky-600", success: "text-emerald-600", default: "text-foreground",
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className={`text-2xl font-semibold tabular-nums mt-1 ${colors[tone]}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
        </div>
        <Icon className={`h-5 w-5 ${colors[tone]} opacity-70`} />
      </div>
    </Card>
  );
}

function CreatePayoutQuick({ provider, onCreated }: { provider: ProviderRow; onCreated: () => void }) {
  const [busy, setBusy] = useState(false);
  async function create() {
    if (provider.pending_cents <= 0) return toast.info("Sin saldo pendiente");
    if (!confirm(`Generar payout pendiente por ${formatMoney(provider.pending_cents, "MXN")} para ${provider.business_name}?`)) return;
    setBusy(true);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const gross = Math.round(provider.pending_cents / (1 - provider.commission_pct / 100));
    const commission = gross - provider.pending_cents;
    const { error } = await supabase.from("provider_payouts").insert({
      provider_id: provider.id,
      period_start: start.toISOString(),
      period_end: now.toISOString(),
      gross_cents: gross,
      commission_cents: commission,
      net_cents: provider.pending_cents,
      currency: "MXN",
      status: "pending",
    });
    setBusy(false);
    if (error) return showError("Crear payout", error);
    toast.success("Payout creado");
    onCreated();
  }
  return (
    <Button size="sm" variant="outline" disabled={busy || provider.pending_cents <= 0} onClick={create}>
      {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}Generar
    </Button>
  );
}

function NewPayoutDialog({ providers, onCreated }: { providers: Provider[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [providerId, setProviderId] = useState("");
  const [gross, setGross] = useState("");
  const [commission, setCommission] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const g = Math.round(parseFloat(gross || "0") * 100);
    const c = Math.round(parseFloat(commission || "0") * 100);
    if (!providerId) return toast.error("Elige un proveedor");
    if (g <= 0) return toast.error("Bruto inválido");
    if (c < 0 || c > g) return toast.error("Comisión inválida");
    setBusy(true);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const { error } = await supabase.from("provider_payouts").insert({
      provider_id: providerId,
      period_start: start.toISOString(),
      period_end: now.toISOString(),
      gross_cents: g, commission_cents: c, net_cents: g - c,
      currency: "MXN", status: "pending",
    });
    setBusy(false);
    if (error) return showError("Crear payout", error);
    toast.success("Payout creado"); setOpen(false); onCreated();
    setProviderId(""); setGross(""); setCommission("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Nuevo payout</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Crear payout manual</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Proveedor</Label>
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger><SelectValue placeholder="Selecciona…" /></SelectTrigger>
              <SelectContent>{providers.map(p => <SelectItem key={p.id} value={p.id}>{p.business_name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Bruto (MXN)</Label><Input type="number" step="0.01" value={gross} onChange={e => setGross(e.target.value)} /></div>
            <div><Label>Comisión (MXN)</Label><Input type="number" step="0.01" value={commission} onChange={e => setCommission(e.target.value)} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Neto a pagar: <strong>{formatMoney(Math.max(0, Math.round((parseFloat(gross||"0") - parseFloat(commission||"0")) * 100)), "MXN")}</strong></p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}Crear</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MarkPaidDialog({ payout, userId, onDone }: { payout: Payout; userId: string | null; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState("transferencia");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!reference.trim()) return toast.error("Agrega la referencia del pago");
    setBusy(true);
    const { error } = await supabase.from("provider_payouts").update({
      status: "paid",
      paid_at: new Date().toISOString(),
      paid_by: userId,
      payment_method: method,
      reference: reference.trim(),
      notes: notes.trim() || null,
    }).eq("id", payout.id);
    setBusy(false);
    if (error) return showError("Marcar pagado", error);
    toast.success("Payout marcado como pagado"); setOpen(false); onDone();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><CheckCircle2 className="h-4 w-4 mr-1" />Marcar pagado</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Confirmar pago al proveedor</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Método</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="transferencia">Transferencia (SPEI)</SelectItem>
                <SelectItem value="efectivo">Efectivo</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
                <SelectItem value="otro">Otro</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Referencia *</Label>
            <Input value={reference} onChange={e => setReference(e.target.value)} placeholder="Folio, autorización…" />
          </div>
          <div>
            <Label>Notas</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opcional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}Confirmar pago</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
