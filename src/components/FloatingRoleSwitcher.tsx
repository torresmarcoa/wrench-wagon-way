import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Repeat, X } from "lucide-react";

const ROLE_HOME: Record<string, string> = { cliente: "/", proveedor: "/proveedor", admin: "/admin" };
const ALL: Array<"cliente" | "proveedor" | "admin"> = ["cliente", "proveedor", "admin"];
const COLLAPSED_KEY = "libra_role_switcher_collapsed";

/** Temporary global role switcher visible across all views for QA. Collapsible to avoid covering content. */
export function FloatingRoleSwitcher() {
  const { user, role, roles, setActiveRole } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem(COLLAPSED_KEY) !== "0";
  });

  if (!user) return null;

  const setCollapsedPersist = (v: boolean) => {
    setCollapsed(v);
    try { localStorage.setItem(COLLAPSED_KEY, v ? "1" : "0"); } catch {}
  };

  const label = (r: string) => t(`roles.${r === "cliente" ? "client" : r === "proveedor" ? "provider" : "admin"}`);
  const short = (r: string) => label(r).slice(0, 1).toUpperCase();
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
    toast.success(hasRole ? label(r) : `${label(r)} (vista previa de admin)`);
  };

  // Collapsed: tiny floating pill (bottom-left on mobile, top-right on desktop).
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsedPersist(false)}
        aria-label={t("roles.switcher")}
        className="fixed z-[9999] left-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] md:left-auto md:bottom-auto md:right-3 md:top-20 h-9 w-9 rounded-full bg-background/90 backdrop-blur border border-border shadow-lg grid place-items-center text-foreground hover:bg-muted"
      >
        <Repeat className="h-4 w-4" />
        <span className="sr-only">{role ? label(role) : ""}</span>
      </button>
    );
  }

  return (
    <div className="fixed z-[9999] left-3 right-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] md:left-auto md:right-3 md:top-20 md:bottom-auto md:w-auto flex items-center gap-1.5 rounded-xl border border-border bg-background/95 p-1.5 shadow-2xl backdrop-blur-md md:flex-col md:items-stretch md:gap-1 md:p-2">
        <span className="hidden md:block px-1 text-[9px] uppercase tracking-wider text-muted-foreground">{t("roles.switcher")}</span>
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
              className={`min-h-9 flex-1 rounded-md px-2.5 py-1.5 text-center text-xs font-semibold transition md:min-h-0 md:flex-none md:py-1.5 md:text-left ${
                active
                  ? "bg-primary text-primary-foreground"
                  : enabled
                  ? "bg-muted hover:bg-muted/70 text-foreground"
                  : "bg-muted/30 text-muted-foreground cursor-not-allowed"
              }`}
              title={isPreview ? `${label(r)} (vista previa de admin)` : label(r)}
            >
              <span className="md:hidden">{short(r)}{active && " •"}</span>
              <span className="hidden md:inline">{label(r)} {active && "•"} {isPreview && <span className="text-[9px] opacity-70">(preview)</span>}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setCollapsedPersist(true)}
          aria-label="Ocultar"
          className="h-9 w-9 shrink-0 rounded-md grid place-items-center text-muted-foreground hover:bg-muted md:h-7 md:w-full"
        >
          <X className="h-4 w-4" />
        </button>
      {pathname.startsWith("/admin") || pathname.startsWith("/proveedor") ? null : null}
    </div>
  );
}
