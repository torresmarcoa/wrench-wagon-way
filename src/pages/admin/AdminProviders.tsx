import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Star, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ProviderRowActions } from "@/components/admin/ProviderRowActions";
import { ProviderDetailDrawer } from "@/components/admin/ProviderDetailDrawer";
import { UpdateCommissionDialog } from "@/components/admin/UpdateCommissionDialog";

type Provider = {
  id: string;
  business_name: string;
  type: string;
  status: string;
  is_online: boolean;
  rating: number | null;
  total_jobs: number;
  commission_pct: number;
  last_location_at: string | null;
};

const PAGE_SIZE = 50;

export default function AdminProviders() {
  const [rows, setRows] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [onlineFilter, setOnlineFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [commissionTarget, setCommissionTarget] = useState<{ id: string; pct: number } | null>(
    null
  );

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("providers")
      .select(
        "id, business_name, type, status, is_online, rating, total_jobs, commission_pct, last_location_at"
      )
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) {
      toast.error(error.message);
    } else {
      setRows((data as Provider[]) ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const types = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => r.type && s.add(r.type));
    return Array.from(s).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !r.business_name?.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (onlineFilter === "online" && !r.is_online) return false;
      if (onlineFilter === "offline" && r.is_online) return false;
      return true;
    });
  }, [rows, search, statusFilter, typeFilter, onlineFilter]);

  const paged = useMemo(
    () => filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [filtered, page]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const kpis = useMemo(() => {
    const total = rows.length;
    const approved = rows.filter((r) => r.status === "approved").length;
    const pending = rows.filter((r) => r.status === "pending").length;
    const online = rows.filter((r) => r.is_online).length;
    return { total, approved, pending, online };
  }, [rows]);

  function statusVariant(s: string): "default" | "secondary" | "destructive" | "outline" {
    if (s === "approved") return "default";
    if (s === "suspended") return "destructive";
    return "secondary";
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Proveedores</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Aprueba, suspende y gestiona la red de proveedores.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Total" value={kpis.total} />
        <KpiCard label="Aprobados" value={kpis.approved} accent="text-emerald-600" />
        <KpiCard label="Pendientes" value={kpis.pending} accent="text-amber-600" />
        <KpiCard label="Online ahora" value={kpis.online} accent="text-primary" />
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Buscar por nombre…"
                className="h-9 pl-8"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="h-9 w-[150px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="pending">Pendiente</SelectItem>
                <SelectItem value="approved">Aprobado</SelectItem>
                <SelectItem value="suspended">Suspendido</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="h-9 w-[150px]">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={onlineFilter}
              onValueChange={(v) => {
                setOnlineFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue placeholder="Disponibilidad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="offline">Offline</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabla */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Negocio</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Online</TableHead>
                  <TableHead className="text-right">Rating</TableHead>
                  <TableHead className="text-right">Trabajos</TableHead>
                  <TableHead className="text-right">Comisión</TableHead>
                  <TableHead>Última ubicación</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-sm text-muted-foreground">
                      Cargando…
                    </TableCell>
                  </TableRow>
                ) : paged.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-sm text-muted-foreground">
                      Sin proveedores que coincidan con los filtros.
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((r) => (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer"
                      onClick={() => setDetailId(r.id)}
                    >
                      <TableCell className="font-medium text-foreground">
                        {r.business_name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-normal">
                          {r.type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(r.status)}>{r.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex h-2 w-2 rounded-full ${
                            r.is_online ? "bg-emerald-500" : "bg-muted-foreground/40"
                          }`}
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3" />
                          {Number(r.rating ?? 0).toFixed(2)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.total_jobs}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Number(r.commission_pct ?? 0).toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {r.last_location_at
                          ? new Date(r.last_location_at).toLocaleString()
                          : "—"}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <ProviderRowActions
                          provider={{
                            id: r.id,
                            status: r.status,
                            business_name: r.business_name,
                          }}
                          onView={() => setDetailId(r.id)}
                          onEditCommission={() =>
                            setCommissionTarget({ id: r.id, pct: Number(r.commission_pct ?? 15) })
                          }
                          onChanged={load}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
              <span>
                {filtered.length} resultados · página {page + 1} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ProviderDetailDrawer
        providerId={detailId}
        open={!!detailId}
        onOpenChange={(v) => !v && setDetailId(null)}
        onChanged={load}
        onEditCommission={(id, pct) => setCommissionTarget({ id, pct })}
      />

      {commissionTarget && (
        <UpdateCommissionDialog
          open={!!commissionTarget}
          onOpenChange={(v) => !v && setCommissionTarget(null)}
          providerId={commissionTarget.id}
          currentPct={commissionTarget.pct}
          onSaved={load}
        />
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: string;
}) {
  return (
    <Card>
      <CardContent className="p-3">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className={`mt-1 text-2xl font-semibold tabular-nums ${accent ?? "text-foreground"}`}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}
