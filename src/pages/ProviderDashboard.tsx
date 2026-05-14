import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { SERVICES, REQUEST_STATUS_LABEL, triggerEventForStatus } from "@/lib/services";
import { getStripeEnvironment } from "@/lib/stripe";
import { toast } from "sonner";
import { MapPin, Clock, Image as ImageIcon } from "lucide-react";
import { Link } from "react-router-dom";

export default function ProviderDashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [provider, setProvider] = useState<any>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [stagesByPayment, setStagesByPayment] = useState<Record<string, any[]>>({});
  const [biz, setBiz] = useState({ business_name: "", type: "librador", base_fee: "350", per_km_fee: "0" });

  useEffect(() => {
    if (!user) return;
    load();
    const ch = supabase.channel("provider-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "payment_stages" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  async function load() {
    const { data: p } = await supabase.from("providers").select("*").eq("user_id", user!.id).maybeSingle();
    setProvider(p);
    if (p) {
      const { data: r } = await supabase.from("service_requests").select("*")
        .or(`status.eq.pending,provider_id.eq.${p.id}`)
        .not("status", "in", "(completed,cancelled)")
        .order("created_at", { ascending: false });
      setRequests(r ?? []);
      const paymentIds = (r ?? []).map((x) => x.payment_id).filter(Boolean) as string[];
      if (paymentIds.length) {
        const { data: stages } = await supabase
          .from("payment_stages")
          .select("*")
          .in("payment_id", paymentIds)
          .order("stage_number");
        const map: Record<string, any[]> = {};
        (stages ?? []).forEach((s) => {
          (map[s.payment_id] ??= []).push(s);
        });
        setStagesByPayment(map);
      } else {
        setStagesByPayment({});
      }
    }
  }

  async function register() {
    const { error } = await supabase.from("providers").insert({
      user_id: user!.id,
      business_name: biz.business_name,
      type: biz.type as any,
      base_fee: parseFloat(biz.base_fee),
      per_km_fee: parseFloat(biz.per_km_fee),
      status: "pending",
    });
    if (error) return toast.error(error.message);
    toast.success("Registro enviado. Espera aprobación del admin.");
    load();
  }

  async function toggleOnline(v: boolean) {
    await supabase.from("providers").update({ is_online: v }).eq("id", provider.id);
    setProvider({ ...provider, is_online: v });
  }

  async function accept(reqId: string) {
    const { error } = await supabase.from("service_requests").update({
      provider_id: provider.id, status: "accepted", accepted_at: new Date().toISOString(),
    }).eq("id", reqId).eq("status", "pending");
    if (error) return toast.error(error.message);
    toast.success("Solicitud aceptada");
  }

  async function updateStatus(reqId: string, status: string, paymentId: string | null) {
    const patch: any = { status };
    if (status === "completed") patch.completed_at = new Date().toISOString();
    const { error } = await supabase.from("service_requests").update(patch).eq("id", reqId);
    if (error) return toast.error(error.message);

    // Auto-capture matching stage if there's a payment_id and the status maps to a trigger.
    const trigger = triggerEventForStatus(status);
    if (paymentId && trigger) {
      await captureStage(paymentId, trigger, { silent: true });
    }
  }

  async function captureStage(paymentId: string, triggerEvent: string, opts?: { silent?: boolean }) {
    const tid = opts?.silent ? null : toast.loading(`Cobrando etapa: ${triggerEvent}…`);
    try {
      const { data, error } = await supabase.functions.invoke("capture-payment-stage", {
        body: { paymentId, triggerEvent, environment: getStripeEnvironment() },
      });
      if (error || data?.error) {
        if (tid) toast.error(`No se pudo cobrar (${triggerEvent}): ${error?.message ?? data?.error}`, { id: tid });
        return;
      }
      if (data?.skipped) {
        if (tid) toast.dismiss(tid);
        return; // No stage configured for this trigger (e.g. persona_fisica)
      }
      if (tid) toast.success(`Etapa cobrada (${data.status ?? "ok"})`, { id: tid });
      else toast.success(`Etapa cobrada autom. (${triggerEvent})`);
      load();
    } catch (e: any) {
      if (tid) toast.error(e.message ?? "Error en cobro", { id: tid });
    }
  }

  if (!provider) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader back={false} />
        <main className="container max-w-md py-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl font-bold">Registra tu negocio</h2>
            <div><Label>Nombre del negocio</Label><Input value={biz.business_name} onChange={(e) => setBiz({ ...biz, business_name: e.target.value })} /></div>
            <div><Label>Tipo de servicio</Label>
              <Select value={biz.type} onValueChange={(v) => setBiz({ ...biz, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{SERVICES.map(s => <SelectItem key={s.type} value={s.type}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Banderazo ($)</Label><Input type="number" value={biz.base_fee} onChange={(e) => setBiz({ ...biz, base_fee: e.target.value })} /></div>
              <div><Label>Por km ($)</Label><Input type="number" value={biz.per_km_fee} onChange={(e) => setBiz({ ...biz, per_km_fee: e.target.value })} /></div>
            </div>
            <Button className="w-full" onClick={register} disabled={!biz.business_name}>Enviar registro</Button>
          </Card>
        </main>
      </div>
    );
  }

  if (provider.status !== "approved") {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader back={false} />
        <main className="container max-w-md py-12 text-center">
          <Card className="p-8">
            <Clock className="h-12 w-12 mx-auto text-warning mb-4" />
            <h2 className="text-xl font-bold mb-2">Cuenta {provider.status === "pending" ? "en revisión" : provider.status}</h2>
            <p className="text-muted-foreground">El equipo LIBRA está validando tu información.</p>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader back={false} />
      <main className="container max-w-2xl py-6 space-y-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="font-semibold">{provider.business_name}</p>
            <p className="text-xs text-muted-foreground">⭐ {provider.rating} • {provider.total_jobs} servicios</p>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="online" className="text-sm">{provider.is_online ? "En línea" : "Offline"}</Label>
            <Switch id="online" checked={provider.is_online} onCheckedChange={toggleOnline} />
          </div>
        </Card>

        <Button asChild variant="outline" className="w-full">
          <Link to="/proveedor/evidencia"><ImageIcon className="h-4 w-4 mr-2" />Evidencia de mis servicios</Link>
        </Button>

        <h3 className="font-semibold pt-2">Solicitudes</h3>
        {requests.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No hay solicitudes en este momento.</p>}
        {requests.map((r) => {
          const isMine = r.provider_id === provider.id;
          return (
            <Card key={r.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-bold capitalize">{r.service_type}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{r.origin_address}</p>
                </div>
                <span className="text-xs px-2 py-1 rounded-full bg-accent">{REQUEST_STATUS_LABEL[r.status]}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>${r.quoted_price ?? 0} MXN</span>
                <span className="text-muted-foreground">{r.estimated_distance_km ?? 0} km</span>
              </div>
              {!isMine && r.status === "pending" && (
                <Button className="w-full" onClick={() => accept(r.id)}>Aceptar</Button>
              )}
              {isMine && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {r.status === "accepted" && <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "enroute", r.payment_id)}>En camino</Button>}
                    {r.status === "enroute" && <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "arrived", r.payment_id)}>Llegué (cobra etapa)</Button>}
                    {r.status === "arrived" && <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "in_progress", r.payment_id)}>Iniciar (cobra etapa)</Button>}
                    {r.status === "in_progress" && <Button size="sm" onClick={() => updateStatus(r.id, "completed", r.payment_id)}>Completar (cobra etapa)</Button>}
                    <Button size="sm" variant="ghost" onClick={() => nav(`/request/${r.id}`)}>Detalle</Button>
                  </div>
                  {r.payment_id && stagesByPayment[r.payment_id]?.length > 0 && (
                    <div className="pt-2 border-t space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">Etapas de cobro</p>
                      {stagesByPayment[r.payment_id].map((s) => {
                        const statusColor =
                          s.status === "succeeded" ? "bg-success/15 text-success" :
                          s.status === "failed" ? "bg-destructive/15 text-destructive" :
                          s.status === "processing" ? "bg-warning/15 text-warning" :
                          "bg-muted text-muted-foreground";
                        const statusLabel =
                          s.status === "succeeded" ? "Cobrado" :
                          s.status === "failed" ? "Falló" :
                          s.status === "processing" ? "Procesando" : "Pendiente";
                        const canCapture = s.status === "pending" && s.trigger_event && s.trigger_event !== "service_confirmed";
                        return (
                          <div key={s.id} className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{s.stage_number}. {s.stage_label}</p>
                              <p className="text-muted-foreground">${(s.amount_cents/100).toFixed(2)} MXN {s.failure_reason ? `• ${s.failure_reason}` : ""}</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full ${statusColor}`}>{statusLabel}</span>
                            {canCapture && (
                              <Button size="sm" variant="secondary" className="h-7" onClick={() => captureStage(r.payment_id, s.trigger_event)}>Cobrar</Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </main>
    </div>
  );
}
