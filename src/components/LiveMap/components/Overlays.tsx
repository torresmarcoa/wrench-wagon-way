export function LocatingBadge() {
  return (
    <div className="absolute top-[5.75rem] left-1/2 -translate-x-1/2 z-[8] flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur-xl border border-border/60 shadow-lg pointer-events-none animate-in fade-in slide-in-from-top-2">
      <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
      <span className="text-xs font-medium text-foreground">Detectando ubicación…</span>
    </div>
  );
}

export function LoadingOverlay() {
  return (
    <div className="absolute inset-0 z-[5] grid place-items-center bg-gradient-to-br from-muted to-background pointer-events-none">
      <div className="flex flex-col items-center gap-2">
        <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        <span className="text-xs text-muted-foreground">Cargando mapa…</span>
      </div>
    </div>
  );
}

interface MapErrorOverlayProps {
  onRetry: () => void;
}

export function MapErrorOverlay({ onRetry }: MapErrorOverlayProps) {
  return (
    <div className="absolute inset-0 z-[5] grid place-items-center bg-background/95 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3 text-center px-6">
        <span className="text-sm font-medium">No se pudo cargar el mapa</span>
        <span className="text-xs text-muted-foreground">
          Verifica tu conexión e intenta de nuevo.
        </span>
        <button
          onClick={onRetry}
          className="px-4 h-9 rounded-full bg-primary text-primary-foreground text-sm font-medium"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
