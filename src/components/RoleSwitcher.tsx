import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { Repeat, Check } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const LABEL: Record<string, string> = { cliente: "Cliente", proveedor: "Proveedor", admin: "Admin" };
const ROLE_HOME: Record<string, string> = { cliente: "/", proveedor: "/proveedor", admin: "/admin" };

function shouldNavigate(pathname: string, target: string) {
  if (target === "cliente") return pathname !== "/";
  if (target === "proveedor") return !pathname.startsWith("/proveedor");
  if (target === "admin") return !pathname.startsWith("/admin");
  return true;
}

export function RoleSwitcher() {
  const { roles, role, setActiveRole } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  if (roles.length < 2) return null;

  const handleSelect = (r: string) => {
    setActiveRole(r as any);
    if (shouldNavigate(pathname, r)) nav(ROLE_HOME[r] ?? "/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full h-8 gap-1.5 text-xs">
          <Repeat className="h-3.5 w-3.5" />
          {LABEL[role ?? ""] ?? "Rol"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs">Simular rol</DropdownMenuLabel>
        {roles.map((r) => (
          <DropdownMenuItem key={r} onClick={() => setActiveRole(r)} className="cursor-pointer">
            <span className="flex-1">{LABEL[r]}</span>
            {role === r && <Check className="h-3.5 w-3.5 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
