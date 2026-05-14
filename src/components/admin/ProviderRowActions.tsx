import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ProviderRow {
  id: string;
  status: string;
  business_name: string;
}

interface Props {
  provider: ProviderRow;
  onView: () => void;
  onEditCommission: () => void;
  onChanged: () => void;
}

export function ProviderRowActions({ provider, onView, onEditCommission, onChanged }: Props) {
  async function setStatus(status: "approved" | "suspended" | "pending") {
    const { error } = await supabase
      .from("providers")
      .update({ status })
      .eq("id", provider.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Proveedor ${status === "approved" ? "aprobado" : status === "suspended" ? "suspendido" : "marcado como pendiente"}`);
    onChanged();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Acciones</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{provider.business_name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onView}>Ver detalle</DropdownMenuItem>
        <DropdownMenuItem onSelect={onEditCommission}>Editar comisión</DropdownMenuItem>
        <DropdownMenuSeparator />
        {provider.status !== "approved" && (
          <DropdownMenuItem onSelect={() => setStatus("approved")}>
            Aprobar
          </DropdownMenuItem>
        )}
        {provider.status !== "suspended" && (
          <DropdownMenuItem
            onSelect={() => setStatus("suspended")}
            className="text-destructive focus:text-destructive"
          >
            Suspender
          </DropdownMenuItem>
        )}
        {provider.status === "suspended" && (
          <DropdownMenuItem onSelect={() => setStatus("pending")}>
            Marcar pendiente
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
