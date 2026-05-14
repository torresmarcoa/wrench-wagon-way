import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Check, FlaskConical, Shield, User, Wrench } from "lucide-react";

type TesterRole = "cliente" | "proveedor" | "admin";

const ROLES: { id: TesterRole; label: string; route: string; icon: typeof User }[] = [
  { id: "cliente", label: "Cliente", route: "/", icon: User },
  { id: "proveedor", label: "Proveedor", route: "/proveedor/evidencia", icon: Wrench },
  { id: "admin", label: "Admin", route: "/admin", icon: Shield },
];

const KEY = "libra_tester_role";

function currentRole(pathname: string): TesterRole {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/proveedor") || pathname.startsWith("/soporte")) return "proveedor";
  return "cliente";
}

export function TesterRoleSwitcher() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const active = currentRole(pathname);

  const go = (r: typeof ROLES[number]) => {
    localStorage.setItem(KEY, r.id);
    navigate(r.route);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[100] print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            className="rounded-full h-10 px-4 gap-2 shadow-lg bg-foreground text-background hover:bg-foreground/90"
          >
            <FlaskConical className="h-4 w-4" />
            <span className="text-xs font-medium">Tester · {ROLES.find(r => r.id === active)?.label}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-52">
          <DropdownMenuLabel className="text-xs">Cambiar de vista</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {ROLES.map((r) => {
            const Icon = r.icon;
            return (
              <DropdownMenuItem key={r.id} onClick={() => go(r)} className="cursor-pointer gap-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1">{r.label}</span>
                {active === r.id && <Check className="h-3.5 w-3.5 text-primary" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
