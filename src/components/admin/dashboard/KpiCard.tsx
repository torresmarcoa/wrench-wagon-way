import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  href?: string;
  tone?: "default" | "success" | "warning" | "danger";
  icon?: ReactNode;
  loading?: boolean;
}

const TONE: Record<string, string> = {
  default: "text-[hsl(var(--admin-fg))]",
  success: "text-[hsl(var(--admin-success))]",
  warning: "text-[hsl(var(--admin-warning))]",
  danger: "text-[hsl(var(--admin-danger))]",
};

export function KpiCard({ label, value, hint, href, tone = "default", icon, loading }: KpiCardProps) {
  const inner = (
    <div className="admin-card group flex h-full min-w-[180px] flex-col justify-between gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-[hsl(var(--admin-muted))]">
          {label}
        </span>
        {icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[hsl(var(--admin-subtle))] text-[hsl(var(--admin-navy))]">
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className={cn("admin-kpi-value text-2xl font-semibold", TONE[tone])}>
          {loading ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-[hsl(var(--admin-subtle))]" /> : value}
        </span>
        {href && (
          <ArrowUpRight className="h-4 w-4 text-[hsl(var(--admin-muted))] opacity-0 transition group-hover:opacity-100" />
        )}
      </div>
      {hint && <p className="text-xs text-[hsl(var(--admin-muted))]">{hint}</p>}
    </div>
  );
  return href ? <Link to={href} className="block h-full">{inner}</Link> : inner;
}
