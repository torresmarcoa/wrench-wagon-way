import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Clock, ShieldAlert } from "lucide-react";

export function ProviderPendingScreen({ status }: { status: string }) {
  const isSuspended = status === "suspended";
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="container max-w-md py-12 text-center">
        <Card className="p-8 space-y-3">
          {isSuspended ? (
            <ShieldAlert className="h-12 w-12 mx-auto text-destructive" />
          ) : (
            <Clock className="h-12 w-12 mx-auto text-warning" />
          )}
          <h2 className="text-xl font-bold">
            {isSuspended ? "Cuenta suspendida" : "Cuenta en revisión"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isSuspended
              ? "Tu cuenta de proveedor fue suspendida. Contacta al equipo LIBRA para más información."
              : "El equipo LIBRA está validando tu información. Te avisaremos en cuanto sea aprobada."}
          </p>
        </Card>
      </main>
    </div>
  );
}
