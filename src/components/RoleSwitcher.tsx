import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { Repeat, Check } from "lucide-react";

const LABEL: Record<string, string> = { cliente: "Cliente", proveedor: "Proveedor", admin: "Admin" };

export function RoleSwitcher() {
  const { roles, role, setActiveRole } = useAuth();
  if (roles.length < 2) return null;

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
