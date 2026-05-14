import { SERVICES, type ServiceType } from "@/lib/services";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

interface Props {
  active: Set<ServiceType>;
  onToggle: (type: ServiceType, next: boolean) => void;
  busy?: boolean;
}

export function ServicesPicker({ active, onToggle, busy }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {SERVICES.map((s) => {
        const Icon = s.icon;
        const isActive = active.has(s.type);
        return (
          <button
            key={s.type}
            type="button"
            disabled={busy}
            onClick={() => onToggle(s.type, !isActive)}
            className={cn(
              "relative rounded-2xl p-3 text-left transition-all active:scale-[0.98]",
              "border-2",
              isActive
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-border bg-card opacity-80"
            )}
          >
            <div className="flex items-start justify-between">
              <span className={cn("h-10 w-10 rounded-xl grid place-items-center text-white", s.color)}>
                <Icon className="h-5 w-5" />
              </span>
              {isActive && (
                <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground grid place-items-center">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </div>
            <p className="font-semibold text-sm mt-2">{s.label}</p>
            <p className="text-[10px] text-muted-foreground line-clamp-1">
              ${s.baseFee} base{s.perKm ? ` · $${s.perKm}/km` : ""}
            </p>
          </button>
        );
      })}
    </div>
  );
}
