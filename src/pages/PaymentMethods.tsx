import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getStripeEnvironment } from "@/lib/stripe";
import { CreditCard, Plus, Banknote, Trash2, Loader2, Check } from "lucide-react";
import { toast } from "sonner";

interface PaymentMethodRow {
  id: string;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  is_default: boolean;
  stripe_payment_method_id: string;
}

function brandLabel(brand: string | null) {
  if (!brand) return "Tarjeta";
  const b = brand.toLowerCase();
  if (b === "visa") return "Visa";
  if (b === "mastercard") return "Mastercard";
  if (b === "amex") return "American Express";
  return brand.charAt(0).toUpperCase() + brand.slice(1);
}

export default function PaymentMethods() {
  const { user } = useAuth();
  const [methods, setMethods] = useState<PaymentMethodRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("payment_methods")
      .select("*")
      .eq("user_id", user.id)
      .eq("environment", getStripeEnvironment())
      .order("is_default", { ascending: false });
    setMethods((data ?? []) as any);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const openPortal = async () => {
    setOpening(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: { returnUrl: window.location.href, environment: getStripeEnvironment() },
      });
      if (error || !data?.url) throw new Error(error?.message ?? "No se pudo abrir el portal");
      window.location.href = data.url;
    } catch (e: any) {
      toast.error(e.message ?? "Necesitas un plan activo para gestionar tarjetas");
    } finally {
      setOpening(false);
    }
  };

  const remove = async (id: string) => {
    const prev = methods;
    setMethods((m) => m.filter((x) => x.id !== id));
    const { error } = await supabase.from("payment_methods").delete().eq("id", id);
    if (error) { setMethods(prev); toast.error("No se pudo eliminar"); }
    else toast.success("Método eliminado");
  };

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back="/perfil" title="Métodos de Pago" />
      <main className="container max-w-2xl py-6 space-y-4">
        <div>
          <h1 className="font-bold text-xl">Métodos de Pago</h1>
          <p className="text-sm text-muted-foreground">Gestiona tus formas de pago</p>
        </div>

        <Button
          onClick={openPortal}
          disabled={opening}
          className="w-full justify-center rounded-2xl h-12 bg-accent-electric text-white hover:bg-accent-electric/90"
        >
          {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Agregar método de pago
        </Button>

        <div className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden divide-y divide-border/40">
          {/* Cash option, always available */}
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="h-10 w-10 rounded-xl bg-success/10 grid place-items-center shrink-0">
              <Banknote className="h-5 w-5 text-success" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">Efectivo</p>
              <p className="text-[11px] text-muted-foreground">Paga al finalizar el servicio</p>
            </div>
            <Badge variant="outline" className="text-[10px]">Disponible</Badge>
          </div>

          {loading ? (
            <div className="p-6 grid place-items-center text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : methods.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Aún no tienes tarjetas guardadas.
            </div>
          ) : (
            methods.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3.5">
                <div className="h-10 w-10 rounded-xl bg-accent-electric/10 grid place-items-center shrink-0">
                  <CreditCard className="h-5 w-5 text-accent-electric" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm">{brandLabel(m.brand)} ····{m.last4 ?? "0000"}</p>
                    {m.is_default && (
                      <Badge className="gap-1 bg-success text-white hover:bg-success border-0 text-[10px]">
                        <Check className="h-3 w-3" /> Predeterminado
                      </Badge>
                    )}
                  </div>
                  {m.exp_month && m.exp_year && (
                    <p className="text-[11px] text-muted-foreground">
                      Expira {String(m.exp_month).padStart(2, "0")}/{String(m.exp_year).slice(-2)}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => remove(m.id)}
                  aria-label="Eliminar"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        <p className="text-[11px] text-muted-foreground text-center px-4">
          Tus tarjetas se procesan de forma segura. Para cambiar el método predeterminado abre "Agregar método de pago".
        </p>
      </main>
      <BottomNav />
    </div>
  );
}
