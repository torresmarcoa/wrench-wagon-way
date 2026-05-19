import { AdminNavItem } from "./types";

export type AdminNavGroup = {
  /** i18n key under `admin.groups.*` */
  key: "operations" | "network" | "finance" | "system";
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    key: "operations",
    items: [
      { to: "/admin", label: "dashboard", iconKey: "dashboard" },
      { to: "/admin/dispatch", label: "dispatch", iconKey: "dispatch", roles: ["super_admin", "operator"] },
      { to: "/admin/servicios", label: "services", iconKey: "services" },
      { to: "/admin/evidencia", label: "evidence", iconKey: "evidence" },
    ],
  },
  {
    key: "network",
    items: [
      { to: "/admin/proveedores", label: "providers", iconKey: "providers", roles: ["super_admin", "provider_manager"] },
      { to: "/admin/clientes", label: "customers", iconKey: "customers", roles: ["super_admin", "support"] },
    ],
  },
  {
    key: "finance",
    items: [
      { to: "/admin/pagos", label: "payments", iconKey: "payments", roles: ["super_admin", "finance"] },
      { to: "/admin/membresias", label: "memberships", iconKey: "memberships", roles: ["super_admin", "finance"] },
    ],
  },
  {
    key: "system",
    items: [
      { to: "/admin/analiticas", label: "analytics", iconKey: "analytics" },
      { to: "/admin/soporte", label: "support", iconKey: "support", roles: ["super_admin", "support"] },
      { to: "/admin/webhooks", label: "webhooks", iconKey: "webhooks", roles: ["super_admin", "finance"] },
      { to: "/admin/ajustes", label: "settings", iconKey: "settings", roles: ["super_admin"] },
    ],
  },
];

/** Flat list — kept for backward compat with Topbar title resolution. The `label`
 *  here is an i18n key under `admin.nav.*` — consumers should translate it. */
export const ADMIN_NAV: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((g) => g.items);
