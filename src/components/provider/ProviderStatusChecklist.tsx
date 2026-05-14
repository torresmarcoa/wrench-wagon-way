import { Link } from "react-router-dom";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Clock, ShieldAlert, AlertCircle, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Step = { label: string; done: boolean; pending?: boolean };

interface Props {
  provider: {
    business_name?: string | null;
    license_url?: string | null;
    ine_url?: string | null;
    status: string;
  };
  servicesCount: number;
}

export function ProviderStatusChecklist({ provider, servicesCount }: Props) {
  const isSuspended = provider.status === "suspended";
  const docsOk = !!provider.license_url && !!provider.ine_url;

  const steps: Step[] = [
    { label: "Datos del negocio", done: !!provider.business_name },
    { label: "Servicios seleccionados", done: servicesCount > 0 },
    { label: "Documentos subidos", done: docsOk },
    { label: "Aprobación del administrador", done: provider.status === "approved", pending: docsOk && !isSuspended },
  ];

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader />
      <main className="container max-w-md py-6 space-y-4">
        <Card className={cn("p-6 space-y-1 text-center", isSuspended ? "border-destructive/40 bg-destructive/5" : "")}>
          <div className={cn(
            "mx-auto h-14 w-14 rounded-2xl grid place-items-center",
            isSuspended ? "bg-destructive/10" : "bg-warning/10"
          )}>
            {isSuspended ? (
              <ShieldAlert className="h-7 w-7 text-destructive" />
            ) : (
              <Clock className="h-7 w-7 text-warning" />
            )}
          </div>
          <h1 className="text-xl font-bold mt-2">
            {isSuspended ? "Cuenta suspendida" : "Cuenta en revisión"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isSuspended
              ? "Tu cuenta de proveedor fue suspendida. Contacta a soporte para más información."
              : "Revisamos tu información en menos de 24 horas. Te avisaremos en cuanto sea aprobada."}
          </p>
        </Card>

        <Card className="p-4 space-y-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Progreso</p>
          <ul className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className={cn(
                  "h-7 w-7 rounded-full grid place-items-center shrink-0",
                  s.done ? "bg-success/15 text-success"
                    : s.pending ? "bg-warning/15 text-warning"
                    : "bg-muted text-muted-foreground"
                )}>
                  {s.done ? <Check className="h-4 w-4" strokeWidth={3} /> :
                   s.pending ? <Clock className="h-4 w-4" /> :
                   <AlertCircle className="h-4 w-4" />}
                </span>
                <span className={cn("text-sm flex-1", s.done && "text-foreground", !s.done && "text-muted-foreground")}>
                  {s.label}
                </span>
              </li>
            ))}
          </ul>

          <Button asChild className="w-full mt-2" variant={docsOk && !isSuspended ? "outline" : "default"}>
            <Link to="/proveedor/registro">
              {isSuspended
                ? "Reenviar documentos"
                : docsOk
                ? "Editar registro"
                : "Completar documentos"}
              <ArrowRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
        </Card>

        {isSuspended && (
          <Button asChild variant="outline" className="w-full">
            <Link to="/ayuda">Contactar soporte</Link>
          </Button>
        )}
      </main>
    </div>
  );
}
