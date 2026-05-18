import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge } from "@/components/admin/StatusBadge";

type Plan = {
  id: string; key: string; name: string; price_cents: number;
  currency: string; billing_cycle: string; active: boolean;
};
type Membership = {
  id: string; user_id: string; plan_id: string; status: string;
  started_at: string; current_period_end: string | null; complimentary: boolean;
};

const fmtMXN = (c: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(c / 100);

export default function AdminMemberships() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [members, setMembers] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [p, m] = await Promise.all([
        supabase.from("membership_plans").select("*").order("price_cents"),
        supabase.from("memberships").select("*").order("created_at", { ascending: false }).limit(200),
      ]);
      setPlans((p.data ?? []) as Plan[]);
      setMembers((m.data ?? []) as Membership[]);
      setLoading(false);
    })();
  }, []);

  const planById = (id: string) => plans.find((p) => p.id === id);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Membresías</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Planes activos y suscripciones de clientes.</p>
      </header>

      <section className="rounded-md border border-border bg-card">
        <h3 className="border-b border-border px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Planes
        </h3>
        <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-md border border-border bg-background p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium text-sm">{p.name}</div>
                <StatusBadge tone={p.active ? "approved" : "neutral"} label={p.active ? "Activo" : "Inactivo"} size="xs" />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">{p.key} · {p.billing_cycle}</div>
              <div className="mt-2 text-lg font-semibold tabular-nums">{fmtMXN(p.price_cents)}</div>
            </div>
          ))}
          {plans.length === 0 && !loading && (
            <div className="col-span-full py-6 text-center text-xs text-muted-foreground">Sin planes configurados</div>
          )}
        </div>
      </section>

      <section className="rounded-md border border-border bg-card">
        <h3 className="border-b border-border px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Suscripciones recientes
        </h3>
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead>
              <tr>
                <th>Usuario</th><th>Plan</th><th>Estado</th><th>Inicio</th><th>Vence</th><th>Tipo</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const plan = planById(m.plan_id);
                return (
                  <tr key={m.id}>
                    <td className="font-mono text-[11px]">{m.user_id.slice(0, 8)}…</td>
                    <td>{plan?.name ?? "—"}</td>
                    <td><StatusBadge tone={m.status === "active" ? "approved" : "neutral"} label={m.status} size="xs" /></td>
                    <td className="text-[11px] text-muted-foreground">{new Date(m.started_at).toLocaleDateString("es-MX")}</td>
                    <td className="text-[11px] text-muted-foreground">
                      {m.current_period_end ? new Date(m.current_period_end).toLocaleDateString("es-MX") : "—"}
                    </td>
                    <td className="text-[11px]">{m.complimentary ? "Cortesía" : "Pagada"}</td>
                  </tr>
                );
              })}
              {members.length === 0 && !loading && (
                <tr><td colSpan={6} className="py-6 text-center text-xs text-muted-foreground">Sin suscripciones</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
