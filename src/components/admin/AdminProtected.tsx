import { ReactNode } from "react";
import { RoleProtected } from "@/components/RoleProtected";

/**
 * Protects /admin/* routes — requires the active role to be "admin".
 */
export function AdminProtected({ children }: { children: ReactNode }) {
  return <RoleProtected allow={["admin"]}>{children}</RoleProtected>;
}

