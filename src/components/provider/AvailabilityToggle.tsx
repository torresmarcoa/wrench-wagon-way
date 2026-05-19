import { Power } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  online: boolean;
  busy?: boolean;
  onToggle: (next: boolean) => void;
  label?: string;
  compact?: boolean;
}

/** Operational availability toggle (dark op theme). */
export function AvailabilityToggle({ online, busy, onToggle, label, compact }: Props) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onToggle(!online)}
      className={cn(
        "w-full op-panel flex items-center gap-3 transition-all active:scale-[0.99]",
        compact ? "px-3 py-2" : "px-4 py-3",
      )}
      style={{
        background: online ? "hsl(var(--op-green-soft))" : "hsl(var(--op-panel))",
        borderColor: online ? "hsl(var(--op-green) / 0.45)" : "hsl(var(--op-line))",
      }}
    >
      <span
        className={cn(
          "h-11 w-11 rounded-xl grid place-items-center shrink-0 transition-colors",
        )}
        style={{
          background: online ? "hsl(var(--op-green))" : "hsl(var(--op-panel-2))",
          color: online ? "hsl(152 70% 8%)" : "hsl(var(--op-muted))",
          boxShadow: online ? "0 8px 20px -8px hsl(var(--op-green) / 0.6)" : "none",
        }}
      >
        <Power className="h-5 w-5" />
      </span>
      <div className="flex-1 text-left min-w-0">
        <p className="font-bold text-sm leading-tight uppercase tracking-wide" style={{ color: "hsl(var(--op-fg))" }}>
          {label ?? (online ? "En servicio" : "Conectarme")}
        </p>
        <p className="text-[11px] leading-tight mt-0.5" style={{ color: "hsl(var(--op-muted))" }}>
          {online ? "Recibiendo solicitudes en tu zona" : "Toca para empezar a recibir trabajos"}
        </p>
      </div>
      <span
        className="h-6 w-11 rounded-full p-0.5 transition-colors shrink-0"
        style={{ background: online ? "hsl(var(--op-green))" : "hsl(var(--op-panel-2))" }}
      >
        <span
          className={cn(
            "block h-5 w-5 rounded-full bg-white shadow transition-transform",
            online && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
