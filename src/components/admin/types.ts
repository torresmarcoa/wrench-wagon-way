// Admin role architecture (foundation only — permission logic deferred).
export type AdminRole =
  | "super_admin"
  | "operator"
  | "support"
  | "finance"
  | "provider_manager";

export const ADMIN_ROLES: AdminRole[] = [
  "super_admin",
  "operator",
  "support",
  "finance",
  "provider_manager",
];

export const ADMIN_ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  operator: "Operador",
  support: "Soporte",
  finance: "Finanzas",
  provider_manager: "Proveedores",
};

export interface AdminNavItem {
  to: string;
  label: string;
  iconKey: string;
  /** Roles allowed to see this item. Empty = all admin roles. */
  roles?: AdminRole[];
}
