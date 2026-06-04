import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getStripeEnvironment } from "@/lib/stripe";
import { CreditCard, Plus, Banknote, Trash2, Loader2, Check, RefreshCw, AlertCircle } from "lucide-react";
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

type AddState = "idle" | "checking" | "opening" | "error";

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
  const env = getStripeEnvironment();
  const [methods, setMethods] = useState<PaymentMethodRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addState, setAddState] = useState<AddState>("idle");
  const [addError, setAddError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PaymentMethodRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLocal = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("payment_methods").select("*")
      .eq("user_id", user.id).eq("environment", env)
      .order("is_default", { ascending: false });
    if (error) throw error;
    setMethods((data ?? []) as any);
  };

  const syncFromStripe = async () => {
    setSyncing(true);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke("sync-payment-methods", {
        body: { environment: env },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      await loadLocal();
    } catch (e: any) {
      setError(e?.message ?? "No pudimos sincronizar tus tarjetas");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      try { await loadLocal(); } catch (e: any) { setError(e?.message ?? "Error al cargar"); }
      setLoading(false);
      // Sync silently in the background
      syncFromStripe();
    })();
    // realtime
    const ch = supabase
      .channel(`pm:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "payment_methods", filter: `user_id=eq.${user.id}` }, () => loadLocal())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const openPortal = async () => {
    setAddState("checking");
    setAddError(null);
    try {
      setAddState("opening");
      const { data, error } = await supabase.functions.invoke("create-portal-session", {
        body: { returnUrl: window.location.href, environment: env },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      if (!data?.url) throw new Error("No se pudo abrir el portal de pagos");
      window.location.href = data.url;
    } catch (e: any) {
      const msg = e?.message?.includes("404") || /no customer/i.test(e?.message ?? "")
        ? "Necesitas un plan activo o un pago previo para gestionar tarjetas."
        : e?.message ?? "No se pudo abrir el portal de pagos";
      setAddState("error");
      setAddError(msg);
      toast.error(msg);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    const target = pendingDelete;
    const prev = methods;
    setMethods((m) => m.filter((x) => x.id !== target.id));
    try {
      const { data, error } = await supabase.functions.invoke("detach-payment-method", {
        body: { environment: env, paymentMethodId: target.stripe_payment_method_id },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success("Tarjeta eliminada");
      setPendingDelete(null);
    } catch (e: any) {
      setMethods(prev);
      toast.error(e?.message ?? "No se pudo eliminar la tarjeta");
    } finally {
      setDeleting(false);
    }
  };

  const addBtnLabel =
    addState === "checking" ? "Verificando..." :
    addState === "opening" ? "Abriendo portal..." :
    "Agregar método de pago";
  const addBtnDisabled = addState === "checking" || addState === "opening";

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back="/perfil" title="Métodos de Pago" />
      <main className="container max-w-2xl py-6 space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-bold text-xl">Métodos de Pago</h1>
            <p className="text-sm text-muted-foreground">Gestiona tus formas de pago</p>
          </div>
          <Button
            variant="ghost" size="icon"
            className="rounded-full shrink-0"
            onClick={syncFromStripe}
            disabled={syncing}
            aria-label="Actualizar"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          </Button>
        </div>

        <Button
          onClick={openPortal}
          disabled={addBtnDisabled}
          className="w-full justify-center rounded-2xl h-12 bg-accent-electric text-white hover:bg-accent-electric/90 disabled:opacity-70"
        >
          {addBtnDisabled ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {addBtnLabel}
        </Button>

        {addState === "error" && addError && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[12.5px] text-destructive">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">No se pudo abrir el portal</p>
              <p className="opacity-90">{addError}</p>
            </div>
            <button onClick={openPortal} className="font-semibold underline shrink-0">Reintentar</button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/5 p-3 text-[12.5px] text-warning-foreground">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
            <div className="flex-1"><p>{error}</p></div>
            <button onClick={syncFromStripe} className="font-semibold underline shrink-0">Reintentar</button>
          </div>
        )}

        <div className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden divide-y divide-border/40">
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
              {syncing ? "Sincronizando tarjetas..." : "Aún no tienes tarjetas guardadas."}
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
                  variant="ghost" size="icon"
                  className="rounded-full text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => setPendingDelete(m)}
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

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar tarjeta?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete && (
                <>Se desvinculará {brandLabel(pendingDelete.brand)} ····{pendingDelete.last4 ?? "0000"} de tu cuenta. Podrás agregarla nuevamente cuando quieras.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); confirmDelete(); }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
