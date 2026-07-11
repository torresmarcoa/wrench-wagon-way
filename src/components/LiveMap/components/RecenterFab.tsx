import { LocateFixed, Locate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  onClick: () => void;
  following?: boolean;
}

export function RecenterFab({ onClick, following = false }: Props) {
  return (
    <Button
      size="icon"
      variant={following ? "default" : "secondary"}
      onClick={onClick}
      className={cn(
        "absolute right-3 top-3 rounded-full shadow-elevated z-10 transition-colors",
        following && "bg-primary text-primary-foreground hover:bg-primary/90"
      )}
      aria-label={following ? "Siguiendo tu ubicación (toca para detener)" : "Seguir mi ubicación"}
      aria-pressed={following}
      title={following ? "Siguiendo tu ubicación" : "Seguir mi ubicación"}
    >
      {following ? <LocateFixed className="h-4 w-4" /> : <Locate className="h-4 w-4" />}
    </Button>
  );
}
