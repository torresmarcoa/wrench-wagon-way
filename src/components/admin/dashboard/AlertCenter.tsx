import { Link } from "react-router-dom";
import { AlertTriangle, AlertOctagon, Info, ArrowRight } from "lucide-react";
import { useAdminAlerts } from "@/lib/admin/useAdminAlerts";
import { cn } from "@/lib/utils";

const ICONS = {
  critical: AlertOctagon,
  warning: AlertTriangle,
  info: Info,
};

const STYLES = {
  critical: "border-[hsl(var(--admin-danger)/0.3)] bg-[hsl(var(--admin-danger-soft))] text-[hsl(var(--admin-danger))]",
  warning: "border-[hsl(var(--admin-warning)/0.3)] bg-[hsl(var(--admin-warning-soft))] text-[hsl(36_80%_30%)]",
  info: "border-[hsl(var(--admin-accent)/0.25)] bg-[hsl(var(--admin-accent-soft))] text-[hsl(var(--admin-accent))]",
};

export function AlertCenter() {
  const alerts = useAdminAlerts();

  return (
    <div className="admin-card flex h-full flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Centro de alertas</h3>
        <span className="text-xs text-[hsl(var(--admin-muted))]">{alerts.length} activas</span>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {alerts.length === 0 && (
          <div className="flex h-full min-h-[140px] flex-col items-center justify-center text-center">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--admin-success-soft))] text-[hsl(var(--admin-success))]">
              <Info className="h-5 w-5" />
            </div>
            <p className="text-sm text-[hsl(var(--admin-muted))]">Todo en orden — sin alertas operativas.</p>
          </div>
        )}
        {alerts.map((a) => {
          const Icon = ICONS[a.severity];
          const Wrapper: any = a.href ? Link : "div";
          return (
            <Wrapper
              key={a.id}
              {...(a.href ? { to: a.href } : {})}
              className={cn(
                "group flex items-start gap-3 rounded-[var(--admin-radius-sm)] border px-3 py-2.5 transition hover:translate-x-0.5",
                STYLES[a.severity],
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-[hsl(var(--admin-fg))]">{a.title}</p>
                  {typeof a.count === "number" && (
                    <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-current">
                      {a.count}
                    </span>
                  )}
                </div>
                {a.detail && <p className="text-xs text-[hsl(var(--admin-muted))]">{a.detail}</p>}
              </div>
              {a.href && <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 opacity-50 transition group-hover:opacity-100" />}
            </Wrapper>
          );
        })}
      </div>
    </div>
  );
}
