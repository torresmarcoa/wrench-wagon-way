import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Image as ImageIcon, Mic, Video as VideoIcon, ExternalLink, FileText, Trash2, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EvidencePreviewDialog } from "@/components/EvidencePreviewDialog";

export type EvidenceItem = {
  id: string;
  user_id: string;
  request_id: string | null;
  kind: "photo" | "video" | "audio";
  storage_path: string;
  mime_type: string | null;
  duration_seconds: number | null;
  created_at: string;
  signedUrl?: string;
  // joins opcionales
  client_name?: string | null;
  service_type?: string | null;
};

const FILTERS = [
  { k: "all", label: "Todo" },
  { k: "photo", label: "Fotos" },
  { k: "video", label: "Videos" },
  { k: "audio", label: "Voz" },
] as const;

type Filter = (typeof FILTERS)[number]["k"];

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}
function fmtDuration(s: number | null) {
  if (!s) return null;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function EvidenceFilters({ filter, onChange }: { filter: Filter; onChange: (f: Filter) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {FILTERS.map((f) => (
        <button
          key={f.k}
          onClick={() => onChange(f.k)}
          className={cn(
            "px-4 h-9 rounded-full text-xs font-semibold border transition shrink-0",
            filter === f.k
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card border-border text-muted-foreground hover:bg-muted/40",
          )}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

export function useEvidenceFilter(initial: Filter = "all") {
  const [filter, setFilter] = useState<Filter>(initial);
  const apply = (rows: EvidenceItem[]) =>
    useMemo(() => (filter === "all" ? rows : rows.filter((r) => r.kind === filter)), [rows, filter]);
  return { filter, setFilter, apply };
}

export function EvidenceCard({
  item,
  onDelete,
  showRequestLink = true,
  showClient = false,
  requireTextToDelete,
}: {
  item: EvidenceItem;
  /** Si se omite, no se muestra el botón eliminar. Si la evidencia ya está vinculada a un request_id, el borrado queda bloqueado aunque se pase. */
  onDelete?: (item: EvidenceItem) => void | Promise<void>;
  showRequestLink?: boolean;
  showClient?: boolean;
  /** Si se define, el usuario debe tipear este texto para confirmar el borrado. */
  requireTextToDelete?: string;
}) {
  const Icon = item.kind === "photo" ? ImageIcon : item.kind === "video" ? VideoIcon : Mic;
  const accent =
    item.kind === "photo" ? "text-primary" : item.kind === "video" ? "text-success" : "text-accent-electric";
  const isLocked = !!item.request_id;
  const canDelete = !!onDelete && !isLocked;

  return (
    <div className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden">
      <div className="flex gap-3 p-3">
        {item.signedUrl ? (
          <EvidencePreviewDialog
            item={{ url: item.signedUrl, kind: item.kind, type: item.mime_type ?? undefined, durationSeconds: item.duration_seconds ?? undefined }}
            caption={fmtDate(item.created_at)}
            trigger={
              <button
                type="button"
                aria-label={`Ver ${item.kind === "photo" ? "foto" : item.kind === "video" ? "video" : "nota de voz"}`}
                className="h-20 w-20 rounded-xl overflow-hidden bg-muted shrink-0 grid place-items-center relative focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {item.kind === "photo" ? (
                  <img src={item.signedUrl} alt="Evidencia" className="w-full h-full object-cover" />
                ) : item.kind === "video" ? (
                  <>
                    <video src={item.signedUrl} className="w-full h-full object-cover pointer-events-none" muted />
                    <span className="absolute inset-0 grid place-items-center bg-black/30">
                      <span className="h-7 w-7 rounded-full bg-background/90 grid place-items-center text-foreground text-xs">▶</span>
                    </span>
                  </>
                ) : (
                  <Mic className="h-8 w-8 text-accent-electric" />
                )}
              </button>
            }
          />
        ) : (
          <div className="h-20 w-20 rounded-xl overflow-hidden bg-muted shrink-0 grid place-items-center">
            <Mic className="h-8 w-8 text-accent-electric" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Icon className={cn("h-3.5 w-3.5", accent)} />
            <p className="text-sm font-semibold">
              {item.kind === "photo" ? "Foto" : item.kind === "video" ? "Video" : "Nota de voz"}
              {fmtDuration(item.duration_seconds) && (
                <span className="text-muted-foreground font-normal"> · {fmtDuration(item.duration_seconds)}</span>
              )}
            </p>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">{fmtDate(item.created_at)}</p>
          {showClient && item.client_name && (
            <p className="text-[11px] text-foreground/80 mt-0.5 truncate">Cliente: {item.client_name}</p>
          )}
          {showRequestLink && item.request_id ? (
            <Link
              to={`/request/${item.request_id}`}
              className="text-[11px] text-primary font-semibold mt-1 inline-flex items-center gap-1"
            >
              <FileText className="h-3 w-3" /> Ver solicitud
              {item.service_type && <span className="text-muted-foreground font-normal"> · {item.service_type}</span>}
              <ExternalLink className="h-3 w-3" />
            </Link>
          ) : (
            showRequestLink && (
              <span className="text-[11px] text-muted-foreground mt-1 inline-block">Sin solicitud asociada</span>
            )
          )}
        </div>
        {onDelete && (
          isLocked ? (
            <div
              title="No se puede eliminar: ya está vinculada a una solicitud enviada."
              className="h-9 px-2 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground bg-muted/60 shrink-0"
            >
              <Lock className="h-3.5 w-3.5" /> Bloqueada
            </div>
          ) : (
            <ConfirmDialog
              title="¿Eliminar esta evidencia?"
              description={
                <>
                  Vas a eliminar permanentemente esta {item.kind === "photo" ? "foto" : item.kind === "video" ? "video" : "nota de voz"} subida el{" "}
                  <span className="font-semibold">{fmtDate(item.created_at)}</span>. No se puede recuperar.
                </>
              }
              confirmLabel="Sí, eliminar"
              destructive
              requireText={requireTextToDelete}
              onConfirm={() => onDelete(item)}
              trigger={
                <button
                  aria-label="Eliminar evidencia"
                  className="h-9 w-9 rounded-full grid place-items-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              }
            />
          )
        )}
      </div>
      {item.kind === "audio" && item.signedUrl && (
        <audio controls src={item.signedUrl} className="w-full px-3 pb-3" />
      )}
    </div>
  );
}

export async function signEvidenceUrls<T extends { storage_path: string; signedUrl?: string }>(
  supabase: any,
  items: T[],
  expiresInSeconds = 60 * 60 * 24,
): Promise<T[]> {
  if (!items.length) return items;
  const paths = items.map((r) => r.storage_path);
  const { data: signed } = await supabase.storage
    .from("support-attachments")
    .createSignedUrls(paths, expiresInSeconds);
  const map = new Map<string, string>((signed ?? []).map((s: any) => [s.path as string, s.signedUrl as string]));
  items.forEach((r) => (r.signedUrl = map.get(r.storage_path)));
  return items;
}
