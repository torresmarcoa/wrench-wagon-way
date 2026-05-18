import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

const LABEL: Record<string, string> = { cliente: "Cliente", proveedor: "Proveedor", admin: "Admin" };
const ROLE_HOME: Record<string, string> = { cliente: "/", proveedor: "/proveedor", admin: "/admin" };
const ALL: Array<"cliente" | "proveedor" | "admin"> = ["cliente", "proveedor", "admin"];

/** Temporary global role switcher visible across all views for QA. */
export function FloatingRoleSwitcher() {
  const { user, role, roles, setActiveRole } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  if (!user) return null;

  const handle = (r: "cliente" | "proveedor" | "admin") => {
    if (!roles.includes(r)) {
      toast.error(`No tienes el rol ${LABEL[r]} asignado`);
      return;
    }
    setActiveRole(r);
    nav(ROLE_HOME[r]);
    toast.success(`Cambiaste a ${LABEL[r]}`);
  };

  return (
    <div className="fixed top-20 right-3 z-[9999] flex flex-col gap-1 rounded-xl border border-border bg-background/95 backdrop-blur-md shadow-2xl p-2">
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground px-1">Cambiar vista</span>
      {ALL.map((r) => {
        const active = role === r;
        const enabled = roles.includes(r);
        return (
          <button
            key={r}
            onClick={() => handle(r)}
            disabled={!enabled}
            className={`text-xs px-3 py-1.5 rounded-md font-medium text-left transition ${
              active
                ? "bg-primary text-primary-foreground"
                : enabled
                ? "bg-muted hover:bg-muted/70 text-foreground"
                : "bg-muted/30 text-muted-foreground cursor-not-allowed"
            }`}
            title={enabled ? `Ir a ${LABEL[r]}` : `Sin rol ${LABEL[r]}`}
          >
            {LABEL[r]} {active && "•"}
          </button>
        );
      })}
      {pathname.startsWith("/admin") || pathname.startsWith("/proveedor") ? null : null}
    </div>
  );
}
