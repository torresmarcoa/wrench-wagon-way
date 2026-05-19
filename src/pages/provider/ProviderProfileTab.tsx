import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  ArrowLeft, Loader2, LogOut, Image as ImageIcon, ChevronRight, Star,
} from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ProviderShell } from "@/components/provider/ProviderShell";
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

  if (loading) {
    return (
      <ProviderShell>
        <div className="grid place-items-center min-h-screen">
          <Loader2 className="animate-spin" style={{ color: "hsl(var(--op-blue))" }} />
        </div>
      </ProviderShell>
    );
  }
  if (!provider) {
    return (
      <ProviderShell>
        <div className="grid place-items-center min-h-screen px-6 text-center">
          <p className="text-sm" style={{ color: "hsl(var(--op-muted))" }}>Aún no tienes perfil de proveedor configurado.</p>
        </div>
      </ProviderShell>
    );
  }

  return (
    <ProviderShell className="pb-24">
      <header className="op-header flex items-center gap-2">
        <button
          onClick={() => nav("/proveedor")}
          className="h-9 w-9 grid place-items-center rounded-lg op-panel-2"
          aria-label="Volver"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-base leading-tight truncate">{provider.business_name}</h1>
          <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>Operador LIBRA</p>
        </div>
        <span className={`op-chip op-chip--${provider.status === "approved" ? "green" : "amber"}`}>
          {provider.status}
        </span>
      </header>

      <main className="px-3 py-4 space-y-3 max-w-md mx-auto">
        {/* identity */}
        <div className="op-panel p-4">
          <div className="flex items-center gap-3">
            <div
              className="h-14 w-14 rounded-2xl grid place-items-center text-lg font-bold"
              style={{
                background: "hsl(var(--op-blue-soft))",
                color: "hsl(var(--op-blue))",
                border: "1px solid hsl(var(--op-blue) / 0.4)",
              }}
            >
              {(provider.business_name ?? "P").slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{provider.business_name}</p>
              <p className="text-xs" style={{ color: "hsl(var(--op-muted))" }}>
                {provider.type ?? "Operador"}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3">
            <Stat label="Rating" value={
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 fill-current" style={{ color: "hsl(var(--op-amber))" }} />
                {Number(provider.rating ?? 5).toFixed(1)}
              </span>
            } />
            <Stat label="Trabajos" value={String(provider.total_jobs ?? 0)} />
            <Stat label="Comisión" value={`${provider.commission_pct ?? 15}%`} />
          </div>
        </div>

        {/* coverage */}
        <div className="op-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "hsl(var(--op-muted))" }}>
              Radio de cobertura
            </Label>
            <span className="text-sm font-bold tabular-nums" style={{ color: "hsl(var(--op-blue))" }}>{radius} km</span>
          </div>
          <Slider
            value={[radius]} min={1} max={50} step={1}
            onValueChange={(v) => setRadius(v[0])}
            onValueCommit={(v) => saveRadius(v[0])}
            disabled={savingRadius}
          />
          <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>
            Solo recibirás solicitudes dentro de este radio desde tu ubicación actual.
          </p>
        </div>

        {/* pricing */}
        <div className="op-panel p-4 space-y-2">
          <Label className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "hsl(var(--op-muted))" }}>
            Tarifas
          </Label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[10px]" style={{ color: "hsl(var(--op-muted))" }}>Banderazo ($)</Label>
              <Input
                type="number" defaultValue={provider.base_fee ?? 0}
                className="bg-transparent"
                onBlur={async (e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isFinite(v)) return;
                  await supabase.from("providers").update({ base_fee: v }).eq("id", provider.id);
                  toast.success("Banderazo actualizado");
                }}
              />
            </div>
            <div>
              <Label className="text-[10px]" style={{ color: "hsl(var(--op-muted))" }}>Por km ($)</Label>
              <Input
                type="number" defaultValue={provider.per_km_fee ?? 0}
                className="bg-transparent"
                onBlur={async (e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isFinite(v)) return;
                  await supabase.from("providers").update({ per_km_fee: v }).eq("id", provider.id);
                  toast.success("Tarifa actualizada");
                }}
              />
            </div>
          </div>
        </div>

        <Link to="/proveedor/evidencia">
          <div className="op-panel p-4 flex items-center gap-3">
            <span
              className="h-10 w-10 rounded-xl grid place-items-center"
              style={{
                background: "hsl(var(--op-amber-soft))",
                color: "hsl(var(--op-amber))",
                border: "1px solid hsl(var(--op-amber) / 0.35)",
              }}
            >
              <ImageIcon className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-semibold text-sm">Evidencia de servicios</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>Fotos, video y notas con metadatos</p>
            </div>
            <ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--op-muted))" }} />
          </div>
        </Link>

        {signOut && (
          <Button variant="outline" className="w-full" onClick={() => signOut()}>
            <LogOut className="h-4 w-4 mr-2" />Cerrar sesión
          </Button>
        )}
      </main>

      <ProviderBottomNav />
    </ProviderShell>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="op-stat text-center">
      <div className="op-stat__label">{label}</div>
      <div className="op-stat__value">{value}</div>
    </div>
  );
}
