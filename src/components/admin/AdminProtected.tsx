import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { PageSkeleton } from "@/components/PageSkeleton";

/**
 * Protects /admin/* routes. Foundational guard — any user with the legacy
 * "admin" role passes. Granular admin roles (super_admin, operator, support,
 * finance, provider_manager) will be enforced in a later phase.
 */
export function AdminProtected({ children }: { children: ReactNode }) {
  const { loading, user, role, roles } = useAuth();

  if (loading) return <PageSkeleton />;
  if (!user) return <Navigate to="/auth" replace />;

  const allowed = role === "admin" || roles.includes("admin");
  if (!allowed) return <Navigate to="/" replace />;

  return <>{children}</>;
}
