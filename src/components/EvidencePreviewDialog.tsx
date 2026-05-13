import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Mic } from "lucide-react";

type Item = {
  url: string;
  kind: "photo" | "video" | "audio";
  type?: string;
  durationSeconds?: number;
};

type Props = {
  item: Item;
  trigger: ReactNode;
  caption?: string;
};

/**
 * Diálogo de previsualización para evidencia adjunta:
 * - photo  → imagen ampliada
 * - video  → reproductor con controles
 * - audio  → reproductor de audio
 */
export function EvidencePreviewDialog({ item, trigger, caption }: Props) {
  const [open, setOpen] = useState(false);
  const title =
    item.kind === "photo" ? "Foto adjunta" : item.kind === "video" ? "Video adjunto" : "Nota de voz";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* asChild on trigger via wrapping span to avoid nested-button issues */}
      <span onClick={(e) => { e.stopPropagation(); setOpen(true); }} className="contents">
        {trigger}
      </span>
      <DialogContent className="max-w-lg p-0 overflow-hidden bg-background">
        <VisuallyHidden>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{caption ?? "Vista previa de la evidencia adjunta."}</DialogDescription>
        </VisuallyHidden>

        {item.kind === "photo" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt={caption ?? title} className="w-full max-h-[80vh] object-contain bg-black" />
        )}

        {item.kind === "video" && (
          <video
            src={item.url}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[80vh] bg-black"
          />
        )}

        {item.kind === "audio" && (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="h-12 w-12 rounded-2xl bg-accent-electric/10 grid place-items-center">
                <Mic className="h-6 w-6 text-accent-electric" />
              </span>
              <div>
                <p className="font-semibold">{title}</p>
                {caption && <p className="text-xs text-muted-foreground">{caption}</p>}
              </div>
            </div>
            <audio src={item.url} controls autoPlay className="w-full" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
