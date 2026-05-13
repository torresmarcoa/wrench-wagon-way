import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Logo } from "@/components/Logo";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const schema = z.object({
  email: z.string().trim().email("Correo inválido").max(255),
  password: z.string().min(6, "Mínimo 6 caracteres").max(72),
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
});

type Role = "cliente" | "proveedor";

export default function Auth() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<Role>("cliente");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "" });

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (user) return <Navigate to="/" replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = schema.parse(form);
        const { error } = await supabase.auth.signUp({
          email: parsed.email,
          password: parsed.password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { full_name: parsed.fullName, phone: parsed.phone, role },
          },
        });
        if (error) throw error;
        toast.success("Cuenta creada. Iniciando sesión...");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password,
        });
        if (error) throw error;
        toast.success("Bienvenido");
      }
      nav("/");
    } catch (err: any) {
      toast.error(err.message ?? "Error de autenticación");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <PageMeta
        title="Iniciar sesión o registrarse — LIBRA"
        description="Accede a tu cuenta LIBRA o regístrate como cliente o proveedor para solicitar y ofrecer asistencia vial 24/7."
        canonicalPath="/auth"
      />
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-elevated">
        <div className="flex flex-col items-center mb-6 gap-3">
          <Logo size={56} />
          <p className="text-sm text-muted-foreground text-center">Asistencia vial inmediata, 24/7</p>
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="login">Iniciar sesión</TabsTrigger>
            <TabsTrigger value="signup">Registrarse</TabsTrigger>
          </TabsList>

          {mode === "login" && (
            <button
              type="button"
              onClick={() => setForm({ ...form, email: "test@libra.app", password: "Test1234!" })}
              className="mt-4 w-full text-left rounded-xl border border-dashed border-primary/30 bg-primary-soft px-3 py-2.5 hover:bg-primary/10 transition-smooth"
            >
              <p className="text-[10px] uppercase tracking-wider text-primary font-bold">🧪 Cuenta de prueba</p>
              <p className="text-xs text-muted-foreground mt-0.5"><strong>test@libra.app</strong> / Test1234! · click para autocompletar</p>
            </button>
          )}

          <form onSubmit={submit} className="space-y-4 mt-6">
            <TabsContent value="signup" className="space-y-4 mt-0">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button" variant={role === "cliente" ? "default" : "outline"}
                  onClick={() => setRole("cliente")}
                >Soy cliente</Button>
                <Button
                  type="button" variant={role === "proveedor" ? "default" : "outline"}
                  onClick={() => setRole("proveedor")}
                >Soy proveedor</Button>
              </div>
              <div>
                <Label htmlFor="name">Nombre completo</Label>
                <Input id="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </div>
            </TabsContent>

            <div>
              <Label htmlFor="email">Correo</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div>
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "login" ? "Entrar" : "Crear cuenta"}
            </Button>
          </form>
        </Tabs>
      </Card>
    </main>
  );
}
