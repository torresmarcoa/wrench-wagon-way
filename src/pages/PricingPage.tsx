import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageMeta } from "@/components/PageMeta";
import { useAuth } from "@/contexts/AuthContext";
import { listPlans, useMembership, type PlanRow } from "@/hooks/use-membership";
import { MembershipCheckout } from "@/components/MembershipCheckout";
import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment } from "@/lib/stripe";
import { toast } from "sonner";

interface Props {
  audience: "cliente" | "proveedor";
}

const fmtMXN = (c: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(c / 100);

export default function PricingPage({ audience }: Props) {
  const { user } = useAuth();
  const nav = useNavigate();
  const { membership, plan: currentPlan, isActive, refetch } = useMembership();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutPrice, setCheckoutPrice] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);

  useEffect(() => {
    listPlans(audience).then((p) => { setPlans(p); setLoading(false); });
  }, [audience]);

  const onSubscribe = (priceId: string) => {
    if (!user) { nav("/auth"); return; }
    setCheckoutPrice(priceId);
  };

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: { returnUrl: window.location.href, environment: getStripeEnvironment() },
      });
      if (error || !data?.url) throw new Error(error?.message || "No se pudo abrir el portal");
      window.open(data.url, "_blank");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPortalLoading(false);
    }
  };

  const title = audience === "cliente" ? "Membresías para clientes" : "Planes para proveedores";

  return (
    <>
      <PageMeta title={`${title} · Libra`} description="Elige tu plan y desbloquea beneficios." />
      <div className="min-h-screen bg-background pb-24">
        <div className="mx-auto max-w-5xl px-4 py-8">
          <header className="text-center space-y-2 mb-8">
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
            <p className="text-muted-foreground">
              {audience === "cliente"
                ? "Soporte prioritario, descuentos y asistencias incluidas."
                : "Reduce tu comisión y crece más rápido."}
            </p>
          </header>

          {isActive && currentPlan?.audience === audience && (
            <Card className="mb-6 p-4 flex items-center justify-between bg-primary/5 border-primary/30">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-medium">Tu plan: {currentPlan.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {membership?.cancel_at_period_end
                      ? `Acceso hasta ${membership.current_period_end ? new Date(membership.current_period_end).toLocaleDateString("es-MX") : "fin de periodo"}`
                      : "Activo y al día"}
                  </div>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={openPortal} disabled={portalLoading}>
                {portalLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Gestionar"}
              </Button>
            </Card>
          )}

          {loading ? (
            <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {plans.map((p) => {
                const isCurrent = isActive && currentPlan?.id === p.id;
                return (
                  <Card key={p.id} className={`p-6 flex flex-col ${p.tier >= 2 ? "border-primary/40 shadow-md" : ""}`}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-bold">{p.name}</h2>
                      {p.tier >= 2 && <Badge variant="default">Recomendado</Badge>}
                    </div>
                    <div className="mt-2 mb-4">
                      <span className="text-3xl font-bold">{fmtMXN(p.price_cents)}</span>
                      <span className="text-muted-foreground text-sm"> /mes</span>
                    </div>
                    <ul className="space-y-2 text-sm flex-1">
                      {(p.benefits ?? []).map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-6 w-full"
                      variant={p.tier >= 2 ? "default" : "outline"}
                      onClick={() => onSubscribe(p.stripe_price_id)}
                      disabled={isCurrent}
                    >
                      {isCurrent ? "Plan actual" : isActive ? "Cambiar a este plan" : "Suscribirme"}
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!checkoutPrice} onOpenChange={(o) => !o && setCheckoutPrice(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>Finalizar suscripción</DialogTitle>
          </DialogHeader>
          {checkoutPrice && (
            <div className="p-4">
              <MembershipCheckout
                priceId={checkoutPrice}
                returnUrl={`${window.location.origin}/membership/return?session_id={CHECKOUT_SESSION_ID}`}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
