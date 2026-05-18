import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/admin/StatusBadge";

type Pricing = { id: string; service_key: string; description: string | null; base_price_cents: number; currency: string; active: boolean };
type Discount = { id: string; name: string; applies_to: string; client_type: string | null; discount_pct: number; active: boolean };
type Zone = { id: string; name: string; priority: number; active: boolean; notes: string | null };

const fmtMXN = (c: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(c / 100);

export default function AdminSettings() {
  const [pricing, setPricing] = useState<Pricing[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);

  useEffect(() => {
    (async () => {
      const [p, d, z] = await Promise.all([
        supabase.from("pricing_config").select("*").order("service_key"),
        supabase.from("discount_rules").select("*").order("name"),
        supabase.from("coverage_zones").select("*").order("priority"),
      ]);
      setPricing((p.data ?? []) as Pricing[]);
      setDiscounts((d.data ?? []) as Discount[]);
      setZones((z.data ?? []) as Zone[]);
    })();
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Ajustes</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Pricing, descuentos y zonas de cobertura.</p>
      </header>

      <Tabs defaultValue="pricing">
        <TabsList>
          <TabsTrigger value="pricing">Precios</TabsTrigger>
          <TabsTrigger value="discounts">Descuentos</TabsTrigger>
          <TabsTrigger value="zones">Zonas</TabsTrigger>
        </TabsList>

        <TabsContent value="pricing">
          <div className="rounded-md border border-border bg-card overflow-x-auto">
            <table className="admin-table w-full text-sm">
              <thead>
                <tr><th>Servicio</th><th>Descripción</th><th>Precio base</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {pricing.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-[11.5px]">{p.service_key}</td>
                    <td className="text-muted-foreground">{p.description ?? "—"}</td>
                    <td className="tabular-nums">{fmtMXN(p.base_price_cents)}</td>
                    <td><StatusBadge tone={p.active ? "approved" : "neutral"} label={p.active ? "Activo" : "Inactivo"} size="xs" /></td>
                  </tr>
                ))}
                {pricing.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-xs text-muted-foreground">Sin precios</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="discounts">
          <div className="rounded-md border border-border bg-card overflow-x-auto">
            <table className="admin-table w-full text-sm">
              <thead>
                <tr><th>Nombre</th><th>Aplica a</th><th>Tipo cliente</th><th>%</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium">{d.name}</td>
                    <td>{d.applies_to}</td>
                    <td>{d.client_type ?? "—"}</td>
                    <td className="tabular-nums">{Number(d.discount_pct).toFixed(1)}%</td>
                    <td><StatusBadge tone={d.active ? "approved" : "neutral"} label={d.active ? "Activo" : "Inactivo"} size="xs" /></td>
                  </tr>
                ))}
                {discounts.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-xs text-muted-foreground">Sin reglas</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="zones">
          <div className="rounded-md border border-border bg-card overflow-x-auto">
            <table className="admin-table w-full text-sm">
              <thead>
                <tr><th>Zona</th><th>Prioridad</th><th>Notas</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {zones.map((z) => (
                  <tr key={z.id}>
                    <td className="font-medium">{z.name}</td>
                    <td className="tabular-nums">{z.priority}</td>
                    <td className="text-muted-foreground">{z.notes ?? "—"}</td>
                    <td><StatusBadge tone={z.active ? "approved" : "neutral"} label={z.active ? "Activa" : "Inactiva"} size="xs" /></td>
                  </tr>
                ))}
                {zones.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-xs text-muted-foreground">Sin zonas</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
