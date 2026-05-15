import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Phone,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  cancelRequest,
  escalateToIncident,
  reassignProvider,
  updateRequestStatus,
  type DispatchProvider,
  type DispatchRequest,
} from "@/lib/admin/useDispatch";

interface Props {
  request: DispatchRequest | null;
  nearby: (DispatchProvider & { distance: number })[];
  selectedProviderId: string | null;
  onSelectProvider: (id: string | null) => void;
  onChange: () => void;
}

const STATUS_FLOW = ["pending", "accepted", "arriving", "on_site", "in_progress", "completed"];

export function DispatchDetail({ request, nearby, selectedProviderId, onSelectProvider, onChange }: Props) {
  const [client, setClient] = useState<{ full_name: string | null; phone: string | null } | null>(null);
  const [assigned, setAssigned] = useState<DispatchProvider | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setClient(null);
    setAssigned(null);
    if (!request) return;
    supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("id", request.client_id)
      .maybeSingle()
      .then(({ data }) => setClient(data));
    if (request.provider_id) {
      supabase
        .from("providers")
        .select("id, user_id, business_name, type, current_lat, current_lng, is_online, rating, status")
        .eq("id", request.provider_id)
        .maybeSingle()
        .then(({ data }) => setAssigned(data as DispatchProvider | null));
    }
  }, [request]);

  if (!request) {
    return (
      <div className="admin-card flex h-full min-h-[420px] flex-col items-center justify-center p-6 text-center text-xs text-[hsl(var(--admin-muted))]">
        Selecciona una solicitud activa para ver el detalle y las acciones de despacho.
      </div>
    );
  }

  const handleAssign = async (providerId: string) => {
    setBusy(true);
    const ok = await reassignProvider(request.id, providerId);
    setBusy(false);
    if (ok) onChange();
  };

  const handleStatus = async (status: string) => {
    setBusy(true);
    const ok = await updateRequestStatus(request.id, status);
    setBusy(false);
    if (ok) onChange();
  };

  const handleCancel = async () => {
    setBusy(true);
    const ok = await cancelRequest(request.id, reason || undefined);
    setBusy(false);
    if (ok) {
      setCancelOpen(false);
      setReason("");
      onChange();
    }
  };

  const handleEscalate = async (severity: "high" | "critical") => {
    setBusy(true);
    const ok = await escalateToIncident(request, severity);
    setBusy(false);
    if (ok) onChange();
  };

  return (
    <div className="admin-card flex h-full min-h-[420px] flex-col overflow-hidden p-0">
      <div className="border-b border-[hsl(var(--admin-border))] p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold capitalize text-[hsl(var(--admin-fg))]">
                {request.service_type}
              </span>
              {request.service_type === "ambulancia" && (
                <span className="flex items-center gap-1 rounded-full bg-[hsl(var(--admin-danger-soft))] px-2 py-0.5 text-[10px] font-semibold text-[hsl(var(--admin-danger))]">
                  <AlertTriangle className="h-3 w-3" /> Emergencia
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[hsl(var(--admin-muted))]">
              ID {request.id.slice(0, 8)} · {formatDistanceToNow(new Date(request.created_at), { addSuffix: true, locale: es })}
            </div>
          </div>
          <span className="rounded-md bg-[hsl(var(--admin-subtle))] px-2 py-1 text-[11px] font-medium capitalize text-[hsl(var(--admin-fg))]">
            {request.status.replace("_", " ")}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        <Section title="Cliente">
          <div className="font-medium text-[hsl(var(--admin-fg))]">{client?.full_name ?? "—"}</div>
          {client?.phone && (
            <a
              href={`tel:${client.phone}`}
              className="mt-1 inline-flex items-center gap-1 text-[hsl(var(--admin-accent))] hover:underline"
            >
              <Phone className="h-3 w-3" /> {client.phone}
            </a>
          )}
        </Section>

        <Section title="Origen">
          <div className="flex items-start gap-1.5 text-[hsl(var(--admin-muted))]">
            <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
            <span>{request.origin_address ?? `${request.origin_lat.toFixed(5)}, ${request.origin_lng.toFixed(5)}`}</span>
          </div>
          {request.destination_address && (
            <div className="mt-1 flex items-start gap-1.5 text-[hsl(var(--admin-muted))]">
              <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
              <span>→ {request.destination_address}</span>
            </div>
          )}
        </Section>

        {request.notes && (
          <Section title="Notas">
            <p className="text-[hsl(var(--admin-muted))]">{request.notes}</p>
          </Section>
        )}

        <Section
          title={assigned ? "Proveedor asignado" : "Sin proveedor asignado"}
          right={
            assigned && (
              <span className="text-[10px] text-[hsl(var(--admin-muted))]">
                {assigned.is_online ? "En línea" : "Fuera"}
              </span>
            )
          }
        >
          {assigned ? (
            <div className="flex items-center justify-between rounded-md border border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-subtle))] p-2">
              <div className="min-w-0">
                <div className="truncate font-medium text-[hsl(var(--admin-fg))]">{assigned.business_name}</div>
                <div className="flex items-center gap-2 text-[10px] text-[hsl(var(--admin-muted))]">
                  <span className="flex items-center gap-0.5">
                    <Star className="h-3 w-3" /> {assigned.rating?.toFixed(1) ?? "—"}
                  </span>
                  <span className="capitalize">{assigned.type}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-[hsl(var(--admin-warning))] bg-[hsl(var(--admin-warning-soft))] p-2 text-[hsl(var(--admin-warning))]">
              Asigna un proveedor cercano desde la lista de abajo.
            </div>
          )}
        </Section>

        <Section title="Proveedores cercanos" right={<span className="text-[10px] text-[hsl(var(--admin-muted))]">{nearby.length}</span>}>
          {nearby.length === 0 && (
            <div className="text-[hsl(var(--admin-muted))]">No hay proveedores compatibles cerca.</div>
          )}
          <ul className="space-y-1.5">
            {nearby.map((p) => {
              const selected = p.id === selectedProviderId;
              return (
                <li key={p.id}>
                  <div
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md border p-2 transition",
                      selected
                        ? "border-[hsl(var(--admin-accent))] bg-[hsl(var(--admin-accent-soft))]"
                        : "border-[hsl(var(--admin-border))] hover:bg-[hsl(var(--admin-subtle))]"
                    )}
                  >
                    <button
                      onClick={() => onSelectProvider(p.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          p.is_online ? "bg-[hsl(var(--admin-success))]" : "bg-[hsl(var(--admin-muted))]"
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-[hsl(var(--admin-fg))]">{p.business_name}</span>
                        <span className="text-[10px] text-[hsl(var(--admin-muted))]">
                          {p.distance.toFixed(1)} km · ★ {p.rating?.toFixed(1) ?? "—"}
                        </span>
                      </span>
                    </button>
                    <Button
                      size="sm"
                      variant={p.id === request.provider_id ? "secondary" : "default"}
                      disabled={busy || p.id === request.provider_id}
                      className="h-7 px-2 text-[11px]"
                      onClick={() => handleAssign(p.id)}
                    >
                      <UserCheck className="mr-1 h-3 w-3" />
                      {p.id === request.provider_id ? "Asignado" : "Asignar"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <div className="space-y-2 border-t border-[hsl(var(--admin-border))] bg-[hsl(var(--admin-surface-elevated))] p-3">
        <div className="flex items-center gap-2">
          <Select onValueChange={handleStatus} disabled={busy}>
            <SelectTrigger className="h-8 flex-1 text-xs">
              <SelectValue placeholder="Cambiar estado…" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FLOW.filter((s) => s !== request.status).map((s) => (
                <SelectItem key={s} value={s} className="text-xs capitalize">
                  {s.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="h-8 px-2 text-[11px]"
            onClick={() => handleStatus("completed")}
          >
            <CheckCircle2 className="mr-1 h-3 w-3" /> Completar
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="h-8 flex-1 border-[hsl(var(--admin-warning))] text-[11px] text-[hsl(var(--admin-warning))] hover:bg-[hsl(var(--admin-warning-soft))]"
            onClick={() => handleEscalate("high")}
          >
            <AlertTriangle className="mr-1 h-3 w-3" /> Escalar
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="h-8 flex-1 border-[hsl(var(--admin-danger))] text-[11px] text-[hsl(var(--admin-danger))] hover:bg-[hsl(var(--admin-danger-soft))]"
            onClick={() => handleEscalate("critical")}
          >
            <AlertTriangle className="mr-1 h-3 w-3" /> Emergencia
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="h-8 px-2 text-[11px]"
            onClick={() => setCancelOpen(true)}
          >
            <X className="mr-1 h-3 w-3" /> Cancelar
          </Button>
        </div>
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar solicitud</DialogTitle>
            <DialogDescription>
              Esta acción marcará la solicitud como cancelada. Opcionalmente registra un motivo.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Motivo de la cancelación (opcional)"
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={busy}>
              Volver
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={busy}>
              Cancelar solicitud
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--admin-muted))]">
          {title}
        </span>
        {right}
      </div>
      {children}
    </div>
  );
}
