import { Locate } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onClick: () => void;
}

export function RecenterFab({ onClick }: Props) {
  return (
    <Button
      size="icon"
      variant="secondary"
      onClick={onClick}
      className="absolute right-3 top-3 rounded-full shadow-elevated z-10"
      aria-label="Centrar en mi ubicación"
    >
      <Locate className="h-4 w-4" />
    </Button>
  );
}
