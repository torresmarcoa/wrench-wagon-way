import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Loader2, TrendingUp, Wallet, BarChart3, Banknote, Star } from "lucide-react";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { getService } from "@/lib/services";

const fmtMXN = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export default function ProviderEarnings() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);
  const [pendingPayoutCents, setPendingPayoutCents] = useState(0);
  const [rating, setRating] = useState(5);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase
        .from("providers")
        .select("id, commission_pct, rating")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!p) { setLoading(false); return; }
      setRating(Number(p.rating ?? 5));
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
      setPendingPayoutCents((payouts ?? []).reduce((s, x) => s + (x.net_cents ?? 0), 0));
      setLoading(false);
    })();
  }, [user]);

  const { today, week, month, count, dailySeries } = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 7);
    let today = 0, week = 0, month = 0;
    // daily series — last 14 days
    const buckets = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      buckets.set(d.toISOString().slice(0, 10), 0);
    }
    for (const r of requests) {
      const amt = Number(r.final_price ?? r.quoted_price ?? 0);
      const t = new Date(r.completed_at ?? r.created_at);
      if (t >= startOfDay) today += amt;
      if (t >= startOfWeek) week += amt;
      month += amt;
      const key = t.toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + amt);
    }
    return {
      today, week, month, count: requests.length,
      dailySeries: [...buckets.entries()].map(([d, v]) => ({ d, v })),
    };
  }, [requests]);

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
        <div className="flex-1">
          <h1 className="font-bold text-base leading-tight">Ganancias</h1>
          <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>Últimos 30 días</p>
        </div>
        <span className="op-chip op-chip--green inline-flex items-center gap-1">
          <Star className="h-3 w-3 fill-current" />{rating.toFixed(1)}
        </span>
      </header>

      <main className="px-3 py-4 space-y-3 max-w-md mx-auto">
        {/* Hero card */}
        <div
          className="rounded-2xl p-5 relative overflow-hidden"
          style={{
            background:
              "linear-gradient(135deg, hsl(var(--op-blue)) 0%, hsl(220 70% 32%) 60%, hsl(222 47% 11%) 100%)",
            color: "white",
            border: "1px solid hsl(var(--op-blue) / 0.6)",
            boxShadow: "0 20px 40px -20px hsl(var(--op-blue) / 0.6)",
          }}
        >
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider opacity-90">
            <TrendingUp className="h-3.5 w-3.5" />Ganancias de hoy
          </div>
          <p className="text-4xl font-extrabold tabular-nums mt-2">{fmtMXN(today)}</p>
          <p className="text-[12px] opacity-80 mt-1">MXN · brutos antes de comisión</p>
          <Sparkline data={dailySeries.map((x) => x.v)} />
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-2">
          <MetricTile icon={BarChart3} label="7 días"  value={fmtMXN(week)} />
          <MetricTile icon={Wallet}    label="30 días" value={fmtMXN(month)} />
          <MetricTile icon={Banknote}  label="Trabajos" value={String(count)} />
        </div>

        <div className="op-panel p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10.5px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--op-muted))" }}>
                Por liquidar
              </p>
              <p className="text-2xl font-extrabold tabular-nums mt-1" style={{ color: "hsl(var(--op-green))" }}>
                {fmtMXN(pendingPayoutCents / 100)}
              </p>
            </div>
            <span className="op-chip op-chip--green">Pago semanal</span>
          </div>
          <p className="text-[11px] mt-2" style={{ color: "hsl(var(--op-muted))" }}>
            Los pagos se procesan cada lunes por el equipo de operaciones LIBRA.
          </p>
        </div>

        {/* History */}
        <section>
          <h2 className="text-[10.5px] font-bold uppercase tracking-wider mb-2 px-1" style={{ color: "hsl(var(--op-muted))" }}>
            Trabajos recientes
          </h2>
          {requests.length === 0 ? (
            <div className="op-panel p-6 text-center text-sm" style={{ color: "hsl(var(--op-muted))" }}>
              Sin trabajos completados aún.
            </div>
          ) : (
            <ul className="space-y-2">
              {requests.slice(0, 12).map((r) => {
                const sv = (() => { try { return getService(r.service_type); } catch { return null; } })();
                const Ic = sv?.icon;
                const amt = Number(r.final_price ?? r.quoted_price ?? 0);
                const date = new Date(r.completed_at ?? r.created_at);
                return (
                  <li key={r.id} className="op-panel-2 p-3 flex items-center gap-3">
                    <span
                      className="h-9 w-9 rounded-lg grid place-items-center"
                      style={{
                        background: "hsl(var(--op-blue-soft))",
                        color: "hsl(var(--op-blue))",
                        border: "1px solid hsl(var(--op-blue) / 0.3)",
                      }}
                    >
                      {Ic && <Ic className="h-4 w-4" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold capitalize truncate">{sv?.label ?? r.service_type}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--op-muted))" }}>
                        {date.toLocaleDateString("es-MX", { day: "2-digit", month: "short" })} · {date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <p className="text-sm font-bold tabular-nums" style={{ color: "hsl(var(--op-green))" }}>
                      {fmtMXN(amt)}
                    </p>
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

function MetricTile({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="op-panel p-3">
      <Icon className="h-3.5 w-3.5 mb-1" style={{ color: "hsl(var(--op-blue))" }} />
      <p className="op-stat__label">{label}</p>
      <p className="op-stat__value">{value}</p>
    </div>
  );
}

/** Lightweight inline sparkline (no external chart lib). */
function Sparkline({ data }: { data: number[] }) {
  if (!data.length) return null;
  const max = Math.max(1, ...data);
  const w = 280, h = 48;
  const stepX = w / Math.max(1, data.length - 1);
  const pts = data.map((v, i) => `${i * stepX},${h - (v / max) * (h - 4) - 2}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 w-full" preserveAspectRatio="none" height={48}>
      <defs>
        <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.55" />
          <stop offset="100%" stopColor="white" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polyline
        points={`0,${h} ${pts} ${w},${h}`}
        fill="url(#spark)"
        stroke="none"
      />
      <polyline points={pts} fill="none" stroke="white" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />
    </svg>
  );
}
