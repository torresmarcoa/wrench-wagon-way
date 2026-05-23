import { ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { PageSkeleton } from "@/components/PageSkeleton";
import { toast } from "sonner";

type AppRole = "cliente" | "proveedor" | "admin" | "agente";

const ROLE_HOME: Record<string, string> = {
  cliente: "/",
  proveedor: "/proveedor",
  admin: "/admin",
};

const LABEL: Record<string, string> = {
  cliente: "Cliente",
  proveedor: "Proveedor",
  admin: "Admin",
};

interface Props {
  /** Allowed roles for this route. */
  allow: AppRole[];
  children: ReactNode;
}

/**
 * Route guard: enforces that the active role matches one of `allow`.
 * - Loading auth → skeleton
 * - Not signed in → /auth
 * - Wrong role → toast + redirect to the user's current role home (or first available role)
 */
export function RoleProtected({ allow, children }: Props) {
  const { loading, user, role, roles } = useAuth();
  const { pathname } = useLocation();

  // Admins can preview any panel even without holding the target role.
  const ok = !!role && (allow.includes(role) || roles.includes("admin"));

  useEffect(() => {
    if (loading || !user) return;
    if (!ok) {
      const fallbackRole = role ?? roles[0];
      toast.error("Acceso restringido", {
        description: fallbackRole
          ? `Esta sección es solo para ${allow.map((r) => LABEL[r] ?? r).join(" / ")}. Volviendo a tu vista de ${LABEL[fallbackRole] ?? fallbackRole}.`
          : "No tienes un rol asignado para acceder a esta sección.",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok, loading, user, pathname]);

  if (loading) return <PageSkeleton />;
  if (!user) return <Navigate to="/auth" replace state={{ from: pathname }} />;
  if (!ok) {
    const fallbackRole = role ?? roles[0];
    const dest = fallbackRole ? ROLE_HOME[fallbackRole] ?? "/" : "/";
    return <Navigate to={dest} replace />;
  }
  return <>{children}</>;
}
