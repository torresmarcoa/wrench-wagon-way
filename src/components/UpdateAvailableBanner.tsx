import { useState } from "react";
import { RefreshCw, X, Sparkles } from "lucide-react";
import { useVersionCheck } from "@/hooks/use-version-check";
import { hardReload } from "@/lib/hard-reload";
import { Button } from "@/components/ui/button";

export function UpdateAvailableBanner() {
  const { updateAvailable } = useVersionCheck();
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);

  if (!updateAvailable || dismissed) return null;

  const onUpdate = async () => {
    setReloading(true);
    await hardReload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center bg-primary px-3 py-2 text-primary-foreground shadow-md"
    >
      <div className="flex w-full max-w-3xl items-center gap-3">
        <Sparkles className="h-4 w-4 shrink-0" />
        <p className="flex-1 text-sm font-medium">
          Hay una nueva versión disponible. Actualiza para evitar errores.
        </p>
        <Button
          size="sm"
          variant="secondary"
          onClick={onUpdate}
          disabled={reloading}
          className="h-8 gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} />
          Actualizar
        </Button>
        <button
          aria-label="Cerrar"
          onClick={() => setDismissed(true)}
          className="rounded p-1 text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
