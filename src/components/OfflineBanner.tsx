import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-[60] bg-warning text-warning-foreground text-xs sm:text-sm py-2 px-4 flex items-center justify-center gap-2 shadow-card"
    >
      <WifiOff className="h-4 w-4" />
      <span>Sin conexión — algunas funciones pueden no estar disponibles.</span>
    </div>
  );
}
