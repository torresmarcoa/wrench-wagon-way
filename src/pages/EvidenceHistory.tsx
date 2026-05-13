import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { PageMeta } from "@/components/PageMeta";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  EvidenceCard,
  EvidenceFilters,
  signEvidenceUrls,
  type EvidenceItem,
} from "@/components/evidence/EvidenceList";

export default function EvidenceHistory() {
  const { user } = useAuth();
  const [rows, setRows] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "photo" | "video" | "audio">("all");

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("evidence")
        .select("*, service_requests:request_id(service_type)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) {
        toast.error(error.message);
        setLoading(false);
        return;
      }
      const items = (data ?? []).map((r: any) => ({
        ...r,
        service_type: r.service_requests?.service_type ?? null,
      })) as EvidenceItem[];
      await signEvidenceUrls(supabase, items);
      setRows(items);
      setLoading(false);
    })();
  }, [user]);

  const filtered = filter === "all" ? rows : rows.filter((r) => r.kind === filter);

  async function remove(row: EvidenceItem): Promise<void> {
    if (row.request_id) {
      toast.error("No puedes eliminar evidencia ya enviada en una solicitud.");
      return;
    }
    const { error } = await supabase.from("evidence").delete().eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    await supabase.storage.from("support-attachments").remove([row.storage_path]);
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    toast.success("Evidencia eliminada");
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

          <EvidenceFilters filter={filter} onChange={setFilter} />

          <p className="text-[11px] text-muted-foreground -mt-2">
            Solo puedes eliminar evidencia que <span className="font-semibold">aún no fue enviada</span> en una solicitud.
          </p>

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
                <EvidenceCard key={r.id} item={r} onDelete={remove} />
              ))}
            </div>
          )}
        </main>
        <BottomNav />
      </div>
    </>
  );
}
