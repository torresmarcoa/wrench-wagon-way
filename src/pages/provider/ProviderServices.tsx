import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, MapPin } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ServicesPicker } from "@/components/provider/ServicesPicker";
import { getService, REQUEST_STATUS_LABEL, type ServiceType } from "@/lib/services";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function ProviderServices() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [provider, setProvider] = useState<any>(null);
  const [active, setActive] = useState<Set<ServiceType>>(new Set());
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase.from("providers").select("*").eq("user_id", user.id).maybeSingle();
      setProvider(p);
      if (p) {
        const { data: svc } = await supabase.from("provider_services").select("service_type, active").eq("provider_id", p.id);
        setActive(new Set((svc ?? []).filter((s) => s.active).map((s) => s.service_type as ServiceType)));
        const { data: r } = await supabase
          .from("service_requests")
          .select("*")
          .eq("provider_id", p.id)
          .order("created_at", { ascending: false })
          .limit(30);
        setRequests(r ?? []);
      }
      setLoading(false);
    })();
  }, [user]);

  async function toggleService(type: ServiceType, next: boolean) {
    if (!provider) return;
    setBusy(true);
    if (next) {
      const { error } = await supabase
        .from("provider_services")
        .upsert({ provider_id: provider.id, service_type: type, active: true }, { onConflict: "provider_id,service_type" });
      if (error) toast.error(error.message);
      else setActive((s) => new Set(s).add(type));
    } else {
      const { error } = await supabase
        .from("provider_services")
        .update({ active: false })
        .eq("provider_id", provider.id)
        .eq("service_type", type);
      if (error) toast.error(error.message);
      else setActive((s) => { const n = new Set(s); n.delete(type); return n; });
    }
    setBusy(false);
  }

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 surface-float px-3 py-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => nav("/proveedor")}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <h1 className="font-bold text-lg leading-tight">Servicios</h1>
          <p className="text-xs text-muted-foreground">Activa los que puedes atender</p>
        </div>
      </header>

      <main className="px-3 py-4 space-y-5 max-w-md mx-auto">
        <Card className="p-3">
          <ServicesPicker active={active} onToggle={toggleService} busy={busy} />
        </Card>

        <section>
          <h2 className="text-sm font-bold mb-2 px-1">Historial de solicitudes</h2>
          {requests.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">Aún no tienes servicios registrados.</Card>
          ) : (
            <ul className="space-y-2">
              {requests.map((r) => {
                const sv = (() => { try { return getService(r.service_type); } catch { return null; } })();
                const Ic = sv?.icon;
                return (
                  <li key={r.id}>
                    <button onClick={() => nav(`/request/${r.id}`)} className="w-full">
                      <Card className="p-3 flex items-center gap-3 text-left hover:bg-muted/30 transition-colors">
                        {Ic && <span className={cn("h-10 w-10 rounded-xl grid place-items-center text-white shrink-0", sv?.color)}><Ic className="h-5 w-5" /></span>}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm capitalize truncate">{sv?.label ?? r.service_type}</p>
                          <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{r.origin_address ?? "Ubicación"}
                          </p>
                        </div>
                        <Badge variant="secondary" className="text-[10px]">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</Badge>
                      </Card>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      <ProviderBottomNav />
    </div>
  );
}
