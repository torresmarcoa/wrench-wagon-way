import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Repeat, Check } from "lucide-react";

const LABEL: Record<string, string> = { cliente: "Cliente", proveedor: "Proveedor", admin: "Admin", agente: "Agente" };
const ALL_ROLES = ["cliente", "proveedor", "admin", "agente"] as const;

export function RoleSwitcher() {
  const { roles, role, setActiveRole, user } = useAuth();
  if (!user) return null;

  // En modo tester: siempre permitir alternar entre todos los roles aunque
  // el usuario solo tenga uno asignado en la base.
  const visibleRoles = ALL_ROLES;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full h-8 gap-1.5 text-xs">
          <Repeat className="h-3.5 w-3.5" />
          {LABEL[role ?? ""] ?? "Rol"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs">Simular rol (tester)</DropdownMenuLabel>
        {visibleRoles.map((r) => {
          const owned = roles.includes(r as any);
          return (
            <DropdownMenuItem key={r} onClick={() => setActiveRole(r as any)} className="cursor-pointer">
              <span className="flex-1">{LABEL[r]}</span>
              {!owned && <span className="text-[10px] text-muted-foreground mr-1">simulado</span>}
              {role === r && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
        {roles.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[10px] text-muted-foreground font-normal">
              Roles reales: {roles.map((r) => LABEL[r] ?? r).join(", ")}
            </DropdownMenuLabel>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
