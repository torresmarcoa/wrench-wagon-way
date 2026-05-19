import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageMeta } from "@/components/PageMeta";
import { ArrowLeft, Image as ImageIcon, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  EvidenceCard,
  EvidenceFilters,
  signEvidenceUrls,
  type EvidenceItem,
} from "@/components/evidence/EvidenceList";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";

export default function ProviderEvidence() {
  const { user } = useAuth();
  const nav = useNavigate();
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
      <PageMeta title="Evidencia · Operador LIBRA" description="Evidencia de las solicitudes que tienes asignadas." />
      <ProviderShell className="pb-24">
        <header className="op-header flex items-center gap-2">
          <button
            onClick={() => nav("/proveedor")}
            className="h-9 w-9 grid place-items-center rounded-lg op-panel-2"
            aria-label="Volver"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-base leading-tight">Evidencia operativa</h1>
            <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>
              Fotos · video · audio · metadatos GPS
            </p>
          </div>
          <span className="op-chip op-chip--blue">{rows.length}</span>
        </header>

        <main className="px-3 py-4 space-y-3 max-w-3xl mx-auto">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "hsl(var(--op-muted))" }} />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, servicio o folio…"
              className="pl-9 bg-transparent"
            />
          </div>

          <EvidenceFilters filter={filter} onChange={setFilter} />

          {loading ? (
            <div className="grid place-items-center py-20" style={{ color: "hsl(var(--op-muted))" }}>
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="op-panel p-10 text-center" style={{ color: "hsl(var(--op-muted))" }}>
              <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">Sin evidencia registrada todavía.</p>
              <p className="text-[11px] mt-1">Captura fotos antes, durante y al finalizar cada trabajo.</p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filtered.map((r) => (
                <EvidenceCard key={r.id} item={r} showClient />
              ))}
            </div>
          )}
        </main>

        <ProviderBottomNav />
      </ProviderShell>
    </>
  );
}
