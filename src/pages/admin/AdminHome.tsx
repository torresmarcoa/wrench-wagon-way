import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const stats = [
  { label: "Servicios activos", value: "—" },
  { label: "Proveedores en línea", value: "—" },
  { label: "Cobros del día", value: "—" },
  { label: "Tickets de soporte", value: "—" },
];

export default function AdminDashboardHome() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Dashboard</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Vista general operativa de LIBRA.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="border-border/70 bg-card shadow-sm">
            <CardHeader className="pb-1.5">
              <CardTitle className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {s.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-foreground">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <AdminPlaceholder
        title="Resumen operativo"
        description="Próximamente: KPIs en tiempo real, mapa de despacho y alertas."
        roles={["super_admin", "operator", "support", "finance", "provider_manager"]}
      />
    </div>
  );
}
