import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, X, Share, Plus } from "lucide-react";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "libra-pwa-dismissed-at";
const DISMISS_DAYS = 7;

function detectIOS() {
  const ua = window.navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
  // iPadOS 13+ reports as Mac but supports touch
  const iPadOS =
    navigator.platform === "MacIntel" && (navigator as any).maxTouchPoints > 1;
  return iOS || iPadOS;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
}

export function PWAInstallPrompt() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Skip in iframe / Lovable preview
    try {
      if (window.self !== window.top) return;
    } catch {
      return;
    }
    const host = window.location.hostname;
    if (host.includes("id-preview--") || host.includes("lovableproject.com")) return;

    if (isStandalone()) return;

    const dismissed = localStorage.getItem(DISMISS_KEY);
    const recentlyDismissed =
      dismissed && Date.now() - +dismissed < DISMISS_DAYS * 86400000;

    const iOS = detectIOS();
    setIsIOS(iOS);

    if (iOS) {
      if (recentlyDismissed) return;
      const t = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(t);
    }

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferred(e as BIPEvent);
      if (!recentlyDismissed) setVisible(true);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", () => {
      setVisible(false);
      setDeferred(null);
    });
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, Date.now().toString());
    setVisible(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md">
      <Card className="p-4 shadow-elevated border-primary/20 bg-card">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
            <Download className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Instala LIBRA en tu pantalla de inicio</p>
            {isIOS ? (
              <div className="text-xs text-muted-foreground mt-2 space-y-1">
                <p>Para instalarla en iPhone/iPad con Safari:</p>
                <p className="flex items-center gap-1">
                  1. Toca <Share className="inline h-3.5 w-3.5 mx-0.5" /> (Compartir)
                </p>
                <p className="flex items-center gap-1">
                  2. Selecciona <Plus className="inline h-3.5 w-3.5 mx-0.5" /> "Añadir a pantalla de inicio"
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">
                Acceso instantáneo a emergencias, incluso con mala señal.
              </p>
            )}
            {!isIOS && (
              <Button size="sm" className="mt-3" onClick={install}>
                Instalar app
              </Button>
            )}
          </div>
          <button
            onClick={dismiss}
            aria-label="Cerrar"
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </Card>
    </div>
  );
}
