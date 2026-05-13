import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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

export default function ProviderEvidence() {
  const { user } = useAuth();
  const [rows, setRows] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "photo" | "video" | "audio">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      // Solicitudes asignadas a este proveedor
      const { data: prov } = await supabase
        .from("providers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!prov) { setRows([]); setLoading(false); return; }

      const { data: reqs } = await supabase
        .from("service_requests")
        .select("id, service_type, origin_address, client_id, profiles:client_id(full_name)")
        .eq("provider_id", prov.id);

      const reqMap = new Map<string, { service_type: string; client_name: string | null; origin: string | null }>();
      (reqs ?? []).forEach((r: any) =>
        reqMap.set(r.id, {
          service_type: r.service_type,
          client_name: r.profiles?.full_name ?? null,
          origin: r.origin_address ?? null,
        }),
      );
      const ids = [...reqMap.keys()];
      if (!ids.length) { setRows([]); setLoading(false); return; }

      const { data, error } = await supabase
        .from("evidence")
        .select("*")
        .in("request_id", ids)
        .order("created_at", { ascending: false });
      if (error) {
        toast.error(error.message);
        setLoading(false);
        return;
      }

      const items = (data ?? []).map((r: any) => {
        const meta = r.request_id ? reqMap.get(r.request_id) : undefined;
        return {
          ...r,
          service_type: meta?.service_type ?? null,
          client_name: meta?.client_name ?? null,
        };
      }) as EvidenceItem[];
      await signEvidenceUrls(supabase, items);
      setRows(items);
      setLoading(false);
    })();
  }, [user]);

  const filtered = useMemo(() => {
    let out = filter === "all" ? rows : rows.filter((r) => r.kind === filter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (r) =>
          (r.client_name ?? "").toLowerCase().includes(q) ||
          (r.service_type ?? "").toLowerCase().includes(q) ||
          (r.request_id ?? "").toLowerCase().includes(q),
      );
    }
    return out;
  }, [rows, filter, search]);

  return (
    <>
      <PageMeta title="Evidencia de mis servicios · Libra" description="Evidencia de las solicitudes que tienes asignadas." />
      <div className="min-h-screen bg-background pb-12">
        <AppHeader back title="Evidencia asignada" />
        <main className="container max-w-3xl py-6 space-y-5">
          <div>
            <h1 className="text-2xl font-bold">Evidencia de tus servicios</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Fotos, videos y notas de voz de las solicitudes que atiendes.</p>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, servicio o folio…"
              className="pl-9"
            />
          </div>

          <EvidenceFilters filter={filter} onChange={setFilter} />

          {loading ? (
            <div className="grid place-items-center py-20 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-card rounded-2xl p-10 text-center text-muted-foreground border border-dashed">
              <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Sin evidencia para mostrar</p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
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
