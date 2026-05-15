import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { AlertTriangle, Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DispatchRequest, StatusFilter } from "@/lib/admin/useDispatch";
import { ACTIVE_STATUSES } from "@/lib/admin/useDispatch";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  accepted: "Aceptado",
  in_progress: "En curso",
  arriving: "En camino",
  on_site: "En sitio",
};

const STATUS_TONE: Record<string, string> = {
  pending: "bg-[hsl(var(--admin-warning-soft))] text-[hsl(var(--admin-warning))]",
  accepted: "bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-accent))]",
  in_progress: "bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-navy))]",
  arriving: "bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-navy))]",
  on_site: "bg-[hsl(var(--admin-success-soft))] text-[hsl(var(--admin-success))]",
};

interface Props {
  requests: DispatchRequest[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
}

export function DispatchQueue({ requests, selectedId, onSelect, loading }: Props) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (!ACTIVE_STATUSES.includes(r.status)) return false;
      if (filter === "pending" && r.status !== "pending") return false;
      if (filter === "accepted" && r.status !== "accepted") return false;
      if (filter === "in_progress" && !["in_progress", "arriving", "on_site"].includes(r.status)) return false;
      if (filter === "emergency" && r.service_type !== "ambulancia") return false;
      if (q.trim()) {
        const needle = q.toLowerCase();
        const hay = `${r.id} ${r.origin_address ?? ""} ${r.service_type} ${r.notes ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [requests, q, filter]);

  const counts = useMemo(() => {
    return {
      all: requests.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
      pending: requests.filter((r) => r.status === "pending").length,
      accepted: requests.filter((r) => r.status === "accepted").length,
      in_progress: requests.filter((r) => ["in_progress", "arriving", "on_site"].includes(r.status)).length,
      emergency: requests.filter((r) => r.service_type === "ambulancia" && ACTIVE_STATUSES.includes(r.status)).length,
    };
  }, [requests]);

  return (
    <div className="admin-card flex h-full min-h-[420px] flex-col overflow-hidden p-0">
      <div className="border-b border-[hsl(var(--admin-border))] p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-semibold text-[hsl(var(--admin-fg))]">Cola operativa</div>
          <span className="text-xs text-[hsl(var(--admin-muted))]">{filtered.length} activos</span>
        </div>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar dirección, tipo, ID…"
          className="h-8 text-xs"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {([
            ["all", `Todos · ${counts.all}`],
            ["pending", `Pendientes · ${counts.pending}`],
            ["accepted", `Aceptados · ${counts.accepted}`],
            ["in_progress", `En curso · ${counts.in_progress}`],
            ["emergency", `Emergencia · ${counts.emergency}`],
          ] as [StatusFilter, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                filter === k
                  ? "border-[hsl(var(--admin-navy))] bg-[hsl(var(--admin-navy))] text-white"
                  : "border-[hsl(var(--admin-border))] text-[hsl(var(--admin-muted))] hover:bg-[hsl(var(--admin-subtle))]"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-scroll-x flex-1 overflow-y-auto">
        {loading && (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-md bg-[hsl(var(--admin-subtle))]" />
            ))}
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="p-8 text-center text-xs text-[hsl(var(--admin-muted))]">Sin solicitudes activas</div>
        )}
        <ul className="divide-y divide-[hsl(var(--admin-border))]">
          {filtered.map((r) => {
            const selected = r.id === selectedId;
            const isEmergency = r.service_type === "ambulancia";
            const unassigned = !r.provider_id && r.status === "pending";
            return (
              <li key={r.id}>
                <button
                  onClick={() => onSelect(r.id)}
                  className={cn(
                    "flex w-full items-start gap-2 px-3 py-2.5 text-left text-xs transition",
                    selected ? "bg-[hsl(var(--admin-accent-soft))]" : "hover:bg-[hsl(var(--admin-subtle))]"
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 h-2 w-2 shrink-0 rounded-full",
                      isEmergency ? "bg-[hsl(var(--admin-danger))]" : unassigned ? "bg-[hsl(var(--admin-warning))]" : "bg-[hsl(var(--admin-success))]"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium capitalize text-[hsl(var(--admin-fg))]">{r.service_type}</span>
                      {isEmergency && (
                        <AlertTriangle className="h-3 w-3 text-[hsl(var(--admin-danger))]" />
                      )}
                      <span
                        className={cn(
                          "ml-auto rounded px-1.5 py-0.5 text-[10px] font-medium",
                          STATUS_TONE[r.status] ?? "bg-[hsl(var(--admin-subtle))] text-[hsl(var(--admin-muted))]"
                        )}
                      >
                        {STATUS_LABEL[r.status] ?? r.status}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 truncate text-[hsl(var(--admin-muted))]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{r.origin_address ?? `${r.origin_lat.toFixed(3)}, ${r.origin_lng.toFixed(3)}`}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[hsl(var(--admin-muted))]">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(r.created_at), { addSuffix: true, locale: es })}
                      {unassigned && <span className="ml-2 font-semibold text-[hsl(var(--admin-warning))]">Sin asignar</span>}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
