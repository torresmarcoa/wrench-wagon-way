import { useState } from "react";
import { useAdminAnalytics } from "@/lib/admin/useAdminAnalytics";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { Star } from "lucide-react";

const RANGES = [
  { d: 7, label: "7d" },
  { d: 30, label: "30d" },
  { d: 90, label: "90d" },
];

export default function AdminAnalytics() {
  const [days, setDays] = useState(30);
  const { daily, byType, heat, providers, totals, loading } = useAdminAnalytics(days);

  const fmtMXN = (n: number) =>
    new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

  const maxHeat = Math.max(1, ...heat.map((h) => h.value));
  const dayLabels = ["D", "L", "M", "X", "J", "V", "S"];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Analíticas</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tendencias de solicitudes, ingresos y desempeño operativo.
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-card p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.d}
              onClick={() => setDays(r.d)}
              className={`px-2.5 py-1 text-[11.5px] font-medium rounded ${
                days === r.d ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </header>

      {/* Totals */}
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Solicitudes" value={totals.requests.toLocaleString()} loading={loading} />
        <Stat label="Ingresos" value={fmtMXN(totals.revenue)} loading={loading} />
        <Stat
          label="Ticket prom."
          value={totals.requests ? fmtMXN(totals.revenue / totals.requests) : "—"}
          loading={loading}
        />
      </div>

      {/* Daily charts */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Solicitudes / día">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={daily} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
              <Line type="monotone" dataKey="requests" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Ingresos / día (MXN)">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={daily} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                formatter={(v: number) => fmtMXN(v)} />
              <Line type="monotone" dataKey="revenue" stroke="hsl(var(--admin-accent, var(--primary)))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Types + heatmap */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Tipos de servicio">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byType} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
              <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Horas pico (día × hora)">
          <div className="overflow-x-auto">
            <div className="inline-grid gap-[2px]" style={{ gridTemplateColumns: "16px repeat(24, 14px)" }}>
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="text-[8px] text-center text-muted-foreground">{h}</div>
              ))}
              {Array.from({ length: 7 }, (_, d) => (
                <>
                  <div key={`l-${d}`} className="text-[9px] text-muted-foreground self-center">{dayLabels[d]}</div>
                  {Array.from({ length: 24 }, (_, h) => {
                    const v = heat.find((x) => x.day === d && x.hour === h)?.value ?? 0;
                    const alpha = v / maxHeat;
                    return (
                      <div
                        key={`c-${d}-${h}`}
                        title={`${dayLabels[d]} ${h}:00 — ${v}`}
                        className="h-[14px] w-[14px] rounded-sm"
                        style={{ background: `hsl(var(--primary) / ${alpha * 0.85 + 0.05})` }}
                      />
                    );
                  })}
                </>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Top providers */}
      <Card title="Top proveedores">
        <ul className="divide-y divide-border">
          {providers.length === 0 && (
            <li className="py-6 text-center text-xs text-muted-foreground">Sin datos</li>
          )}
          {providers.map((p, i) => (
            <li key={p.id} className="flex items-center justify-between py-2 text-sm">
              <div className="flex items-center gap-3">
                <span className="w-5 text-right text-[11px] tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="font-medium">{p.name}</span>
              </div>
              <div className="flex items-center gap-4 text-[12px] tabular-nums text-muted-foreground">
                <span>{p.jobs} jobs</span>
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {p.rating.toFixed(1)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value, loading }: { label: string; value: string; loading?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{loading ? "—" : value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-border bg-card p-3">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
