import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  providerId: string;
  currentPct: number;
  onSaved: () => void;
}

export function UpdateCommissionDialog({
  open,
  onOpenChange,
  providerId,
  currentPct,
  onSaved,
}: Props) {
  const [pct, setPct] = useState(String(currentPct ?? 15));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    const value = Number(pct);
    if (Number.isNaN(value) || value < 0 || value > 100) {
      toast.error("Comisión inválida (0-100)");
      return;
    }
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { error: e1 } = await supabase
        .from("providers")
        .update({ commission_pct: value })
        .eq("id", providerId);
      if (e1) throw e1;

      const { error: e2 } = await supabase.from("provider_commissions").insert({
        provider_id: providerId,
        commission_pct: value,
        note: note || null,
        created_by: auth.user?.id ?? null,
      });
      if (e2) throw e2;

      toast.success("Comisión actualizada");
      onOpenChange(false);
      onSaved();
    } catch (err: any) {
      toast.error(err?.message ?? "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar comisión</DialogTitle>
          <DialogDescription>
            Define el porcentaje de comisión que se cobrará al proveedor en cada servicio.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="pct">Comisión %</Label>
            <Input
              id="pct"
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note">Nota (opcional)</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Motivo del cambio"
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Guardando..." : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
