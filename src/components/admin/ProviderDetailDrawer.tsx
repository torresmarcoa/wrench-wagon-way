import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Star, MapPin, Briefcase, Phone, FileText, Percent } from "lucide-react";

interface Props {
  providerId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onChanged: () => void;
  onEditCommission: (id: string, pct: number) => void;
}

export function ProviderDetailDrawer({
  providerId,
  open,
  onOpenChange,
  onChanged,
  onEditCommission,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);

  useEffect(() => {
    if (!open || !providerId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: p } = await supabase
          .from("providers")
          .select("*")
          .eq("id", providerId)
          .maybeSingle();
        if (cancelled) return;
        setProvider(p);

        if (p?.user_id) {
          const { data: pr } = await supabase
            .from("profiles")
            .select("full_name, phone")
            .eq("id", p.user_id)
            .maybeSingle();
          if (!cancelled) setProfile(pr);
        }

        const [{ data: s }, { data: r }, { data: c }] = await Promise.all([
          supabase
            .from("provider_services")
            .select("service_type, active")
            .eq("provider_id", providerId),
          supabase
            .from("service_requests")
            .select("id, service_type, status, final_price, created_at")
            .eq("provider_id", providerId)
            .order("created_at", { ascending: false })
            .limit(10),
          supabase
            .from("provider_commissions")
            .select("commission_pct, note, effective_from")
            .eq("provider_id", providerId)
            .order("effective_from", { ascending: false })
            .limit(10),
        ]);
        if (cancelled) return;
        setServices(s ?? []);
        setRequests(r ?? []);
        setCommissions(c ?? []);
      } catch (e: any) {
        toast.error(e?.message ?? "Error cargando detalle");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, providerId]);

  async function setStatus(status: "approved" | "suspended" | "pending") {
    if (!providerId) return;
    const { error } = await supabase
      .from("providers")
      .update({ status })
      .eq("id", providerId);
    if (error) return toast.error(error.message);
    toast.success("Estado actualizado");
    setProvider((prev: any) => (prev ? { ...prev, status } : prev));
    onChanged();
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col">
        <SheetHeader className="text-left">
          <SheetTitle>{provider?.business_name ?? "Proveedor"}</SheetTitle>
          <SheetDescription>
            Detalle, historial de servicios y configuración del proveedor.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          {loading || !provider ? (
            <div className="py-10 text-sm text-muted-foreground">Cargando…</div>
          ) : (
            <div className="space-y-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    provider.status === "approved"
                      ? "default"
                      : provider.status === "suspended"
                      ? "destructive"
                      : "secondary"
                  }
                >
                  {provider.status}
                </Badge>
                <Badge variant="outline">{provider.type}</Badge>
                {provider.is_online && <Badge className="bg-emerald-600">Online</Badge>}
                <span className="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-3.5 w-3.5" /> {Number(provider.rating ?? 0).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-muted-foreground text-xs">Contacto</div>
                  <div className="mt-0.5">{profile?.full_name ?? "—"}</div>
                  <div className="text-muted-foreground inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {profile?.phone ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Trabajos completados</div>
                  <div className="mt-0.5 inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" /> {provider.total_jobs ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Cobertura</div>
                  <div className="mt-0.5 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {provider.coverage_radius_km ?? 0} km
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Tarifa</div>
                  <div className="mt-0.5">
                    Base ${Number(provider.base_fee ?? 0).toFixed(0)} · ${Number(provider.per_km_fee ?? 0).toFixed(0)}/km
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Comisión</div>
                  <div className="mt-0.5 inline-flex items-center gap-1">
                    <Percent className="h-3.5 w-3.5" /> {Number(provider.commission_pct ?? 0).toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Última ubicación</div>
                  <div className="mt-0.5 text-xs">
                    {provider.last_location_at
                      ? new Date(provider.last_location_at).toLocaleString()
                      : "—"}
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <div className="mb-2 text-sm font-medium">Servicios habilitados</div>
                <div className="flex flex-wrap gap-1.5">
                  {services.length === 0 && (
                    <span className="text-xs text-muted-foreground">Sin servicios configurados</span>
                  )}
                  {services.map((s) => (
                    <Badge
                      key={s.service_type}
                      variant={s.active ? "default" : "secondary"}
                      className="font-normal"
                    >
                      {s.service_type}
                    </Badge>
                  ))}
                </div>
              </div>

              {(provider.license_url || provider.ine_url) && (
                <>
                  <Separator />
                  <div>
                    <div className="mb-2 text-sm font-medium">Documentos</div>
                    <div className="flex flex-wrap gap-2">
                      {provider.license_url && (
                        <a
                          href={provider.license_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" /> Licencia
                        </a>
                      )}
                      {provider.ine_url && (
                        <a
                          href={provider.ine_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" /> INE
                        </a>
                      )}
                    </div>
                  </div>
                </>
              )}

              <Separator />

              <div>
                <div className="mb-2 text-sm font-medium">Últimos servicios</div>
                {requests.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sin servicios atendidos.</p>
                ) : (
                  <div className="space-y-1.5">
                    {requests.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{r.service_type}</span>
                          <span className="text-muted-foreground">
                            {new Date(r.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-normal">
                            {r.status}
                          </Badge>
                          {r.final_price != null && (
                            <span className="tabular-nums text-foreground">
                              ${Number(r.final_price).toFixed(0)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Separator />

              <div>
                <div className="mb-2 text-sm font-medium">Historial de comisiones</div>
                {commissions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sin cambios registrados.</p>
                ) : (
                  <div className="space-y-1.5">
                    {commissions.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">
                            {Number(c.commission_pct).toFixed(2)}%
                          </span>
                          {c.note && <span className="text-muted-foreground">{c.note}</span>}
                        </div>
                        <span className="text-muted-foreground">
                          {new Date(c.effective_from).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </ScrollArea>

        {provider && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            {provider.status !== "approved" && (
              <Button size="sm" onClick={() => setStatus("approved")}>
                Aprobar
              </Button>
            )}
            {provider.status !== "suspended" && (
              <Button size="sm" variant="destructive" onClick={() => setStatus("suspended")}>
                Suspender
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => onEditCommission(provider.id, Number(provider.commission_pct ?? 15))}
            >
              Editar comisión
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
