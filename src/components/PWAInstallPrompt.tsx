import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, X, Share } from "lucide-react";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "libra-pwa-dismissed-at";
const DISMISS_DAYS = 7;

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

    // Already installed?
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if ((window.navigator as any).standalone) return;

    // Recently dismissed?
    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (dismissed && Date.now() - +dismissed < DISMISS_DAYS * 86400000) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iOS = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream;
    setIsIOS(iOS);

    if (iOS) {
      // iOS has no beforeinstallprompt — show manual hint after a delay
      const t = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(t);
    }

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferred(e as BIPEvent);
      setVisible(true);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", () => setVisible(false));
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
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Download className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Instala LIBRA</p>
            {isIOS ? (
              <p className="text-xs text-muted-foreground mt-1">
                Toca <Share className="inline h-3 w-3 mx-0.5" /> y luego "Añadir a pantalla de inicio".
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">
                Acceso rápido a emergencias desde tu pantalla de inicio.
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
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </Card>
    </div>
  );
}
