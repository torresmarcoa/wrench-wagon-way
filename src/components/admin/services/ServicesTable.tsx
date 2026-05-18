import { useState } from "react";
import { ChevronLeft, ChevronRight, Search, Loader2, Inbox } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FilterBar } from "@/components/admin/FilterBar";
import { Input } from "@/components/ui/input";
import {
  useServicesQuery, ServicesFilters, ServiceRow, computeEta,
} from "@/lib/admin/useServicesQuery";

const STATUS_OPTS = [
  { value: "pending", label: "Pendiente" },
  { value: "accepted", label: "Aceptado" },
  { value: "en_route", label: "En camino" },
  { value: "arrived", label: "Arribó" },
  { value: "in_progress", label: "En curso" },
  { value: "completed", label: "Completado" },
  { value: "cancelled", label: "Cancelado" },
];

const TYPE_OPTS = [
  { value: "grua", label: "Grúa" },
  { value: "ambulancia", label: "Ambulancia" },
  { value: "librador", label: "Librador" },
  { value: "mecanico", label: "Mecánico" },
];

const RANGE_OPTS = [
  { value: "1d", label: "Hoy" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "all", label: "Todo" },
];

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function fmtMoney(n?: number | null) {
  if (!n) return "—";
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);
}

interface Props {
  onRowClick: (row: ServiceRow) => void;
  selectedId?: string | null;
  /** When true, render only emergency/active rows (used by dispatch view). */
  emergencyOnly?: boolean;
}

export function ServicesTable({ onRowClick, selectedId, emergencyOnly }: Props) {
  const [filters, setFilters] = useState<ServicesFilters>({
    range: emergencyOnly ? "all" : "7d",
    status: emergencyOnly ? ["pending", "accepted", "en_route", "in_progress"] : [],
  });
  const [page, setPage] = useState(0);
  const [pageSize] = useState(25);
  const [search, setSearch] = useState("");

  const { rows, total, loading, pageCount } = useServicesQuery(
    { ...filters, search }, page, pageSize,
  );

  const hasActive = !!(filters.status?.length || filters.type?.length || (filters.range && filters.range !== "7d"));

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="admin-card flex flex-col gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[hsl(var(--admin-muted))]" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              placeholder="ID, dirección, notas…"
              className="h-8 border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] pl-7 text-[12.5px]"
            />
          </div>
          <span className="text-[11px] text-[hsl(var(--admin-muted))]">
            <span className="tabular-nums font-medium text-[hsl(var(--admin-fg-soft))]">{total}</span> resultado{total === 1 ? "" : "s"}
          </span>
        </div>
        <FilterBar
          hasActive={hasActive}
          onClearAll={() => { setFilters({ range: "7d" }); setPage(0); }}
          groups={[
            {
              label: "Periodo",
              options: RANGE_OPTS,
              active: [filters.range ?? "7d"],
              multi: false,
              onChange: (vals) => { setFilters((f) => ({ ...f, range: (vals[0] as any) ?? "all" })); setPage(0); },
            },
            {
              label: "Estado",
              options: STATUS_OPTS,
              active: filters.status ?? [],
              onChange: (vals) => { setFilters((f) => ({ ...f, status: vals })); setPage(0); },
            },
            {
              label: "Tipo",
              options: TYPE_OPTS,
              active: filters.type ?? [],
              onChange: (vals) => { setFilters((f) => ({ ...f, type: vals })); setPage(0); },
            },
          ]}
        />
      </div>

      {/* Table */}
      <div className="admin-table-wrap">
        <div className="admin-scroll-x max-h-[calc(100svh-22rem)] overflow-y-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th className="w-[110px]">ID</th>
                <th>Cliente</th>
                <th>Proveedor</th>
                <th className="w-[90px]">Tipo</th>
                <th className="w-[130px]">Estado</th>
                <th className="w-[70px]">ETA</th>
                <th className="w-[100px]">Precio</th>
                <th className="w-[80px]">Pago</th>
                <th className="w-[80px]">Creado</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <Loader2 className="mx-auto h-4 w-4 animate-spin text-[hsl(var(--admin-muted))]" />
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-[hsl(var(--admin-muted))]">
                      <Inbox className="h-5 w-5" />
                      <p className="text-xs">No hay servicios que coincidan con los filtros.</p>
                    </div>
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const eta = computeEta(r);
                return (
                  <tr
                    key={r.id}
                    data-selected={selectedId === r.id}
                    onClick={() => onRowClick(r)}
                  >
                    <td>
                      <code className="font-mono text-[11.5px] text-[hsl(var(--admin-muted-strong))]">
                        {r.id.slice(0, 8)}
                      </code>
                    </td>
                    <td>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[hsl(var(--admin-fg))]">
                          {r.client_name ?? "—"}
                        </p>
                        {r.origin_address && (
                          <p className="truncate text-[11px] text-[hsl(var(--admin-muted))]">{r.origin_address}</p>
                        )}
                      </div>
                    </td>
                    <td>
                      {r.provider_name ? (
                        <span className="text-[12.5px] text-[hsl(var(--admin-fg-soft))]">{r.provider_name}</span>
                      ) : (
                        <span className="text-[12px] italic text-[hsl(var(--admin-muted))]">sin asignar</span>
                      )}
                    </td>
                    <td>
                      <span className="capitalize text-[12.5px] text-[hsl(var(--admin-fg-soft))]">{r.service_type}</span>
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="tabular-nums text-[12px] text-[hsl(var(--admin-muted-strong))]">
                      {eta ? `${eta}m` : "—"}
                    </td>
                    <td className="tabular-nums text-[12.5px] font-medium text-[hsl(var(--admin-fg))]">
                      {fmtMoney(r.final_price ?? r.quoted_price)}
                    </td>
                    <td>
                      <span className="capitalize text-[12px] text-[hsl(var(--admin-fg-soft))]">{r.payment_method}</span>
                    </td>
                    <td className="tabular-nums text-[11.5px] text-[hsl(var(--admin-muted))]" title={new Date(r.created_at).toLocaleString()}>
                      hace {timeAgo(r.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] px-3 py-2 text-[11.5px] text-[hsl(var(--admin-muted))]">
          <span>
            Página <span className="tabular-nums font-medium text-[hsl(var(--admin-fg-soft))]">{page + 1}</span> de <span className="tabular-nums">{pageCount}</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[hsl(var(--admin-border))] bg-white disabled:opacity-40 hover:bg-[hsl(var(--admin-subtle-2))]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={page >= pageCount - 1}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[hsl(var(--admin-border))] bg-white disabled:opacity-40 hover:bg-[hsl(var(--admin-subtle-2))]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
