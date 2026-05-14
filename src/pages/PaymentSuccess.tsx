import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Download, Share2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageMeta } from "@/components/PageMeta";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/stripe";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";

type Info = {
  amount_cents: number;
  currency: string;
  service_type: string;
  provider_name: string | null;
  txn: string;
  card_last4: string | null;
  paid_at: string;
};

export default function PaymentSuccess() {
  const { requestId } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [info, setInfo] = useState<Info | null>(null);
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (!requestId) return;
    (async () => {
      const { data: req } = await supabase
        .from("service_requests")
        .select("id, service_type, final_price, quoted_price, completed_at, created_at, providers(business_name), payments(amount_cents, currency, payment_method)")
        .eq("id", requestId)
        .maybeSingle();
      if (!req) return;
      const pay: any = Array.isArray(req.payments) ? req.payments[0] : req.payments;
      const prov: any = req.providers;
      setInfo({
        amount_cents: pay?.amount_cents ?? Math.round(Number(req.final_price ?? req.quoted_price ?? 0) * 100),
        currency: pay?.currency ?? "MXN",
        service_type: req.service_type,
        provider_name: prov?.business_name ?? null,
        txn: `TXN-${req.id.slice(0, 8).toUpperCase()}`,
        card_last4: null,
        paid_at: req.completed_at ?? req.created_at,
      });
    })();
  }, [requestId]);

  useEffect(() => {
    if (countdown <= 0) {
      nav(`/calificar/${requestId}`, { replace: true });
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, nav, requestId]);

  return (
    <>
      <PageMeta title="¡Pago Exitoso! · Libra" description="Pago procesado correctamente" />
      <div className="min-h-screen flex flex-col bg-background">
        {/* Hero */}
        <header className="bg-primary text-primary-foreground px-5 pt-6 pb-10 rounded-b-3xl relative">
          <button onClick={() => nav("/")} aria-label="Volver" className="absolute left-4 top-4 p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex flex-col items-center text-center pt-6">
            <div className="h-20 w-20 rounded-full bg-success grid place-items-center shadow-lg">
              <CheckCircle2 className="h-12 w-12 text-success-foreground" />
            </div>
            <h1 className="text-3xl font-extrabold mt-4">¡Pago Exitoso!</h1>
            <p className="text-sm opacity-90 mt-1">Tu pago ha sido procesado correctamente</p>
            <div className="mt-3 px-3 py-1 rounded-full bg-white/15 text-xs">
              Redirigiendo en {countdown}s
            </div>
          </div>
        </header>

        {/* Receipt */}
        <main className="flex-1 px-5 -mt-6 space-y-4 pb-8">
          <Card className="p-5 shadow-md">
            <p className="text-xs uppercase tracking-wide text-muted-foreground text-center">Monto pagado</p>
            <p className="text-4xl font-extrabold text-center tabular-nums mt-1">
              {info ? formatMoney(info.amount_cents, info.currency) : <Loader2 className="h-6 w-6 animate-spin mx-auto" />}
            </p>
            <div className="border-t mt-4 pt-4 space-y-2 text-sm">
              <Row label="Fecha" value={info ? format(new Date(info.paid_at), "d MMM yyyy, HH:mm", { locale: es }) : "—"} />
              <Row label="ID de transacción" value={info?.txn ?? "—"} />
              <Row label="Método de pago" value={info?.card_last4 ? `Visa •••• ${info.card_last4}` : "Tarjeta"} />
              <Row label="Servicio" value={labelService(info?.service_type)} highlight />
              <Row label="Proveedor" value={info?.provider_name ?? "Asignación pendiente"} />
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => toast.info("Recibo enviado por email")}>
              <Download className="h-4 w-4 mr-2" />Recibo
            </Button>
            <Button variant="outline" onClick={() => navigator.share?.({ title: "Recibo Libra", text: info?.txn }).catch(() => toast.info("Compartir no disponible"))}>
              <Share2 className="h-4 w-4 mr-2" />Compartir
            </Button>
          </div>

          <div className="rounded-lg bg-success-soft border border-success/20 p-3 text-sm text-success-foreground/90 text-center">
            <span className="text-success font-medium">✓</span> Recibirás un correo con los detalles de tu pago
          </div>

          <Button
            size="lg"
            className="w-full bg-svc-towing hover:bg-svc-towing/90 text-white font-semibold"
            onClick={() => nav(`/calificar/${requestId}`)}
          >
            Calificar Servicio
          </Button>
        </main>
      </div>
    </>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={highlight ? "font-semibold text-primary" : "font-medium"}>{value}</span>
    </div>
  );
}

function labelService(type?: string) {
  switch (type) {
    case "librador": return "Librador";
    case "grua": return "Grúa";
    case "ambulancia": return "Ambulancia";
    default: return type ?? "—";
  }
}
