import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Star, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { PageMeta } from "@/components/PageMeta";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ASPECTS = ["Eficiente", "Puntual", "Profesional", "Experto", "Amable", "Servicial"];

export default function RateService() {
  const { requestId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [comment, setComment] = useState("");
  const [provider, setProvider] = useState<{ id: string; name: string; service: string } | null>(null);

  useEffect(() => {
    if (!requestId) return;
    (async () => {
      const { data } = await supabase
        .from("service_requests")
        .select("provider_id, service_type, providers(business_name)")
        .eq("id", requestId)
        .maybeSingle();
      const prov: any = data?.providers;
      if (data?.provider_id) {
        setProvider({
          id: data.provider_id,
          name: prov?.business_name ?? "Proveedor",
          service: data.service_type,
        });
      }
    })();
  }, [requestId]);

  function toggle(a: string) {
    setSelected((s) => (s.includes(a) ? s.filter((x) => x !== a) : [...s, a]));
  }

  async function submit() {
    if (!user || !requestId || !provider || stars < 1) return;
    setSubmitting(true);
    const aspectsTag = selected.length ? `[aspectos: ${selected.join(", ")}] ` : "";
    const finalComment = (aspectsTag + comment.trim()).trim() || null;
    const { error } = await supabase.from("ratings").insert({
      request_id: requestId,
      client_id: user.id,
      provider_id: provider.id,
      stars,
      comment: finalComment,
      direction: "client_to_provider",
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    nav("/feedback/gracias", { replace: true });
  }

  const label = stars === 0 ? "Selecciona una calificación" :
    stars === 5 ? "¡Excelente!" : stars === 4 ? "Muy bien" :
    stars === 3 ? "Bien" : stars === 2 ? "Regular" : "Necesita mejorar";

  return (
    <>
      <PageMeta title="Calificar servicio · Libra" description="Tu opinión nos ayuda a mejorar" />
      <div className="min-h-screen bg-background flex flex-col">
        <header className="bg-primary text-primary-foreground px-5 py-3 flex items-center gap-2">
          <button onClick={() => nav(-1)} aria-label="Volver" className="p-1 rounded hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold flex-1 text-center pr-7">Tu opinión nos ayuda a mejorar</h1>
        </header>

        <main className="flex-1 px-5 py-6 space-y-6">
          <Card className="p-5 flex flex-col items-center text-center">
            <Avatar className="h-20 w-20 mb-3">
              <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                {provider?.name?.[0] ?? "?"}
              </AvatarFallback>
            </Avatar>
            <p className="font-bold text-lg">{provider?.name ?? "Cargando…"}</p>
            <p className="text-sm text-muted-foreground capitalize">Servicio de {provider?.service}</p>
          </Card>

          <div className="text-center space-y-3">
            <p className="text-base font-medium">¿Cómo fue tu experiencia?</p>
            <div className="flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setStars(n)}
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover(0)}
                  aria-label={`${n} estrellas`}
                  className="p-1 transition-transform active:scale-90"
                >
                  <Star className={cn(
                    "h-9 w-9 transition-colors",
                    (hover || stars) >= n ? "fill-svc-fuel text-svc-fuel" : "text-muted-foreground/40"
                  )} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium">Aspectos destacados</p>
            <div className="flex flex-wrap gap-2">
              {ASPECTS.map((a) => (
                <button
                  key={a}
                  onClick={() => toggle(a)}
                  className={cn(
                    "px-4 py-2 rounded-full text-sm border transition-colors",
                    selected.includes(a)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-foreground border-border hover:border-primary/40"
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Cuéntanos más (opcional)</p>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Comparte detalles de tu experiencia…"
              className="min-h-[90px] resize-none"
              maxLength={500}
            />
            <p className="text-[10px] text-right text-muted-foreground">{comment.length}/500</p>
          </div>

          <p className="text-xs text-muted-foreground text-center px-6">
            💡 Tu calificación es anónima y ayuda a otros usuarios
          </p>
        </main>

        <footer className="sticky bottom-0 bg-background border-t px-5 py-3">
          <Button
            size="lg"
            className="w-full"
            disabled={stars < 1 || submitting || !provider}
            onClick={submit}
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            {label}
          </Button>
        </footer>
      </div>
    </>
  );
}
