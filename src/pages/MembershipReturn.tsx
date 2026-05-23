import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";
import { useMembership } from "@/hooks/use-membership";

export default function MembershipReturn() {
  const nav = useNavigate();
  const { refetch, isActive, plan } = useMembership();
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      refetch();
      setTries((n) => n + 1);
    }, 1500);
    return () => clearInterval(t);
  }, [refetch]);

  useEffect(() => {
    if (isActive || tries > 6) {
      const to = setTimeout(() => {
        if (plan?.audience === "proveedor") nav("/proveedor", { replace: true });
        else nav("/", { replace: true });
      }, 1200);
      return () => clearTimeout(to);
    }
  }, [isActive, tries, plan, nav]);

  return (
    <>
      <PageMeta title="Membresía activa · Libra" description="Tu membresía está activa." />
      <div className="min-h-screen grid place-items-center bg-background p-6">
        <div className="text-center space-y-4 max-w-sm">
          <div className="mx-auto h-16 w-16 rounded-full bg-success/10 grid place-items-center">
            {isActive ? <CheckCircle2 className="h-10 w-10 text-success" /> : <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />}
          </div>
          <h1 className="text-2xl font-bold">{isActive ? "¡Membresía activa!" : "Procesando…"}</h1>
          <p className="text-sm text-muted-foreground">
            {isActive ? "Tus beneficios ya están disponibles. Te llevamos a tu inicio…" : "Estamos confirmando tu pago con Stripe."}
          </p>
        </div>
      </div>
    </>
  );
}
