import { cn } from "@/lib/utils";

/**
 * Visual status badge for service_requests, payments, providers, incidents.
 * Subtle bg + dot. Designed for dense tables.
 */
export type StatusTone =
  | "pending" | "searching" | "assigned" | "en_route" | "arrived"
  | "in_progress" | "completed" | "cancelled" | "emergency"
  | "succeeded" | "failed" | "refunded" | "approved" | "suspended"
  | "online" | "offline" | "open" | "resolved" | "neutral";

const MAP: Record<StatusTone, { dot: string; bg: string; fg: string; label?: string }> = {
  pending:     { dot: "bg-amber-500",   bg: "bg-amber-500/10",  fg: "text-amber-700", label: "Pendiente" },
  searching:   { dot: "bg-amber-500",   bg: "bg-amber-500/10",  fg: "text-amber-700", label: "Buscando" },
  assigned:    { dot: "bg-sky-500",     bg: "bg-sky-500/10",    fg: "text-sky-700",   label: "Asignado" },
  en_route:    { dot: "bg-blue-500",    bg: "bg-blue-500/10",   fg: "text-blue-700",  label: "En camino" },
  arrived:     { dot: "bg-indigo-500",  bg: "bg-indigo-500/10", fg: "text-indigo-700",label: "Arribó" },
  in_progress: { dot: "bg-violet-500",  bg: "bg-violet-500/10", fg: "text-violet-700",label: "En curso" },
  completed:   { dot: "bg-emerald-500", bg: "bg-emerald-500/10",fg: "text-emerald-700", label: "Completado" },
  cancelled:   { dot: "bg-slate-400",   bg: "bg-slate-400/10",  fg: "text-slate-600", label: "Cancelado" },
  emergency:   { dot: "bg-red-500",     bg: "bg-red-500/10",    fg: "text-red-700",   label: "Emergencia" },
  succeeded:   { dot: "bg-emerald-500", bg: "bg-emerald-500/10",fg: "text-emerald-700", label: "Cobrado" },
  failed:      { dot: "bg-red-500",     bg: "bg-red-500/10",    fg: "text-red-700",   label: "Fallido" },
  refunded:    { dot: "bg-slate-400",   bg: "bg-slate-400/10",  fg: "text-slate-600", label: "Reembolsado" },
  approved:    { dot: "bg-emerald-500", bg: "bg-emerald-500/10",fg: "text-emerald-700", label: "Aprobado" },
  suspended:   { dot: "bg-red-500",     bg: "bg-red-500/10",    fg: "text-red-700",   label: "Suspendido" },
  online:      { dot: "bg-emerald-500", bg: "bg-emerald-500/10",fg: "text-emerald-700", label: "En línea" },
  offline:     { dot: "bg-slate-400",   bg: "bg-slate-400/10",  fg: "text-slate-600", label: "Fuera" },
  open:        { dot: "bg-amber-500",   bg: "bg-amber-500/10",  fg: "text-amber-700", label: "Abierto" },
  resolved:    { dot: "bg-emerald-500", bg: "bg-emerald-500/10",fg: "text-emerald-700", label: "Resuelto" },
  neutral:     { dot: "bg-slate-400",   bg: "bg-slate-400/10",  fg: "text-slate-600" },
};

/** Map raw service_request.status strings to a tone. */
export function statusToTone(s?: string | null): StatusTone {
  if (!s) return "neutral";
  const v = s.toLowerCase();
  if (v in MAP) return v as StatusTone;
  if (v.includes("emerg")) return "emergency";
  if (v.includes("camino") || v.includes("route")) return "en_route";
  if (v.includes("curso") || v.includes("progress")) return "in_progress";
  if (v.includes("complet")) return "completed";
  if (v.includes("cancel")) return "cancelled";
  if (v.includes("asign") || v.includes("accept")) return "assigned";
  if (v.includes("pend")) return "pending";
  if (v.includes("succe")) return "succeeded";
  if (v.includes("fail")) return "failed";
  return "neutral";
}

interface Props {
  tone?: StatusTone;
  status?: string | null;
  label?: string;
  size?: "xs" | "sm";
  className?: string;
}

export function StatusBadge({ tone, status, label, size = "sm", className }: Props) {
  const t = tone ?? statusToTone(status);
  const cfg = MAP[t] ?? MAP.neutral;
  const text = label ?? cfg.label ?? status ?? "—";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium",
        cfg.bg, cfg.fg,
        size === "xs" ? "h-5 px-2 text-[10.5px]" : "h-[22px] px-2.5 text-[11.5px]",
        className,
      )}
    >
      <span className={cn("admin-status-dot", cfg.dot)} />
      {text}
    </span>
  );
}
