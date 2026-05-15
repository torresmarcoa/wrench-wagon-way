import { AdminNavItem } from "./types";

export const ADMIN_NAV: AdminNavItem[] = [
  { to: "/admin", label: "Dashboard", iconKey: "dashboard" },
  { to: "/admin/dispatch", label: "Centro de despacho", iconKey: "dispatch", roles: ["super_admin", "operator"] },
  { to: "/admin/clientes", label: "Clientes", iconKey: "customers", roles: ["super_admin", "support"] },
  { to: "/admin/proveedores", label: "Proveedores", iconKey: "providers", roles: ["super_admin", "provider_manager"] },
  { to: "/admin/servicios", label: "Servicios", iconKey: "services" },
  { to: "/admin/pagos", label: "Pagos", iconKey: "payments", roles: ["super_admin", "finance"] },
  { to: "/admin/membresias", label: "Membresías", iconKey: "memberships", roles: ["super_admin", "finance"] },
  { to: "/admin/soporte", label: "Soporte", iconKey: "support", roles: ["super_admin", "support"] },
  { to: "/admin/analiticas", label: "Analíticas", iconKey: "analytics" },
  { to: "/admin/webhooks", label: "Webhooks", iconKey: "webhooks", roles: ["super_admin", "finance"] },
  { to: "/admin/ajustes", label: "Ajustes", iconKey: "settings", roles: ["super_admin"] },
];
