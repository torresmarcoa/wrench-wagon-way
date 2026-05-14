import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2 } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";

export default function CheckoutReturn() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const requestId = params.get("request_id");

  useEffect(() => {
    const t = setTimeout(() => {
      if (requestId) nav(`/request/${requestId}/asignado`, { replace: true });
      else nav("/", { replace: true });
    }, 1800);
    return () => clearTimeout(t);
  }, [requestId, nav]);

  return (
    <>
      <PageMeta title="Pago confirmado · Libra" description="Tu solicitud ha sido confirmada." />
      <div className="min-h-screen grid place-items-center bg-background p-6">
        <div className="text-center space-y-4 max-w-sm">
          <div className="mx-auto h-16 w-16 rounded-full bg-success/10 grid place-items-center">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
          <h1 className="text-2xl font-bold">¡Pago confirmado!</h1>
          <p className="text-sm text-muted-foreground">
            Hemos cobrado la primera etapa de tu servicio. Te llevamos a seguir el proceso…
          </p>
          <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
        </div>
      </div>
    </>
  );
}
