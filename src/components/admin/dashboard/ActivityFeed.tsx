import { useAdminActivity } from "@/lib/admin/useAdminActivity";
import {
  CheckCircle2, XCircle, CreditCard, AlertCircle, Truck, Plus, BadgeCheck, LifeBuoy,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, any> = {
  request_created: Plus,
  request_completed: CheckCircle2,
  request_cancelled: XCircle,
  provider_approved: BadgeCheck,
  provider_pending: Truck,
  payment_succeeded: CreditCard,
  payment_failed: AlertCircle,
  membership_activated: BadgeCheck,
  incident_opened: LifeBuoy,
};

const SEV: Record<string, string> = {
  info: "bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-accent))]",
  success: "bg-[hsl(var(--admin-success-soft))] text-[hsl(var(--admin-success))]",
  warning: "bg-[hsl(var(--admin-warning-soft))] text-[hsl(36_80%_30%)]",
  danger: "bg-[hsl(var(--admin-danger-soft))] text-[hsl(var(--admin-danger))]",
};

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `hace ${s}s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)}m`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString();
}

export function ActivityFeed() {
  const items = useAdminActivity(40);

  return (
    <div className="admin-card flex h-full flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Actividad reciente</h3>
          <span className="admin-pulse-dot" />
        </div>
        <span className="text-xs text-[hsl(var(--admin-muted))]">últimas 24 h</span>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto pr-1">
        {items.length === 0 && (
          <p className="py-8 text-center text-sm text-[hsl(var(--admin-muted))]">Sin actividad reciente.</p>
        )}
        {items.map((it) => {
          const Icon = ICONS[it.kind] ?? Plus;
          return (
            <div key={it.id} className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-[hsl(var(--admin-subtle))]">
              <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", SEV[it.severity])}>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[hsl(var(--admin-fg))]">{it.title}</p>
                {it.detail && <p className="truncate text-xs text-[hsl(var(--admin-muted))]">{it.detail}</p>}
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-[hsl(var(--admin-muted))]">{timeAgo(it.at)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
