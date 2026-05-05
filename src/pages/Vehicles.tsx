import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Car, Plus, Star, Trash2, Pencil, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  brand: z.string().trim().min(1, "Requerido").max(40),
  model: z.string().trim().min(1, "Requerido").max(40),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  plates: z.string().trim().min(2, "Placas requeridas").max(15),
  is_primary: z.boolean().optional(),
});

type Vehicle = { id: string; brand: string; model: string; year: number | null; plates: string; is_primary: boolean };

export default function Vehicles() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [list, setList] = useState<Vehicle[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState({ brand: "", model: "", year: "", plates: "", is_primary: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    const { data } = await supabase.from("vehicles").select("*").order("is_primary", { ascending: false }).order("created_at");
    setList((data ?? []) as Vehicle[]);
  }

  function openNew() {
    setEditing(null);
    setForm({ brand: "", model: "", year: "", plates: "", is_primary: list.length === 0 });
    setOpen(true);
  }
  function openEdit(v: Vehicle) {
    setEditing(v);
    setForm({ brand: v.brand, model: v.model, year: v.year?.toString() ?? "", plates: v.plates, is_primary: v.is_primary });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const parsed = schema.parse({ ...form, year: form.year || undefined });
      if (editing) {
        const { error } = await supabase.from("vehicles").update(parsed).eq("id", editing.id);
        if (error) throw error;
        toast.success("Vehículo actualizado");
      } else {
        const { error } = await supabase.from("vehicles").insert({
          user_id: user!.id,
          brand: parsed.brand,
          model: parsed.model,
          plates: parsed.plates,
          year: parsed.year,
          is_primary: parsed.is_primary,
        });
        if (error) throw error;
        toast.success("Vehículo agregado");
      }
      setOpen(false);
      load();
    } catch (err: any) {
      toast.error(err.message ?? "Error");
    } finally { setBusy(false); }
  }

  async function setPrimary(v: Vehicle) {
    const { error } = await supabase.from("vehicles").update({ is_primary: true }).eq("id", v.id);
    if (error) return toast.error(error.message);
    toast.success("Vehículo principal actualizado");
    load();
  }

  async function remove(v: Vehicle) {
    if (!confirm(`¿Eliminar ${v.brand} ${v.model}?`)) return;
    const { error } = await supabase.from("vehicles").delete().eq("id", v.id);
    if (error) return toast.error(error.message);
    toast.success("Eliminado");
    load();
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => nav("/perfil")}><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl font-bold">Mis Vehículos</h1>
            <p className="text-sm text-muted-foreground">Gestiona tus vehículos registrados</p>
          </div>
        </div>

        <Button onClick={openNew} variant="outline" className="w-full h-12 border-dashed">
          <Plus className="h-4 w-4" /> Agregar Vehículo
        </Button>

        {list.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Car className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>Aún no tienes vehículos registrados</p>
          </Card>
        ) : (
          list.map((v) => (
            <Card key={v.id} className="p-4 shadow-card">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-accent grid place-items-center">
                  <Car className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold truncate">{v.brand} {v.model}</p>
                    {v.is_primary && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary text-primary-foreground font-medium">Principal</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{v.year ?? "—"} · {v.plates}</p>
                </div>
                <div className="flex gap-1">
                  {!v.is_primary && (
                    <Button size="icon" variant="ghost" onClick={() => setPrimary(v)} title="Marcar como principal">
                      <Star className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => openEdit(v)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(v)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Editar vehículo" : "Nuevo vehículo"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Marca</Label><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required maxLength={40} /></div>
              <div><Label>Modelo</Label><Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} required maxLength={40} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Año</Label><Input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} min={1950} max={2100} /></div>
              <div><Label>Placas</Label><Input value={form.plates} onChange={(e) => setForm({ ...form, plates: e.target.value.toUpperCase() })} required maxLength={15} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.is_primary} onChange={(e) => setForm({ ...form, is_primary: e.target.checked })} />
              Marcar como vehículo principal
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={busy}>{editing ? "Guardar" : "Agregar"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <BottomNav />
    </div>
  );
}
