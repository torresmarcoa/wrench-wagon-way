import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";

export default function ProviderEarnings() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);
  const [pendingPayoutCents, setPendingPayoutCents] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase.from("providers").select("id,commission_pct").eq("user_id", user.id).maybeSingle();
      if (!p) { setLoading(false); return; }
      const since = new Date(); since.setDate(since.getDate() - 30);
      const { data: r } = await supabase
        .from("service_requests")
        .select("*")
        .eq("provider_id", p.id)
        .eq("status", "completed")
        .gte("completed_at", since.toISOString())
        .order("completed_at", { ascending: false });
      setRequests(r ?? []);

      const { data: payouts } = await supabase
        .from("provider_payouts")
        .select("net_cents, status")
        .eq("provider_id", p.id)
        .eq("status", "pending");
      setPendingPayoutCents((payouts ?? []).reduce((sum, x) => sum + (x.net_cents ?? 0), 0));
      setLoading(false);
    })();
  }, [user]);

  const { today, week, count } = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 7);
    let today = 0, week = 0;
    for (const r of requests) {
      const amt = Number(r.final_price ?? r.quoted_price ?? 0);
      const t = new Date(r.completed_at ?? r.created_at);
      if (t >= startOfDay) today += amt;
      if (t >= startOfWeek) week += amt;
    }
    return { today, week, count: requests.length };
  }, [requests]);

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 surface-float px-3 py-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => nav("/proveedor")}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <h1 className="font-bold text-lg leading-tight">Ganancias</h1>
          <p className="text-xs text-muted-foreground">Resumen de los últimos 30 días</p>
        </div>
      </header>

      <main className="px-3 py-4 space-y-3 max-w-md mx-auto">
        <Card className="p-5 bg-gradient-to-br from-primary to-primary-glow text-primary-foreground">
          <p className="text-xs opacity-80">Hoy</p>
          <p className="text-3xl font-bold tabular-nums mt-1">${today.toLocaleString("es-MX")}</p>
          <p className="text-[11px] opacity-80 mt-1">MXN brutos</p>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Últimos 7 días</p>
            <p className="text-xl font-bold tabular-nums">${week.toLocaleString("es-MX")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Servicios</p>
            <p className="text-xl font-bold tabular-nums">{count}</p>
          </Card>
        </div>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Pago pendiente por liquidar</p>
          <p className="text-2xl font-bold tabular-nums">${(pendingPayoutCents / 100).toLocaleString("es-MX")}</p>
        </Card>

        <p className="text-[11px] text-muted-foreground text-center px-4">
          Las cifras se calculan sobre los servicios completados. La comisión y los pagos de liquidación los procesa el equipo LIBRA.
        </p>
      </main>

      <ProviderBottomNav />
    </div>
  );
}
