import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { PageMeta } from "@/components/PageMeta";
import { Loader2, Save, Plus, Trash2, History } from "lucide-react";
import { formatMoney } from "@/lib/stripe";
import { format } from "date-fns";

type Pricing = {
  id: string;
  service_key: string;
  description: string | null;
  base_price_cents: number;
  currency: string;
  active: boolean;
};

type Discount = {
  id: string;
  name: string;
  applies_to: string;
  client_type: "persona_fisica" | "persona_moral" | null;
  discount_pct: number;
  active: boolean;
};

type Provider = {
  id: string;
  business_name: string;
  type: string;
  commission_pct: number;
  status: string;
};

type CommissionLog = {
  id: string;
  commission_pct: number;
  note: string | null;
  effective_from: string;
  created_at: string;
  created_by: string | null;
  created_by_name?: string | null;
};

function showError(prefix: string, error: any) {
  const msg = error?.message ?? error?.details ?? error?.hint ?? "Error desconocido";
  console.error(prefix, error);
  toast.error(`${prefix}: ${msg}`);
}

export default function AdminPayments() {
  const { user } = useAuth();
  const [tab, setTab] = useState("pricing");
  const [pricing, setPricing] = useState<Pricing[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const [{ data: p, error: pe }, { data: d, error: de }, { data: pr, error: pre }] = await Promise.all([
      supabase.from("pricing_config").select("*").order("service_key"),
      supabase.from("discount_rules").select("*").order("name"),
      supabase.from("providers").select("id, business_name, type, commission_pct, status").order("business_name"),
    ]);
    if (pe) showError("Cargar precios", pe);
    if (de) showError("Cargar descuentos", de);
    if (pre) showError("Cargar proveedores", pre);
    setPricing(p ?? []);
    setDiscounts(d ?? []);
    setProviders(pr ?? []);
    setLoading(false);
  }

  /* ─── Pricing ─── */
  function validatePricing(row: Pricing): string | null {
    if (!row.service_key.trim()) return "service_key requerido";
    if (!Number.isFinite(row.base_price_cents) || row.base_price_cents <= 0) return "Precio debe ser mayor a 0";
    if (!row.currency || row.currency.length !== 3) return "Moneda inválida (3 letras, ej. MXN)";
    return null;
  }

  async function savePricing(row: Pricing) {
    const err = validatePricing(row);
    if (err) return toast.error(err);
    setSavingId(row.id);
    const { error } = await supabase.from("pricing_config").update({
      description: row.description,
      base_price_cents: row.base_price_cents,
      currency: row.currency.toUpperCase(),
      active: row.active,
    }).eq("id", row.id);
    setSavingId(null);
    if (error) return showError("Guardar precio", error);
    toast.success("Precio actualizado");
  }

  async function addPricing() {
    const key = prompt("service_key (ej. mecanico_basico):")?.trim();
    if (!key) return;
    if (!/^[a-z0-9_]+$/.test(key)) return toast.error("Solo minúsculas, números y _");
    if (pricing.some((x) => x.service_key === key)) return toast.error("Ya existe un servicio con esa key");
    const { error } = await supabase.from("pricing_config").insert({
      service_key: key,
      description: key,
      base_price_cents: 100000,
      currency: "MXN",
      active: true,
    });
    if (error) return showError("Crear precio", error);
    toast.success("Servicio creado");
    load();
  }

  async function removePricing(id: string) {
    if (!confirm("¿Eliminar este precio?")) return;
    const { error } = await supabase.from("pricing_config").delete().eq("id", id);
    if (error) return showError("Eliminar precio", error);
    toast.success("Precio eliminado");
    load();
  }

  /* ─── Discounts ─── */
  function validateDiscount(row: Discount): string | null {
    if (!row.name.trim()) return "Nombre requerido";
    if (!Number.isFinite(row.discount_pct) || row.discount_pct < 0 || row.discount_pct > 100) {
      return "Descuento debe estar entre 0 y 100";
    }
    if (row.applies_to === "client_type" && !row.client_type) return "Selecciona el tipo de cliente";
    return null;
  }

  async function saveDiscount(row: Discount) {
    const err = validateDiscount(row);
    if (err) return toast.error(err);
    setSavingId(row.id);
    const { error } = await supabase.from("discount_rules").update({
      name: row.name.trim(),
      applies_to: row.applies_to,
      client_type: row.applies_to === "client_type" ? row.client_type : null,
      discount_pct: row.discount_pct,
      active: row.active,
    }).eq("id", row.id);
    setSavingId(null);
    if (error) return showError("Guardar descuento", error);
    toast.success("Descuento actualizado");
  }

  async function addDiscount() {
    const { error } = await supabase.from("discount_rules").insert({
      name: "Nuevo descuento",
      applies_to: "client_type",
      client_type: "persona_fisica",
      discount_pct: 0,
      active: false,
    });
    if (error) return showError("Crear descuento", error);
    toast.success("Descuento creado");
    load();
  }

  async function removeDiscount(id: string) {
    if (!confirm("¿Eliminar este descuento?")) return;
    const { error } = await supabase.from("discount_rules").delete().eq("id", id);
    if (error) return showError("Eliminar descuento", error);
    toast.success("Descuento eliminado");
    load();
  }

  /* ─── Commissions ─── */
  async function saveCommission(p: Provider, note: string) {
    if (!Number.isFinite(p.commission_pct) || p.commission_pct < 0 || p.commission_pct > 100) {
      return toast.error("Comisión debe estar entre 0 y 100");
    }
    if (!note.trim()) return toast.error("Agrega una nota explicando el cambio");
    setSavingId(p.id);
    const { error } = await supabase.from("providers")
      .update({ commission_pct: p.commission_pct }).eq("id", p.id);
    if (error) {
      setSavingId(null);
      return showError("Actualizar comisión", error);
    }
    const { error: logErr } = await supabase.from("provider_commissions").insert({
      provider_id: p.id,
      commission_pct: p.commission_pct,
      note: note.trim(),
      created_by: user?.id ?? null,
    } as any);
    setSavingId(null);
    if (logErr) return showError("Registrar bitácora", logErr);
    toast.success(`Comisión ${p.business_name}: ${p.commission_pct}%`);
  }

  return (
    <div className="min-h-screen bg-background">
      <PageMeta title="Admin · Pagos" description="Configura precios, descuentos y comisiones" />
      <AppHeader back title="Configuración de pagos" />
      <main className="container max-w-4xl py-6 space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Cargando…</div>
        ) : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="pricing">Precios</TabsTrigger>
              <TabsTrigger value="discounts">Descuentos</TabsTrigger>
              <TabsTrigger value="commissions">Comisiones</TabsTrigger>
            </TabsList>

            {/* PRICING */}
            <TabsContent value="pricing" className="space-y-3 mt-4">
              <div className="flex justify-end">
                <Button size="sm" onClick={addPricing}><Plus className="h-4 w-4 mr-1" />Nuevo servicio</Button>
              </div>
              {pricing.map((row, idx) => (
                <Card key={row.id} className="p-4 space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <Label>Service key</Label>
                      <Input value={row.service_key} disabled />
                    </div>
                    <div>
                      <Label>Descripción</Label>
                      <Input value={row.description ?? ""} onChange={(e) => updateAt(setPricing, idx, { description: e.target.value })} />
                    </div>
                    <div>
                      <Label>Precio base ({row.currency})</Label>
                      <div className="flex gap-2 items-center">
                        <Input
                          type="number" min="0.01" step="0.01"
                          value={row.base_price_cents / 100}
                          onChange={(e) => updateAt(setPricing, idx, { base_price_cents: Math.round(parseFloat(e.target.value || "0") * 100) })}
                        />
                        <span className="text-xs text-muted-foreground tabular-nums">{formatMoney(row.base_price_cents, row.currency)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pt-6">
                      <Switch checked={row.active} onCheckedChange={(v) => updateAt(setPricing, idx, { active: v })} />
                      <span className="text-sm">{row.active ? "Activo" : "Inactivo"}</span>
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <Button size="sm" variant="ghost" onClick={() => removePricing(row.id)}><Trash2 className="h-4 w-4 mr-1" />Eliminar</Button>
                    <Button size="sm" onClick={() => savePricing(row)} disabled={savingId === row.id}>
                      {savingId === row.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Guardar
                    </Button>
                  </div>
                </Card>
              ))}
            </TabsContent>

            {/* DISCOUNTS */}
            <TabsContent value="discounts" className="space-y-3 mt-4">
              <div className="flex justify-end">
                <Button size="sm" onClick={addDiscount}><Plus className="h-4 w-4 mr-1" />Nueva regla</Button>
              </div>
              {discounts.map((row, idx) => (
                <Card key={row.id} className="p-4 space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <Label>Nombre</Label>
                      <Input value={row.name} onChange={(e) => updateAt(setDiscounts, idx, { name: e.target.value })} />
                    </div>
                    <div>
                      <Label>Aplica a</Label>
                      <Select value={row.applies_to} onValueChange={(v) => updateAt(setDiscounts, idx, { applies_to: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="client_type">Tipo de cliente</SelectItem>
                          <SelectItem value="cancellation">Cancelación</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {row.applies_to === "client_type" && (
                      <div>
                        <Label>Tipo de cliente</Label>
                        <Select
                          value={row.client_type ?? "persona_fisica"}
                          onValueChange={(v) => updateAt(setDiscounts, idx, { client_type: v as Discount["client_type"] })}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="persona_fisica">Persona Física</SelectItem>
                            <SelectItem value="persona_moral">Persona Moral</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div>
                      <Label>Descuento (%)</Label>
                      <Input
                        type="number" step="0.1" min="0" max="100"
                        value={row.discount_pct}
                        onChange={(e) => updateAt(setDiscounts, idx, { discount_pct: parseFloat(e.target.value || "0") })}
                      />
                    </div>
                    <div className="flex items-center gap-3 pt-6">
                      <Switch checked={row.active} onCheckedChange={(v) => updateAt(setDiscounts, idx, { active: v })} />
                      <span className="text-sm">{row.active ? "Activo" : "Inactivo"}</span>
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <Button size="sm" variant="ghost" onClick={() => removeDiscount(row.id)}><Trash2 className="h-4 w-4 mr-1" />Eliminar</Button>
                    <Button size="sm" onClick={() => saveDiscount(row)} disabled={savingId === row.id}>
                      {savingId === row.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Guardar
                    </Button>
                  </div>
                </Card>
              ))}
            </TabsContent>

            {/* COMMISSIONS */}
            <TabsContent value="commissions" className="space-y-3 mt-4">
              <p className="text-sm text-muted-foreground">
                Ajusta el % de comisión que LIBRA retiene por cada proveedor. Cada cambio queda registrado en la bitácora con fecha, usuario y nota.
              </p>
              {providers.map((p, idx) => (
                <CommissionRow
                  key={p.id}
                  provider={p}
                  saving={savingId === p.id}
                  onChange={(pct) => updateAt(setProviders, idx, { commission_pct: pct })}
                  onSave={(note) => saveCommission(p, note)}
                />
              ))}
            </TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
}

function updateAt<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, idx: number, patch: Partial<T>) {
  setter((arr) => arr.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
}

function CommissionRow({
  provider, saving, onChange, onSave,
}: { provider: Provider; saving: boolean; onChange: (pct: number) => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-semibold">{provider.business_name}</p>
          <p className="text-xs text-muted-foreground capitalize">{provider.type} · {provider.status}</p>
        </div>
        <span className="text-2xl font-bold tabular-nums">{provider.commission_pct.toFixed(1)}%</span>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <Label>Comisión (%)</Label>
          <Input
            type="number" step="0.1" min="0" max="100"
            value={provider.commission_pct}
            onChange={(e) => onChange(parseFloat(e.target.value || "0"))}
          />
        </div>
        <div className="sm:col-span-2">
          <Label>Nota / razón del cambio *</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Negociación específica…" />
        </div>
      </div>
      <div className="flex justify-between items-center">
        <CommissionHistoryDialog providerId={provider.id} providerName={provider.business_name} />
        <Button size="sm" onClick={() => { onSave(note); if (note.trim()) setNote(""); }} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}Guardar
        </Button>
      </div>
    </Card>
  );
}

function CommissionHistoryDialog({ providerId, providerName }: { providerId: string; providerName: string }) {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<CommissionLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("provider_commissions")
        .select("*")
        .eq("provider_id", providerId)
        .order("created_at", { ascending: false });
      if (error) {
        showError("Cargar bitácora", error);
        setLoading(false);
        return;
      }
      const userIds = Array.from(new Set((data ?? []).map((l: any) => l.created_by).filter(Boolean)));
      let nameMap: Record<string, string> = {};
      if (userIds.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", userIds);
        (profs ?? []).forEach((p: any) => { nameMap[p.id] = p.full_name ?? p.id; });
      }
      setLogs((data ?? []).map((l: any) => ({ ...l, created_by_name: l.created_by ? (nameMap[l.created_by] ?? l.created_by) : null })));
      setLoading(false);
    })();
  }, [open, providerId]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost"><History className="h-4 w-4 mr-1" />Bitácora</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Historial de comisión · {providerName}</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground py-6"><Loader2 className="h-4 w-4 animate-spin" />Cargando…</div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Sin cambios registrados.</p>
        ) : (
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {logs.map((l) => (
              <Card key={l.id} className="p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold tabular-nums">{Number(l.commission_pct).toFixed(1)}%</span>
                  <span className="text-xs text-muted-foreground">{format(new Date(l.created_at), "dd MMM yyyy HH:mm")}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Por: {l.created_by_name ?? "—"}</p>
                {l.note && <p className="mt-1">{l.note}</p>}
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
