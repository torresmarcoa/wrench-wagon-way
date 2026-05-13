import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import confetti from "canvas-confetti";
import { ArrowLeft, CheckCircle2, Clock, Copy, Star, Scale, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageMeta } from "@/components/PageMeta";
import { folioFromId } from "@/lib/librador";
import { toast } from "sonner";

type Provider = {
  business_name: string;
  rating: number | null;
  total_jobs: number | null;
  profiles?: { full_name: string | null } | null;
};

export default function RequestAssigned() {
  const { id } = useParams();
  const nav = useNavigate();
  const [req, setReq] = useState<any>(null);
  const [provider, setProvider] = useState<Provider | null>(null);

  useEffect(() => {
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.3 }, colors: ["#2563eb", "#60a5fa", "#fbbf24", "#ffffff"] });
  }, []);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function load() {
      const { data } = await supabase.from("service_requests").select("*").eq("id", id!).maybeSingle();
      if (cancelled) return;
      setReq(data);
      if (data?.provider_id) {
        const { data: p } = await supabase.from("providers").select("business_name, rating, total_jobs, user_id").eq("id", data.provider_id).maybeSingle();
        if (p) {
          const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", p.user_id).maybeSingle();
          if (!cancelled) setProvider({ ...p, profiles: prof } as Provider);
        }
      }
    }
    load();
    const ch = supabase.channel(`assigned-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "service_requests", filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [id]);

  const folio = id ? folioFromId(id) : "";
  const eta = "12 min";
  const assigned = !!provider;

  function copyFolio() {
    navigator.clipboard.writeText(`#${folio}`);
    toast.success("Folio copiado");
  }

  return (
    <>
      <PageMeta title="Solicitud enviada · Libra" description="Tu Librador está en camino." />
      <div className="min-h-screen bg-background">
        <div className="relative max-w-md mx-auto px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
          <button onClick={() => nav("/")} aria-label="Volver" className="h-10 w-10 grid place-items-center rounded-full bg-card border border-border shadow-sm">
            <ArrowLeft className="h-5 w-5" />
          </button>
        </div>

        <main className="max-w-md mx-auto px-4 pt-4 pb-10">
          <div
            className="rounded-3xl p-5 text-primary-foreground shadow-elevated"
            style={{ background: "linear-gradient(180deg, hsl(var(--primary)) 0%, hsl(220 85% 45%) 100%)" }}
          >
            <div className="flex flex-col items-center text-center">
              <div className="h-14 w-14 rounded-full bg-primary-foreground/15 ring-2 ring-primary-foreground/30 grid place-items-center mb-3">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="text-sm opacity-90">Solicitud enviada</p>
              <h1 className="text-2xl font-extrabold mt-1">{assigned ? "Abogado asignado" : "Buscando abogado…"}</h1>
              <p className="text-sm opacity-80 mt-1">Ya vamos en camino hacia tu ubicación.</p>
            </div>

            <div className="mt-5 rounded-2xl bg-primary-foreground text-foreground p-3.5 flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 grid place-items-center shrink-0">
                <Scale className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">
                  {assigned ? (provider?.business_name || provider?.profiles?.full_name || "Librador asignado") : "Asignando al librador más cercano…"}
                </p>
                <p className="text-xs text-muted-foreground">Abogado en asistencia vial</p>
                {assigned && (
                  <div className="flex items-center gap-1.5 mt-0.5 text-xs">
                    <Star className="h-3 w-3 fill-warning text-warning" />
                    <span className="font-medium">{(provider?.rating ?? 5).toFixed(1)}</span>
                    <span className="text-muted-foreground">({provider?.total_jobs ?? 0} servicios)</span>
                  </div>
                )}
              </div>
              {assigned && (
                <span className="text-[10px] font-bold uppercase tracking-wide bg-success/15 text-success px-2 py-1 rounded-full">En camino</span>
              )}
            </div>

            <div className="mt-3 rounded-2xl bg-primary-foreground/10 ring-1 ring-primary-foreground/20 p-3.5 flex items-center gap-3">
              <Clock className="h-5 w-5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs opacity-80">Tiempo estimado de llegada</p>
                <p className="text-xs opacity-90">Te notificaremos cuando el abogado esté cerca.</p>
              </div>
              <span className="text-sm font-bold">{eta}</span>
            </div>

            <div className="mt-3 rounded-2xl bg-primary-foreground/10 ring-1 ring-primary-foreground/20 p-3.5 flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs opacity-80">Número de servicio</p>
                <p className="text-base font-extrabold tabular-nums">#{folio}</p>
              </div>
              <button onClick={copyFolio} aria-label="Copiar folio" className="h-9 w-9 grid place-items-center rounded-full bg-primary-foreground/15 hover:bg-primary-foreground/25">
                <Copy className="h-4 w-4" />
              </button>
            </div>

            <Button
              className="w-full mt-5 h-12 rounded-full bg-primary-foreground text-primary hover:bg-primary-foreground/90 font-semibold"
              onClick={() => id && nav(`/request/${id}`)}
              disabled={!id}
            >
              Ver seguimiento
            </Button>
          </div>
        </main>
      </div>
    </>
  );
}
