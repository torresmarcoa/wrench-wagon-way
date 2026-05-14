import { useLocation, Link } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Bell, LogOut, ExternalLink } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ADMIN_NAV } from "./adminNav";

function currentTitle(pathname: string) {
  const match = [...ADMIN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((i) => (i.to === "/admin" ? pathname === "/admin" : pathname.startsWith(i.to)));
  return match?.label ?? "Admin";
}

export function AdminTopbar() {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-card/80 px-3 backdrop-blur md:px-6">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
      <div className="flex flex-col leading-tight">
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Panel</span>
        <h1 className="text-sm font-semibold text-foreground">{currentTitle(pathname)}</h1>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
          <Link to="/">
            <ExternalLink className="mr-1.5 h-4 w-4" />
            Ver app
          </Link>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Notificaciones">
          <Bell className="h-4 w-4" />
        </Button>
        {user && (
          <div className="hidden items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1 text-xs md:flex">
            <span className="h-2 w-2 rounded-full bg-success" />
            <span className="text-muted-foreground">{user.email}</span>
          </div>
        )}
        <Button variant="ghost" size="icon" onClick={signOut} aria-label="Cerrar sesión">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
