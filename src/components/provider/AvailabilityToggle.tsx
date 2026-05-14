import { Power } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  online: boolean;
  busy?: boolean;
  onToggle: (next: boolean) => void;
  label?: string;
}

export function AvailabilityToggle({ online, busy, onToggle, label }: Props) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onToggle(!online)}
      className={cn(
        "w-full surface-float rounded-2xl px-4 py-3 flex items-center gap-3 transition-all",
        "active:scale-[0.99]",
        online ? "ring-2 ring-success/50" : "ring-1 ring-border"
      )}
    >
      <span
        className={cn(
          "h-11 w-11 rounded-xl grid place-items-center text-white shrink-0 transition-colors",
          online ? "bg-success" : "bg-muted-foreground/40"
        )}
      >
        <Power className="h-5 w-5" />
      </span>
      <div className="flex-1 text-left min-w-0">
        <p className="font-semibold text-sm leading-tight">
          {label ?? (online ? "Disponible para servicios" : "Conectarme")}
        </p>
        <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
          {online ? "Recibirás solicitudes en tu zona" : "Activa para empezar a recibir solicitudes"}
        </p>
      </div>
      <span
        className={cn(
          "h-6 w-11 rounded-full p-0.5 transition-colors shrink-0",
          online ? "bg-success" : "bg-muted"
        )}
      >
        <span
          className={cn(
            "block h-5 w-5 rounded-full bg-white shadow transition-transform",
            online && "translate-x-5"
          )}
        />
      </span>
    </button>
  );
}
