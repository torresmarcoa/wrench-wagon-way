import { Link } from "react-router-dom";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, XCircle, LifeBuoy } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  variant: "suspended" | "rejected";
  reason?: string | null;
}

const COPY = {
  suspended: {
    title: "Cuenta suspendida",
    body: "Tu cuenta de proveedor fue suspendida temporalmente. No puedes recibir solicitudes hasta que un administrador la reactive.",
    Icon: ShieldAlert,
    tone: "warn" as const,
  },
  rejected: {
    title: "Solicitud rechazada",
    body: "Tu cuenta de proveedor no fue aprobada. Contacta a soporte para conocer los motivos y revisar tu información.",
    Icon: XCircle,
    tone: "danger" as const,
  },
};

export function ProviderBlocked({ variant, reason }: Props) {
  const { title, body, Icon, tone } = COPY[variant];
  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader />
      <main className="container max-w-md py-8 space-y-4">
        <Card className={cn(
          "p-6 space-y-3 text-center border",
          tone === "danger" ? "border-destructive/40 bg-destructive/5" : "border-warning/40 bg-warning/5"
        )}>
          <div className={cn(
            "mx-auto h-16 w-16 rounded-2xl grid place-items-center",
            tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"
          )}>
            <Icon className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">{body}</p>
          {reason && (
            <div className="mt-2 text-left text-xs rounded-md border bg-background/60 p-3">
              <p className="font-semibold mb-1">Motivo:</p>
              <p className="text-muted-foreground">{reason}</p>
            </div>
          )}
        </Card>

        <Button asChild className="w-full" size="lg">
          <Link to="/ayuda">
            <LifeBuoy className="h-4 w-4 mr-2" />
            Contactar soporte
          </Link>
        </Button>

        <Button asChild variant="ghost" className="w-full">
          <Link to="/">Volver al inicio</Link>
        </Button>
      </main>
    </div>
  );
}

export default ProviderBlocked;
