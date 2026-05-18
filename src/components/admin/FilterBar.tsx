import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

/**
 * Generic chip-style filter bar for admin tables.
 * Stateless: parent controls active values.
 */
interface FilterGroup<T extends string> {
  label: string;
  options: { value: T; label: string; count?: number }[];
  active: T[];
  onChange: (next: T[]) => void;
  multi?: boolean;
}

export function FilterBar<T extends string = string>({
  groups, right, onClearAll, hasActive,
}: {
  groups: FilterGroup<T>[];
  right?: ReactNode;
  onClearAll?: () => void;
  hasActive?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {groups.map((g) => (
        <div key={g.label} className="flex items-center gap-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[hsl(var(--admin-muted))]">
            {g.label}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {g.options.map((o) => {
              const isActive = g.active.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  data-active={isActive}
                  onClick={() => {
                    if (g.multi === false) {
                      g.onChange(isActive ? [] : [o.value]);
                    } else {
                      g.onChange(isActive ? g.active.filter((v) => v !== o.value) : [...g.active, o.value]);
                    }
                  }}
                  className="admin-chip"
                >
                  {o.label}
                  {typeof o.count === "number" && (
                    <span className="rounded bg-white/60 px-1 text-[10px] tabular-nums opacity-70">{o.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {hasActive && onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className={cn(
            "inline-flex h-6 items-center gap-1 rounded-full border border-[hsl(var(--admin-border))] bg-white px-2 text-[11px] text-[hsl(var(--admin-muted))]",
            "hover:bg-[hsl(var(--admin-subtle))] hover:text-[hsl(var(--admin-fg))]",
          )}
        >
          <X className="h-3 w-3" /> Limpiar
        </button>
      )}
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}
