import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Loader2, MapPin } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ProviderShell } from "@/components/provider/ProviderShell";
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
        const { data: svc } = await supabase
          .from("provider_services")
          .select("service_type, active")
          .eq("provider_id", p.id);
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
        .upsert(
          { provider_id: provider.id, service_type: type, active: true },
          { onConflict: "provider_id,service_type" },
        );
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

  if (loading) {
    return (
      <ProviderShell>
        <div className="grid place-items-center min-h-screen">
          <Loader2 className="animate-spin" style={{ color: "hsl(var(--op-blue))" }} />
        </div>
      </ProviderShell>
    );
  }

  return (
    <ProviderShell className="pb-24">
      <header className="op-header flex items-center gap-2">
        <button
          onClick={() => nav("/proveedor")}
          className="h-9 w-9 grid place-items-center rounded-lg op-panel-2"
          aria-label="Volver"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="font-bold text-base leading-tight">Servicios</h1>
          <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>Activa los que puedes atender</p>
        </div>
      </header>

      <main className="px-3 py-4 space-y-5 max-w-md mx-auto">
        <div className="op-panel p-3">
          <ServicesPicker active={active} onToggle={toggleService} busy={busy} />
        </div>

        <section>
          <h2 className="text-[10.5px] font-bold uppercase tracking-wider mb-2 px-1" style={{ color: "hsl(var(--op-muted))" }}>
            Historial operativo
          </h2>
          {requests.length === 0 ? (
            <div className="op-panel p-6 text-center text-sm" style={{ color: "hsl(var(--op-muted))" }}>
              Aún no tienes servicios registrados.
            </div>
          ) : (
            <ul className="space-y-2">
              {requests.map((r) => {
                const sv = (() => { try { return getService(r.service_type); } catch { return null; } })();
                const Ic = sv?.icon;
                return (
                  <li key={r.id}>
                    <button
                      onClick={() => nav(`/request/${r.id}`)}
                      className="w-full op-panel-2 p-3 flex items-center gap-3 text-left hover:brightness-125 transition"
                    >
                      {Ic && (
                        <span
                          className={cn("h-10 w-10 rounded-lg grid place-items-center shrink-0")}
                          style={{
                            background: "hsl(var(--op-blue-soft))",
                            color: "hsl(var(--op-blue))",
                            border: "1px solid hsl(var(--op-blue) / 0.3)",
                          }}
                        >
                          <Ic className="h-5 w-5" />
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm capitalize truncate">{sv?.label ?? r.service_type}</p>
                        <p className="text-[11px] truncate flex items-center gap-1" style={{ color: "hsl(var(--op-muted))" }}>
                          <MapPin className="h-3 w-3" />{r.origin_address ?? "Ubicación"}
                        </p>
                      </div>
                      <span className="op-chip op-chip--blue">{REQUEST_STATUS_LABEL[r.status] ?? r.status}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      <ProviderBottomNav />
    </ProviderShell>
  );
}
