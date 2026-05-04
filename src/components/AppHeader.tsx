import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut } from "lucide-react";

export function AppHeader() {
  const { user, role, signOut } = useAuth();
  const label = role === "admin" ? "Admin" : role === "proveedor" ? "Proveedor" : "Cliente";
  return (
    <header className="border-b bg-card/80 backdrop-blur sticky top-0 z-40">
      <div className="container flex h-14 items-center justify-between">
        <Link to="/"><Logo /></Link>
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-xs px-2 py-1 rounded-full bg-accent text-accent-foreground font-medium">{label}</span>
            <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
          </div>
        )}
      </div>
    </header>
  );
}
