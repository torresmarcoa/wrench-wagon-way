import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Mail, Phone, User, BadgeCheck, AlertCircle, IdCard, Upload, Eye } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
});

export default function PersonalInfo() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ full_name: "", phone: "" });
  const [ineUrl, setIneUrl] = useState<string | null>(null);
  const [inePreview, setInePreview] = useState<string | null>(null);
  const [uploadingIne, setUploadingIne] = useState(false);
  const [busy, setBusy] = useState(false);
  const verified = !!user?.email_confirmed_at;

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, phone, ine_url").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        setForm({ full_name: data?.full_name ?? "", phone: data?.phone ?? "" });
        setIneUrl((data as any)?.ine_url ?? null);
      });
  }, [user]);

  useEffect(() => {
    if (!ineUrl) { setInePreview(null); return; }
    supabase.storage.from("client-docs").createSignedUrl(ineUrl, 300)
      .then(({ data }) => setInePreview(data?.signedUrl ?? null));
  }, [ineUrl]);

  async function uploadIne(file: File) {
    if (!user) return;
    if (file.size > 8 * 1024 * 1024) { toast.error("Máx. 8 MB"); return; }
    setUploadingIne(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${user.id}/ine-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("client-docs")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { error: dbErr } = await supabase.from("profiles").update({ ine_url: path } as any).eq("id", user.id);
      if (dbErr) throw dbErr;
      setIneUrl(path);
      toast.success("INE cargada correctamente");
    } catch (e: any) {
      toast.error(e.message ?? "Error al subir INE");
    } finally { setUploadingIne(false); }
  }


  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const parsed = schema.parse(form);
      const { error } = await supabase.from("profiles").update(parsed).eq("id", user!.id);
      if (error) throw error;
      toast.success("Datos actualizados");
    } catch (err: any) {
      toast.error(err.message ?? "Error");
    } finally { setBusy(false); }
  }

  async function resendVerification() {
    if (!user?.email) return;
    const { error } = await supabase.auth.resend({ type: "signup", email: user.email });
    if (error) toast.error(error.message);
    else toast.success("Email de verificación enviado");
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => nav("/perfil")}><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl font-bold">Información Personal</h1>
            <p className="text-sm text-muted-foreground">Actualiza tus datos</p>
          </div>
        </div>

        <Card className="p-5 shadow-card">
          <h2 className="font-semibold mb-3 flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /> Verificación de Email</h2>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-accent">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.email}</p>
              {verified ? (
                <p className="text-xs text-success flex items-center gap-1 mt-0.5"><BadgeCheck className="h-3 w-3" /> Verificado</p>
              ) : (
                <p className="text-xs text-warning flex items-center gap-1 mt-0.5"><AlertCircle className="h-3 w-3" /> Sin verificar</p>
              )}
            </div>
            {!verified && <Button size="sm" variant="outline" onClick={resendVerification}>Reenviar</Button>}
          </div>
        </Card>

        <Card className="p-5 shadow-card">
          <form onSubmit={save} className="space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><User className="h-4 w-4 text-primary" /> Datos personales</h2>
            <div>
              <Label>Nombre completo</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required maxLength={100} />
            </div>
            <div>
              <Label className="flex items-center gap-1"><Phone className="h-3 w-3" /> Teléfono</Label>
              <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={20} />
            </div>
            <div>
              <Label className="flex items-center gap-1"><Mail className="h-3 w-3" /> Correo Electrónico</Label>
              <Input value={user?.email ?? ""} disabled />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>Guardar cambios</Button>
          </form>
        </Card>

        <Card className="p-5 shadow-card">
          <h2 className="font-semibold flex items-center gap-2 mb-1"><IdCard className="h-4 w-4 text-primary" /> Identificación (INE)</h2>
          <p className="text-xs text-muted-foreground mb-3">
            Sube una foto clara de tu INE. Solo el proveedor asignado a un servicio activo podrá verla durante la asistencia.
          </p>
          {inePreview ? (
            <div className="space-y-3">
              <img src={inePreview} alt="INE" className="w-full max-h-56 object-contain rounded-lg border bg-muted" />
              <div className="flex gap-2">
                <a href={inePreview} target="_blank" rel="noreferrer" className="flex-1">
                  <Button type="button" variant="outline" className="w-full"><Eye className="h-4 w-4 mr-2" />Ver</Button>
                </a>
                <label className="flex-1">
                  <input type="file" accept="image/*,application/pdf" className="hidden"
                    onChange={(e) => e.target.files?.[0] && uploadIne(e.target.files[0])} />
                  <Button type="button" variant="outline" className="w-full" disabled={uploadingIne} asChild>
                    <span><Upload className="h-4 w-4 mr-2" />{uploadingIne ? "Subiendo…" : "Reemplazar"}</span>
                  </Button>
                </label>
              </div>
            </div>
          ) : (
            <label className="block">
              <input type="file" accept="image/*,application/pdf" className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadIne(e.target.files[0])} />
              <Button type="button" className="w-full" disabled={uploadingIne} asChild>
                <span><Upload className="h-4 w-4 mr-2" />{uploadingIne ? "Subiendo…" : "Subir INE"}</span>
              </Button>
            </label>
          )}
        </Card>
      </main>

      <BottomNav />
    </div>
  );
}
