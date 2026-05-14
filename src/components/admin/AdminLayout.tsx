import { useEffect, useState, ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "./AdminSidebar";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { RoleSwitcher } from "@/components/RoleSwitcher";

const ADMIN_ROLES = new Set([
  "admin", "super_admin", "operator", "support", "finance", "provider_manager",
]);

export function AdminLayout({ children }: { children?: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [allowed, setAllowed] = useState<null | boolean>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth", { replace: true }); return; }
    (async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (error) { setAllowed(false); return; }
      const roles = (data ?? []).map((r: any) => r.role);
      setAllowed(roles.some((r: string) => ADMIN_ROLES.has(r)));
    })();
  }, [user, authLoading, navigate]);

  const titleFromPath = (() => {
    if (pathname === "/admin") return "Panel ejecutivo";
    const seg = pathname.split("/")[2] ?? "";
    const map: Record<string, string> = {
      dispatch: "Dispatch Center", payouts: "Pagos a proveedores",
      pagos: "Stripe Payments", webhooks: "Audit de webhooks",
      agentes: "Equipo de soporte", evidencia: "Evidencia",
      servicios: "Servicios", usuarios: "Usuarios", proveedores: "Proveedores",
      membresias: "Membresías", "cobertura-admin": "Cobertura",
      analytica: "Analítica", soporte: "Soporte", configuracion: "Configuración",
    };
    return map[seg] ?? "Admin";
  })();

  if (authLoading || allowed === null) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!allowed) {
    return (
      <div className="min-h-screen grid place-items-center bg-background p-6">
        <div className="max-w-sm text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-destructive mx-auto" />
          <h1 className="text-xl font-semibold">Acceso restringido</h1>
          <p className="text-sm text-muted-foreground">No tienes permisos para entrar al panel administrativo de LIBRA.</p>
          <Button onClick={() => navigate("/")}>Volver</Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-muted/30">
        <AdminSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-14 flex items-center gap-3 border-b border-border/60 bg-background/80 backdrop-blur px-4">
            <SidebarTrigger />
            {pathname !== "/admin" && (
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full h-8 w-8 shrink-0"
                onClick={() => navigate("/admin")}
                aria-label="Volver al panel"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">LIBRA Operations</p>
              <h1 className="text-sm font-semibold truncate">{titleFromPath}</h1>
            </div>
            <RoleSwitcher />
            <PaymentTestModeBanner />
          </header>
          <main className="flex-1 overflow-x-hidden">
            {children ?? <Outlet />}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
