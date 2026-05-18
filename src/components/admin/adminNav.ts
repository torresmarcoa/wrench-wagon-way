import { AdminNavItem } from "./types";

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: "Operación",
    items: [
      { to: "/admin", label: "Dashboard", iconKey: "dashboard" },
      { to: "/admin/dispatch", label: "Despacho", iconKey: "dispatch", roles: ["super_admin", "operator"] },
      { to: "/admin/servicios", label: "Services", iconKey: "services" },
      { to: "/admin/evidencia", label: "Evidence", iconKey: "evidence" },
    ],
  },
  {
    label: "Red",
    items: [
      { to: "/admin/proveedores", label: "Providers", iconKey: "providers", roles: ["super_admin", "provider_manager"] },
      { to: "/admin/clientes", label: "Clients", iconKey: "customers", roles: ["super_admin", "support"] },
    ],
  },
  {
    label: "Finanzas",
    items: [
      { to: "/admin/pagos", label: "Payments", iconKey: "payments", roles: ["super_admin", "finance"] },
      { to: "/admin/membresias", label: "Membresías", iconKey: "memberships", roles: ["super_admin", "finance"] },
    ],
  },
  {
    label: "Sistema",
    items: [
      { to: "/admin/analiticas", label: "Analytics", iconKey: "analytics" },
      { to: "/admin/soporte", label: "Soporte", iconKey: "support", roles: ["super_admin", "support"] },
      { to: "/admin/webhooks", label: "Webhooks", iconKey: "webhooks", roles: ["super_admin", "finance"] },
      { to: "/admin/ajustes", label: "Settings", iconKey: "settings", roles: ["super_admin"] },
    ],
  },
];

/** Flat list — kept for backward compat with Topbar title resolution. */
export const ADMIN_NAV: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((g) => g.items);
