import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { PageMeta } from "@/components/PageMeta";
import { Image as ImageIcon, Mic, Video as VideoIcon, Trash2, Loader2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type EvidenceRow = {
  id: string;
  user_id: string;
  request_id: string | null;
  kind: "photo" | "video" | "audio";
  storage_path: string;
  mime_type: string | null;
  duration_seconds: number | null;
  created_at: string;
  signedUrl?: string;
};

const FILTERS = [
  { k: "all", label: "Todo" },
  { k: "photo", label: "Fotos" },
  { k: "video", label: "Videos" },
  { k: "audio", label: "Voz" },
] as const;

export default function EvidenceHistory() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<EvidenceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("all");

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("evidence")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) {
        toast.error(error.message);
        setLoading(false);
        return;
      }
      const items = (data ?? []) as EvidenceRow[];
      const paths = items.map((r) => r.storage_path);
      if (paths.length) {
        const { data: signed } = await supabase.storage
          .from("support-attachments")
          .createSignedUrls(paths, 60 * 60 * 24);
        const map = new Map((signed ?? []).map((s) => [s.path!, s.signedUrl]));
        items.forEach((r) => (r.signedUrl = map.get(r.storage_path)));
      }
      setRows(items);
      setLoading(false);
    })();
  }, [user]);

  const filtered = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.kind === filter)),
    [rows, filter],
  );

  async function remove(row: EvidenceRow) {
    if (!confirm("¿Eliminar esta evidencia? Esta acción no se puede deshacer.")) return;
    const { error } = await supabase.from("evidence").delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    await supabase.storage.from("support-attachments").remove([row.storage_path]);
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    toast.success("Evidencia eliminada");
  }

  function fmtDate(iso: string) {
    return new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
  }
  function fmtDuration(s: number | null) {
    if (!s) return null;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  return (
    <>
      <PageMeta title="Historial de evidencia · Libra" description="Tus fotos, videos y notas de voz guardadas." />
      <div className="min-h-screen bg-background pb-32">
        <AppHeader back title="Evidencia" />
        <main className="container max-w-2xl py-6 space-y-5">
          <div>
            <h1 className="text-2xl font-bold">Evidencia guardada</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Todo lo que has subido en tus solicitudes.</p>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((f) => (
              <button
                key={f.k}
                onClick={() => setFilter(f.k)}
                className={cn(
                  "px-4 h-9 rounded-full text-xs font-semibold border transition shrink-0",
                  filter === f.k
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card border-border text-muted-foreground hover:bg-muted/40",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid place-items-center py-20 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-card rounded-2xl p-10 text-center text-muted-foreground border border-dashed">
              <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No hay evidencia aún</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((r) => (
                <div
                  key={r.id}
                  className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden"
                >
                  <div className="flex gap-3 p-3">
                    <div className="h-20 w-20 rounded-xl overflow-hidden bg-muted shrink-0 grid place-items-center">
                      {r.kind === "photo" && r.signedUrl ? (
                        <img src={r.signedUrl} alt="Evidencia" className="w-full h-full object-cover" />
                      ) : r.kind === "video" && r.signedUrl ? (
                        <video src={r.signedUrl} className="w-full h-full object-cover" muted />
                      ) : (
                        <Mic className="h-8 w-8 text-accent-electric" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {r.kind === "photo" ? (
                          <ImageIcon className="h-3.5 w-3.5 text-primary" />
                        ) : r.kind === "video" ? (
                          <VideoIcon className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Mic className="h-3.5 w-3.5 text-accent-electric" />
                        )}
                        <p className="text-sm font-semibold capitalize">
                          {r.kind === "photo" ? "Foto" : r.kind === "video" ? "Video" : "Nota de voz"}
                          {fmtDuration(r.duration_seconds) && (
                            <span className="text-muted-foreground font-normal"> · {fmtDuration(r.duration_seconds)}</span>
                          )}
                        </p>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{fmtDate(r.created_at)}</p>
                      {r.request_id ? (
                        <button
                          onClick={() => nav(`/request/${r.request_id}`)}
                          className="text-[11px] text-primary font-semibold mt-1 inline-flex items-center gap-1"
                        >
                          Ver solicitud <ExternalLink className="h-3 w-3" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground mt-1 inline-block">Sin solicitud asociada</span>
                      )}
                    </div>
                    <button
                      onClick={() => remove(r)}
                      aria-label="Eliminar"
                      className="h-9 w-9 rounded-full grid place-items-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {r.kind === "audio" && r.signedUrl && (
                    <audio controls src={r.signedUrl} className="w-full px-3 pb-3" />
                  )}
                </div>
              ))}
            </div>
          )}
        </main>
        <BottomNav />
      </div>
    </>
  );
}
