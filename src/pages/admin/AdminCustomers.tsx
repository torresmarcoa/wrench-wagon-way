import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Search, UserRound } from "lucide-react";

interface Customer { id: string; full_name: string | null; phone: string | null; client_type: string; created_at: string; }

export default function AdminCustomers() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, phone, client_type, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      setRows((data ?? []) as any);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter(r =>
      (r.full_name ?? "").toLowerCase().includes(s) ||
      (r.phone ?? "").toLowerCase().includes(s) ||
      r.id.toLowerCase().includes(s),
    );
  }, [rows, q]);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Clientes</h2>
          <p className="text-sm text-[hsl(var(--admin-muted))]">{loading ? "Cargando..." : `${filtered.length} de ${rows.length} clientes`}</p>
        </div>
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--admin-muted))]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o id..." className="pl-9" />
        </div>
      </div>

      <div className="admin-card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] text-[11px] uppercase tracking-wide text-[hsl(var(--admin-muted))]">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Cliente</th>
              <th className="px-4 py-2.5 text-left font-medium">Teléfono</th>
              <th className="px-4 py-2.5 text-left font-medium">Tipo</th>
              <th className="px-4 py-2.5 text-left font-medium">Alta</th>
              <th className="px-4 py-2.5 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(r => (
              <tr key={r.id} className="border-b border-[hsl(var(--admin-border))] last:border-0 hover:bg-[hsl(var(--admin-subtle))]">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-accent))]">
                      <UserRound className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-medium">{r.full_name ?? "Sin nombre"}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 tabular-nums text-[hsl(var(--admin-muted))]">{r.phone ?? "—"}</td>
                <td className="px-4 py-2.5 capitalize">{r.client_type.replace("_", " ")}</td>
                <td className="px-4 py-2.5 text-[hsl(var(--admin-muted))]">{new Date(r.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-2.5 text-right">
                  <Link to={`/admin/clientes/${r.id}`} className="text-xs font-medium text-[hsl(var(--admin-accent))] hover:underline">
                    Ver detalle
                  </Link>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-[hsl(var(--admin-muted))]">Sin clientes que coincidan.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
