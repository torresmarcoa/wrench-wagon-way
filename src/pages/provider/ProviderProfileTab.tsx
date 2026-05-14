import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ArrowLeft, Loader2, LogOut, Image as ImageIcon, ChevronRight } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { toast } from "sonner";

export default function ProviderProfileTab() {
  const { user, signOut } = useAuth() as any;
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<any>(null);
  const [radius, setRadius] = useState(10);
  const [savingRadius, setSavingRadius] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase.from("providers").select("*").eq("user_id", user.id).maybeSingle();
      setProvider(p);
      if (p) setRadius(Number(p.coverage_radius_km ?? 10));
      setLoading(false);
    })();
  }, [user]);

  async function saveRadius(v: number) {
    if (!provider) return;
    setSavingRadius(true);
    const { error } = await supabase.from("providers").update({ coverage_radius_km: v }).eq("id", provider.id);
    setSavingRadius(false);
    if (error) toast.error(error.message);
    else toast.success(`Radio actualizado a ${v} km`);
  }

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (!provider) {
    return (
      <div className="min-h-screen grid place-items-center px-6 text-center">
        <p className="text-sm text-muted-foreground">Aún no tienes perfil de proveedor configurado.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 surface-float px-3 py-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => nav("/proveedor")}><ArrowLeft className="h-5 w-5" /></Button>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-tight">Perfil</h1>
          <p className="text-xs text-muted-foreground">{provider.business_name}</p>
        </div>
      </header>

      <main className="px-3 py-4 space-y-3 max-w-md mx-auto">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Negocio</p>
          <p className="font-semibold mt-1">{provider.business_name}</p>
          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <Stat label="Calificación" value={`⭐ ${Number(provider.rating ?? 5).toFixed(1)}`} />
            <Stat label="Servicios" value={String(provider.total_jobs ?? 0)} />
            <Stat label="Comisión" value={`${provider.commission_pct ?? 15}%`} />
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Label>Radio de cobertura</Label>
            <span className="text-sm font-semibold tabular-nums">{radius} km</span>
          </div>
          <Slider
            value={[radius]}
            min={1}
            max={50}
            step={1}
            onValueChange={(v) => setRadius(v[0])}
            onValueCommit={(v) => saveRadius(v[0])}
            disabled={savingRadius}
          />
          <p className="text-[11px] text-muted-foreground">
            Solo recibirás solicitudes dentro de este radio desde tu ubicación actual.
          </p>
        </Card>

        <Card className="p-4 space-y-2">
          <Label>Tarifas</Label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px] text-muted-foreground">Banderazo ($)</Label>
              <Input type="number" defaultValue={provider.base_fee ?? 0}
                onBlur={async (e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isFinite(v)) return;
                  await supabase.from("providers").update({ base_fee: v }).eq("id", provider.id);
                  toast.success("Banderazo actualizado");
                }} />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Por km ($)</Label>
              <Input type="number" defaultValue={provider.per_km_fee ?? 0}
                onBlur={async (e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isFinite(v)) return;
                  await supabase.from("providers").update({ per_km_fee: v }).eq("id", provider.id);
                  toast.success("Tarifa actualizada");
                }} />
            </div>
          </div>
        </Card>

        <Link to="/proveedor/evidencia">
          <Card className="p-4 flex items-center gap-3 hover:bg-muted/30">
            <span className="h-10 w-10 rounded-xl bg-svc-shop/20 grid place-items-center"><ImageIcon className="h-5 w-5 text-svc-shop" /></span>
            <div className="flex-1">
              <p className="font-semibold text-sm">Evidencia de servicios</p>
              <p className="text-[11px] text-muted-foreground">Fotos y notas por servicio</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Card>
        </Link>

        {signOut && (
          <Button variant="outline" className="w-full" onClick={() => signOut()}>
            <LogOut className="h-4 w-4 mr-2" />Cerrar sesión
          </Button>
        )}
      </main>

      <ProviderBottomNav />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 py-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}
