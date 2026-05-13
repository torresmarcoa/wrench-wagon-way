import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { PageMeta } from "@/components/PageMeta";
import { Image as ImageIcon, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  EvidenceCard,
  EvidenceFilters,
  signEvidenceUrls,
  type EvidenceItem,
} from "@/components/evidence/EvidenceList";

export default function AdminEvidence() {
  const [rows, setRows] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "photo" | "video" | "audio">("all");
  const [linkScope, setLinkScope] = useState<"all" | "linked" | "orphan">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("evidence")
        .select("*, service_requests:request_id(service_type), profiles:user_id(full_name)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) {
        toast.error(error.message);
        setLoading(false);
        return;
      }
      const items = (data ?? []).map((r: any) => ({
        ...r,
        service_type: r.service_requests?.service_type ?? null,
        client_name: r.profiles?.full_name ?? null,
      })) as EvidenceItem[];
      await signEvidenceUrls(supabase, items);
      setRows(items);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    let out = filter === "all" ? rows : rows.filter((r) => r.kind === filter);
    if (linkScope === "linked") out = out.filter((r) => !!r.request_id);
    else if (linkScope === "orphan") out = out.filter((r) => !r.request_id);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (r) =>
          (r.client_name ?? "").toLowerCase().includes(q) ||
          (r.service_type ?? "").toLowerCase().includes(q) ||
          (r.request_id ?? "").toLowerCase().includes(q) ||
          r.user_id.toLowerCase().includes(q),
      );
    }
    return out;
  }, [rows, filter, linkScope, search]);

  const stats = useMemo(() => ({
    total: rows.length,
    photos: rows.filter((r) => r.kind === "photo").length,
    videos: rows.filter((r) => r.kind === "video").length,
    audios: rows.filter((r) => r.kind === "audio").length,
    orphan: rows.filter((r) => !r.request_id).length,
  }), [rows]);

  return (
    <>
      <PageMeta title="Evidencia · Admin · Libra" description="Toda la evidencia subida por los clientes." />
      <div className="min-h-screen bg-background pb-12">
        <AppHeader back title="Evidencia (Admin)" />
        <main className="container max-w-5xl py-6 space-y-5">
          <div>
            <h1 className="text-2xl font-bold">Evidencia de la plataforma</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Fotos, videos y notas de voz de todas las solicitudes.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {[
              { l: "Total", v: stats.total },
              { l: "Fotos", v: stats.photos },
              { l: "Videos", v: stats.videos },
              { l: "Voz", v: stats.audios },
              { l: "Sin solicitud", v: stats.orphan },
            ].map((s) => (
              <div key={s.l} className="bg-card border border-border/40 rounded-xl p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.l}</p>
                <p className="text-xl font-bold">{s.v}</p>
              </div>
            ))}
          </div>

          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, servicio, folio o user_id…"
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <EvidenceFilters filter={filter} onChange={setFilter} />
            <div className="flex gap-2">
              {(["all", "linked", "orphan"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setLinkScope(k)}
                  className={`px-3 h-9 rounded-full text-xs font-semibold border transition shrink-0 ${
                    linkScope === k
                      ? "bg-secondary text-secondary-foreground border-secondary"
                      : "bg-card border-border text-muted-foreground hover:bg-muted/40"
                  }`}
                >
                  {k === "all" ? "Todas" : k === "linked" ? "Con solicitud" : "Sin solicitud"}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid place-items-center py-20 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-card rounded-2xl p-10 text-center text-muted-foreground border border-dashed">
              <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Sin resultados</p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((r) => (
                <EvidenceCard key={r.id} item={r} showClient />
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
