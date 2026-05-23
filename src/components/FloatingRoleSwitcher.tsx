import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const ROLE_HOME: Record<string, string> = { cliente: "/", proveedor: "/proveedor", admin: "/admin" };
const ALL: Array<"cliente" | "proveedor" | "admin"> = ["cliente", "proveedor", "admin"];

/** Temporary global role switcher visible across all views for QA. */
export function FloatingRoleSwitcher() {
  const { user, role, roles, setActiveRole } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  if (!user) return null;

  const label = (r: string) => t(`roles.${r === "cliente" ? "client" : r === "proveedor" ? "provider" : "admin"}`);

  const isAdmin = roles.includes("admin");

  const handle = (r: "cliente" | "proveedor" | "admin") => {
    const hasRole = roles.includes(r);
    if (!hasRole && !isAdmin) {
      toast.error(`${label(r)} —`);
      return;
    }
    setActiveRole(r);
    const target = ROLE_HOME[r];
    if (window.location.pathname !== target) {
      window.location.assign(target);
    } else {
      nav(target, { replace: true });
    }
    toast.success(
      hasRole ? label(r) : `${label(r)} (vista previa de admin)`,
    );
  };

  return (
    <div className="fixed top-20 right-3 z-[9999] flex flex-col gap-1 rounded-xl border border-border bg-background/95 backdrop-blur-md shadow-2xl p-2">
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground px-1">{t("roles.switcher")}</span>
      {ALL.map((r) => {
        const active = role === r;
        const hasRole = roles.includes(r);
        const enabled = hasRole || isAdmin;
        const isPreview = !hasRole && isAdmin;
        return (
          <button
            type="button"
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
            title={isPreview ? `${label(r)} (vista previa de admin)` : label(r)}
          >
            {label(r)} {active && "•"} {isPreview && <span className="text-[9px] opacity-70">(preview)</span>}
          </button>
        );
      })}
      {pathname.startsWith("/admin") || pathname.startsWith("/proveedor") ? null : null}
    </div>
  );
}
