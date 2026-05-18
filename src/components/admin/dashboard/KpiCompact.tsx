import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCompactProps {
  label: string;
  value: ReactNode;
  delta?: number | null;       // % change vs reference
  deltaLabel?: string;          // e.g. "vs ayer"
  /** When true, a positive delta is bad (e.g. cancellation rate, failures). */
  inverted?: boolean;
  hint?: string;
  href?: string;
  icon?: ReactNode;
  tone?: "default" | "warning" | "danger" | "success";
  loading?: boolean;
  sparkline?: number[];
}

const TONE_VALUE: Record<string, string> = {
  default: "text-[hsl(var(--admin-fg))]",
  warning: "text-[hsl(var(--admin-warning))]",
  danger: "text-[hsl(var(--admin-danger))]",
  success: "text-[hsl(var(--admin-success))]",
};

function Sparkline({ data }: { data: number[] }) {
  if (!data?.length) return null;
  const w = 64, h = 18;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const step = w / Math.max(data.length - 1, 1);
  const points = data.map((v, i) => `${i * step},${h - ((v - min) / range) * h}`).join(" ");
  const last = data[data.length - 1];
  const lastY = h - ((last - min) / range) * h;
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke="hsl(var(--admin-accent))"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={w} cy={lastY} r="1.6" fill="hsl(var(--admin-accent))" />
    </svg>
  );
}

export function KpiCompact({
  label, value, delta, deltaLabel = "vs ayer", inverted,
  hint, href, icon, tone = "default", loading, sparkline,
}: KpiCompactProps) {
  const hasDelta = typeof delta === "number" && Number.isFinite(delta);
  const positive = hasDelta && delta! > 0;
  const negative = hasDelta && delta! < 0;
  const good = inverted ? negative : positive;
  const bad = inverted ? positive : negative;
  const DeltaIcon = !hasDelta || delta === 0 ? Minus : positive ? ArrowUpRight : ArrowDownRight;
  const deltaColor = !hasDelta || delta === 0
    ? "text-[hsl(var(--admin-muted))]"
    : good ? "text-[hsl(var(--admin-success))]" : bad ? "text-[hsl(var(--admin-danger))]" : "text-[hsl(var(--admin-muted))]";

  const inner = (
    <div className="admin-kpi-compact group h-full">
      <div className="flex items-center justify-between gap-2">
        <span className="admin-kpi-label truncate">{label}</span>
        {icon && (
          <span className="flex h-5 w-5 items-center justify-center rounded text-[hsl(var(--admin-muted))]">
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className={cn("admin-kpi-value text-[19px] leading-none", TONE_VALUE[tone])}>
          {loading ? (
            <span className="inline-block h-5 w-12 animate-pulse rounded bg-[hsl(var(--admin-subtle-2))]" />
          ) : (
            value
          )}
        </span>
        {sparkline && sparkline.length > 1 && <Sparkline data={sparkline} />}
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        {hasDelta ? (
          <span className={cn("inline-flex items-center gap-0.5 tabular-nums", deltaColor)}>
            <DeltaIcon className="h-3 w-3" />
            {Math.abs(delta!).toFixed(delta! % 1 === 0 ? 0 : 1)}%
            <span className="ml-1 text-[hsl(var(--admin-muted))]">{deltaLabel}</span>
          </span>
        ) : hint ? (
          <span className="text-[hsl(var(--admin-muted))]">{hint}</span>
        ) : <span />}
      </div>
    </div>
  );

  return href ? <Link to={href} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--admin-accent-ring))] rounded-[var(--admin-radius-sm)]">{inner}</Link> : inner;
}
