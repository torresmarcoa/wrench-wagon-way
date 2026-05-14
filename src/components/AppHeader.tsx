import { Link, useNavigate } from "react-router-dom";
import { Logo } from "./Logo";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Bell, ArrowLeft } from "lucide-react";
import { RoleSwitcher } from "./RoleSwitcher";

interface AppHeaderProps {
  /** Show a back button on the left. Pass `true` to use history.back(), or a route string to navigate there. */
  back?: boolean | string;
  /** Optional title shown next to the back button instead of the logo. */
  title?: string;
}

export function AppHeader({ back = true, title }: AppHeaderProps = {}) {
  const { user, role } = useAuth();
  const nav = useNavigate();
  const label = role === "admin" ? "Admin" : role === "proveedor" ? "Proveedor" : "Cliente";
  const showBack = back !== false;

  const handleBack = () => {
    if (typeof back === "string") nav(back);
    else if (window.history.length > 1) nav(-1);
    else nav("/");
  };

  return (
    <header className="bg-background/80 backdrop-blur-xl sticky top-0 z-40 border-b border-border/60">
      <div className="container flex h-16 items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {showBack && (
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full -ml-2 shrink-0"
              onClick={handleBack}
              aria-label="Volver"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {title ? (
            <h1 className="font-semibold text-base truncate">{title}</h1>
          ) : (
            <Link to="/" className="flex items-center"><Logo /></Link>
          )}
        </div>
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
