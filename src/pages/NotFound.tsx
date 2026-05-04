import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { WifiOff, Home, RefreshCw } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    console.warn("Route not found:", location.pathname, "| online:", navigator.onLine);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="text-center max-w-md">
        {offline ? (
          <>
            <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-warning/15 text-warning">
              <WifiOff className="h-8 w-8" />
            </div>
            <h1 className="mb-2 text-2xl font-bold">Sin conexión</h1>
            <p className="mb-6 text-muted-foreground">
              No pudimos cargar esta página. Revisa tu internet e inténtalo de nuevo.
            </p>
            <div className="flex gap-2 justify-center">
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="h-4 w-4 mr-2" /> Reintentar
              </Button>
              <Button variant="outline" asChild>
                <Link to="/"><Home className="h-4 w-4 mr-2" /> Inicio</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1 className="mb-2 text-5xl font-bold">404</h1>
            <p className="mb-6 text-muted-foreground">No encontramos la página que buscas.</p>
            <Button asChild>
              <Link to="/"><Home className="h-4 w-4 mr-2" /> Volver al inicio</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default NotFound;
