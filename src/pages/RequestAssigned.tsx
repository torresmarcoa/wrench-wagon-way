import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Phone, MessageCircle, Star, Car, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageMeta } from "@/components/PageMeta";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { folioFromId } from "@/lib/librador";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Provider = {
  id: string;
  business_name: string;
  rating: number | null;
  total_jobs: number | null;
  user_id: string;
  current_lat: number | null;
  current_lng: number | null;
  profiles?: { full_name: string | null; phone: string | null } | null;
};

const AUTO_ACCEPT_SECONDS = 10;

export default function RequestAssigned() {
  const { id } = useParams();
  const nav = useNavigate();
  const [req, setReq] = useState<any>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_ACCEPT_SECONDS);
  const [accepted, setAccepted] = useState(false);
  const [searching, setSearching] = useState(false);
  const startedRef = useRef(false);

  // Cargar request + provider y suscribirse a cambios
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function load() {
      const { data } = await supabase.from("service_requests").select("*").eq("id", id!).maybeSingle();
      if (cancelled) return;
      setReq(data);
      if (data?.provider_id) {
        const { data: p } = await supabase
          .from("providers")
          .select("id, business_name, rating, total_jobs, user_id, current_lat, current_lng")
          .eq("id", data.provider_id)
          .maybeSingle();
        if (p) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("full_name, phone")
            .eq("id", p.user_id)
            .maybeSingle();
          if (!cancelled) setProvider({ ...p, profiles: prof } as Provider);
        }
      } else {
        setProvider(null);
      }
    }
    load();
    const ch = supabase.channel(`assigned-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "service_requests", filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [id]);

  // Arranca el countdown cuando aparece el proveedor (una sola vez)
  useEffect(() => {
    if (!provider || startedRef.current || accepted) return;
    startedRef.current = true;
    setSecondsLeft(AUTO_ACCEPT_SECONDS);
  }, [provider, accepted]);

  // Tick del countdown
  useEffect(() => {
    if (!provider || accepted) return;
    if (secondsLeft <= 0) {
      handleAccept(true);
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, provider, accepted]);

  function handleAccept(auto = false) {
    if (accepted || !id) return;
    setAccepted(true);
    if (!auto) toast.success("Proveedor confirmado");
    nav(`/request/${id}`, { replace: true });
  }

  async function searchAnother() {
    if (!id) return;
    setSearching(true);
    try {
      const { error } = await supabase
        .from("service_requests")
        .update({ provider_id: null, status: "pending", accepted_at: null })
        .eq("id", id);
      if (error) throw error;
      setProvider(null);
      setAccepted(false);
      startedRef.current = false;
      toast.info("Buscando otro proveedor...");
    } catch (e: any) {
      toast.error(e.message ?? "No pudimos buscar otro proveedor");
    } finally {
      setSearching(false);
    }
  }

  const folio = id ? folioFromId(id) : "";
  const providerName = provider?.profiles?.full_name || provider?.business_name || "Proveedor";
  const providerPhone = provider?.profiles?.phone;
  const initials = useMemo(
    () => providerName.split(" ").slice(0, 2).map((s) => s[0]?.toUpperCase()).join("") || "P",
    [providerName],
  );

  return (
    <>
      <PageMeta title="Proveedor encontrado · Libra" description="Tu asistencia está en camino." />
      <div className="min-h-screen bg-background">
        {/* Header azul */}
        <header
          className="relative pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-8 text-primary-foreground"
          style={{ background: "linear-gradient(180deg, hsl(var(--primary)) 0%, hsl(220 85% 45%) 100%)" }}
        >
          <div className="max-w-md mx-auto px-4">
            <button
              onClick={() => nav("/")}
              aria-label="Volver"
              className="h-10 w-10 grid place-items-center rounded-full bg-primary-foreground/15 hover:bg-primary-foreground/25 mb-3"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="text-center">
              <h1 className="text-2xl font-extrabold">
                {provider ? "¡Proveedor Encontrado!" : "Buscando proveedor…"}
              </h1>
              <p className="text-sm opacity-90 mt-1">
                {provider ? "Tu asistencia está en camino" : "Estamos asignando al más cercano"}
              </p>

              {provider && !accepted && (
                <div className="mt-4 inline-flex items-center gap-2 bg-primary-foreground/15 ring-1 ring-primary-foreground/30 rounded-full px-4 py-1.5 text-sm font-semibold">
                  <span>Auto recepción en</span>
                  <span className="tabular-nums font-extrabold">{secondsLeft}s</span>
                </div>
              )}
              {!provider && (
                <div className="mt-4 inline-flex items-center gap-2 text-sm opacity-90">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>#{folio}</span>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-md mx-auto px-4 -mt-5 pb-10 space-y-4">
          {/* Aviso speech-bubble */}
          {provider && (
            <div className="relative bg-orange-500 text-white rounded-2xl px-4 py-3 text-sm font-semibold text-center shadow-elevated">
              ¡El proveedor está cerca, prepárate!
            </div>
          )}

          {/* Mini "mapa" placeholder visual */}
          {provider && (
            <div className="relative rounded-2xl border border-border bg-muted/40 h-44 overflow-hidden">
              <div
                className="absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    "linear-gradient(0deg, hsl(var(--border)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--border)) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />
              {/* Proveedor */}
              <div className="absolute left-6 top-10 h-10 w-10 rounded-full bg-orange-500 grid place-items-center shadow-lg">
                <Car className="h-5 w-5 text-white" />
              </div>
              {/* Cliente */}
              <div className="absolute right-10 bottom-8 h-6 w-6 rounded-full bg-primary ring-4 ring-primary/20" />
              {/* Línea punteada */}
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M14 30 Q 50 20 80 75" stroke="hsl(var(--primary))" strokeWidth="0.7" fill="none" strokeDasharray="2 2" />
              </svg>
            </div>
          )}

          {/* Card del proveedor */}
          {provider ? (
            <div className="rounded-2xl bg-card border border-border p-3.5 flex items-center gap-3 shadow-sm">
              <div className="h-12 w-12 rounded-full bg-primary/10 text-primary grid place-items-center font-bold shrink-0">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{providerName}</p>
                <p className="text-xs text-muted-foreground truncate">Abogado en asistencia vial</p>
                <div className="flex items-center gap-1.5 mt-0.5 text-xs">
                  <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                  <span className="font-semibold">{(provider.rating ?? 5).toFixed(1)}</span>
                  <span className="text-muted-foreground">({provider.total_jobs ?? 0} servicios)</span>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wide bg-success/15 text-success px-2 py-1 rounded-full">
                En camino
              </span>
            </div>
          ) : (
            <div className="rounded-2xl bg-card border border-border p-6 text-center text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
              Asignando al proveedor más cercano…
            </div>
          )}

          {/* Botones de contacto */}
          {provider && (
            <div className="grid grid-cols-2 gap-3">
              <Button
                asChild={!!providerPhone}
                disabled={!providerPhone}
                className="h-12 rounded-full font-semibold"
              >
                {providerPhone ? (
                  <a href={`tel:${providerPhone}`}><Phone className="h-4 w-4 mr-2" />Llamar</a>
                ) : (
                  <span><Phone className="h-4 w-4 mr-2" />Llamar</span>
                )}
              </Button>
              <Button
                variant="outline"
                className="h-12 rounded-full font-semibold border-primary text-primary hover:bg-primary/5"
                onClick={() => id && nav(`/request/${id}`)}
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Chat
              </Button>
            </div>
          )}

          {/* Buscar otro */}
          {provider && !accepted && (
            <ConfirmDialog
              title="¿Buscar otro proveedor?"
              description="Liberaremos a este proveedor y reasignaremos tu solicitud al siguiente más cercano."
              confirmLabel="Sí, buscar otro"
              cancelLabel="Mantener"
              destructive
              onConfirm={searchAnother}
              trigger={
                <Button
                  variant="outline"
                  disabled={searching}
                  className={cn("w-full h-12 rounded-full font-semibold", searching && "opacity-60")}
                >
                  {searching ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
                  Buscar otro proveedor
                </Button>
              }
            />
          )}

          {/* Confirmar manualmente antes de los 10s */}
          {provider && !accepted && (
            <Button
              className="w-full h-12 rounded-full font-semibold"
              onClick={() => handleAccept(false)}
            >
              Aceptar y ver seguimiento
            </Button>
          )}
        </main>
      </div>
    </>
  );
}
