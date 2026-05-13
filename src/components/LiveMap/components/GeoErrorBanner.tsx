import { AlertTriangle, Locate, MapPinned, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SUPPORT_HREF, SUPPORT_PHONE_DISPLAY } from "@/lib/support";
import type { GeoErrorInfo } from "../types";

interface Props {
  error: GeoErrorInfo;
  onRetry: () => void;
}

export function GeoErrorBanner({ error, onRetry }: Props) {
  return (
    <div className="absolute top-[5.5rem] inset-x-3 z-[9] rounded-2xl bg-card/95 backdrop-blur-xl border border-destructive/30 shadow-lg p-3.5 flex flex-col gap-3 animate-in fade-in slide-in-from-top-2">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-full bg-destructive/10 grid place-items-center shrink-0">
          <AlertTriangle className="h-4 w-4 text-destructive" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{error.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{error.detail}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={onRetry} className="gap-1.5 h-9 rounded-full">
          <Locate className="h-3.5 w-3.5" />
          Reintentar
        </Button>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-3 h-9 text-[12px] text-muted-foreground">
          <MapPinned className="h-3.5 w-3.5 text-primary" />
          Toca el mapa para fijar tu ubicación
        </div>
        <a
          href={SUPPORT_HREF}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3 h-9 text-[12px] font-medium active:scale-95 transition-transform motion-reduce:transition-none"
          aria-label={`Llamar a soporte ${SUPPORT_PHONE_DISPLAY}`}
        >
          <Phone className="h-3.5 w-3.5" />
          Soporte 24/7
        </a>
      </div>
    </div>
  );
}
