import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SERVICES, type ServiceType } from "@/lib/services";
import { ServicesPicker } from "@/components/provider/ServicesPicker";
import { toast } from "sonner";
import { Loader2, ShieldCheck } from "lucide-react";

export function ProviderRegisterForm() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [baseFee, setBaseFee] = useState("350");
  const [perKm, setPerKm] = useState("0");
  const [radius, setRadius] = useState("10");
  const [services, setServices] = useState<Set<ServiceType>>(new Set(["librador"]));

  function toggle(t: ServiceType, next: boolean) {
    setServices((prev) => {
      const n = new Set(prev);
      if (next) n.add(t);
      else n.delete(t);
      return n;
    });
  }

  async function submit() {
    if (!user) return;
    if (!businessName.trim()) return toast.error("Pon el nombre de tu negocio");
    if (services.size === 0) return toast.error("Selecciona al menos un servicio");
    setBusy(true);
    try {
      const primary = Array.from(services)[0];
      const def = SERVICES.find((s) => s.type === primary);
      const { data: provider, error } = await supabase
        .from("providers")
        .insert({
          user_id: user.id,
          business_name: businessName.trim(),
          type: primary as any,
          base_fee: parseFloat(baseFee || String(def?.baseFee ?? 0)),
          per_km_fee: parseFloat(perKm || String(def?.perKm ?? 0)),
          coverage_radius_km: parseFloat(radius || "10"),
          status: "pending",
        })
        .select("id")
        .single();
      if (error) throw error;
      if (provider?.id && services.size > 0) {
        await supabase.from("provider_services").insert(
          Array.from(services).map((service_type) => ({
            provider_id: provider.id,
            service_type,
            active: true,
          }))
        );
      }
      toast.success("Registro enviado. El equipo LIBRA revisará tu cuenta.");
      // Reload to surface pending screen
      window.location.reload();
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo enviar el registro");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="container max-w-md py-6 space-y-4">
        <div className="text-center space-y-1">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 grid place-items-center">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold">Únete como proveedor</h1>
          <p className="text-sm text-muted-foreground">
            Regístrate, define tus servicios y zona, y empieza a recibir solicitudes.
          </p>
        </div>

        <Card className="p-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="biz">Nombre del negocio</Label>
            <Input
              id="biz"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Ej. Grúas Hernández"
            />
          </div>

          <div>
            <Label className="mb-2 block">Servicios que ofreces</Label>
            <ServicesPicker active={services} onToggle={toggle} busy={busy} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="base">Banderazo ($)</Label>
              <Input id="base" type="number" inputMode="decimal" value={baseFee}
                onChange={(e) => setBaseFee(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="km">Por km ($)</Label>
              <Input id="km" type="number" inputMode="decimal" value={perKm}
                onChange={(e) => setPerKm(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rad">Radio de cobertura (km)</Label>
            <Input id="rad" type="number" inputMode="decimal" value={radius}
              onChange={(e) => setRadius(e.target.value)} />
            <p className="text-[11px] text-muted-foreground">
              Solo recibirás solicitudes dentro de este radio desde tu ubicación actual.
            </p>
          </div>

          <Button className="w-full" onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar registro"}
          </Button>
        </Card>
      </main>
    </div>
  );
}
