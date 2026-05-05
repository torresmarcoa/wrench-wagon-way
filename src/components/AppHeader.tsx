import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Bell } from "lucide-react";
import { RoleSwitcher } from "./RoleSwitcher";

export function AppHeader() {
  const { user, role } = useAuth();
  const label = role === "admin" ? "Admin" : role === "proveedor" ? "Proveedor" : "Cliente";
  return (
    <header className="bg-background/80 backdrop-blur-xl sticky top-0 z-40 border-b border-border/60">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center"><Logo /></Link>
        {user && (
          <div className="flex items-center gap-2">
            <RoleSwitcher />
            <span className="hidden sm:inline text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary-soft text-primary font-semibold">{label}</span>
            <Button variant="ghost" size="icon" className="rounded-full" asChild>
              <Link to="/notificaciones"><Bell className="h-4 w-4" /></Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
