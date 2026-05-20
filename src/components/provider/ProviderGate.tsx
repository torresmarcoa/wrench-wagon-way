import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { ProviderStatusChecklist } from "@/components/provider/ProviderStatusChecklist";
import { ProviderBlocked } from "@/components/provider/ProviderBlocked";
import ProviderHome from "@/pages/provider/ProviderHome";
import type { ServiceType } from "@/lib/services";

type ProviderRow = {
  id: string;
  user_id: string;
  business_name: string | null;
  license_url: string | null;
  ine_url: string | null;
  status: "pending" | "approved" | "suspended" | "rejected" | string;
};

/**
 * Single entry point for /proveedor.
 * Auto-detects the provider account state and renders the right experience.
 * - no row        → redirect to /proveedor/registro (first-time onboarding)
 * - pending       → status checklist ("En revisión")
 * - approved      → full operational map (ProviderHome)
 * - suspended     → blocked screen with support CTA
 * - rejected      → blocked screen with support CTA
 */
export function ProviderGate() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<ProviderRow | null>(null);
  const [servicesCount, setServicesCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: p } = await supabase
        .from("providers")
        .select("id,user_id,business_name,license_url,ine_url,status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      setProvider((p as ProviderRow) ?? null);
      if (p?.id) {
        const { data: svc } = await supabase
          .from("provider_services")
          .select("service_type, active")
          .eq("provider_id", p.id);
        if (!cancelled) {
          setServicesCount((svc ?? []).filter((s: any) => s.active).length);
        }
      } else {
        setServicesCount(0);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Realtime: react instantly when admin approves / suspends / rejects.
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`provider-gate-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "providers", filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setProvider(null);
          } else {
            setProvider((prev) => ({ ...(prev ?? {} as ProviderRow), ...(payload.new as ProviderRow) }));
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  if (loading) {
    return (
      <ProviderShell fullscreen>
        <div className="absolute inset-0 grid place-items-center">
          <Loader2 className="animate-spin" style={{ color: "hsl(var(--op-blue))" }} />
        </div>
      </ProviderShell>
    );
  }

  // First-time provider → onboarding form
  if (!provider) {
    return <Navigate to="/proveedor/registro" replace />;
  }

  if (provider.status === "suspended" || provider.status === "rejected") {
    return <ProviderBlocked variant={provider.status as "suspended" | "rejected"} />;
  }

  if (provider.status !== "approved") {
    return (
      <ProviderStatusChecklist
        provider={provider as any}
        servicesCount={servicesCount}
      />
    );
  }

  // Approved → full operational experience
  return <ProviderHome />;
}

export default ProviderGate;
