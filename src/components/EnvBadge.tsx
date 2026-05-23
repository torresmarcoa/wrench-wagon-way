import { useState } from "react";
import { RefreshCw, ChevronUp, ChevronDown } from "lucide-react";
import { getEnvironment, ENV_LABEL } from "@/lib/environment";
import { useAuth } from "@/contexts/AuthContext";
import { useVersionCheck } from "@/hooks/use-version-check";
import { hardReload } from "@/lib/hard-reload";

export function EnvBadge() {
  const env = getEnvironment();
  const { roles } = useAuth();
  const isAdmin = roles?.includes("admin");
  const { currentVersion, remoteVersion, updateAvailable } = useVersionCheck();
  const [open, setOpen] = useState(false);
  const [reloading, setReloading] = useState(false);

  // Production users (non-admin) never see this.
  if (env === "production" && !isAdmin) return null;

  const tone =
    env === "local"
      ? "bg-slate-700 text-white"
      : env === "preview"
      ? "bg-amber-400 text-slate-900"
      : "bg-emerald-600 text-white";

  const onReload = async () => {
    setReloading(true);
    await hardReload();
  };

  return (
    <div className="fixed bottom-3 left-3 z-[60] flex flex-col items-start gap-1.5">
      {open && (
        <div className="mb-1 w-64 rounded-lg border border-border bg-background/95 p-3 text-[12px] shadow-xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-foreground">Entorno</span>
            <span className="font-mono text-[10.5px] uppercase text-muted-foreground">
              {ENV_LABEL[env]}
            </span>
          </div>
          <dl className="space-y-1 text-muted-foreground">
            <div className="flex justify-between gap-2">
              <dt>Versión cargada</dt>
              <dd className="truncate font-mono text-foreground">{currentVersion}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Versión remota</dt>
              <dd className="truncate font-mono text-foreground">{remoteVersion ?? "—"}</dd>
            </div>
            {updateAvailable && (
              <div className="rounded bg-amber-100 px-2 py-1 text-[11px] font-medium text-amber-900">
                Hay una versión más nueva publicada.
              </div>
            )}
          </dl>
          <button
            onClick={onReload}
            disabled={reloading}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md bg-foreground px-2 py-1.5 text-[12px] font-medium text-background hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} />
            Recarga limpia
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider shadow-md transition-opacity ${tone} ${
          env === "production" ? "opacity-70 hover:opacity-100" : "opacity-95"
        }`}
        title={`Entorno ${ENV_LABEL[env]} · ${currentVersion}`}
      >
        <span>{ENV_LABEL[env]}</span>
        {updateAvailable && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
      </button>
    </div>
  );
}
