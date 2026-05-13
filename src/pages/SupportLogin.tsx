import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Headphones, Loader2 } from "lucide-react";

export default function SupportLogin() {
  const { user, role, roles, loading } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  // Si ya hay sesión, decide a dónde redirigir.
  useEffect(() => {
    if (loading || !user) return;
    if (roles.includes("agente") || roles.includes("admin")) {
      nav("/soporte", { replace: true });
    } else {
      setDenied(true);
    }
  }, [loading, user, roles, nav]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setDenied(false);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      // El effect de arriba se encarga de redirigir según el rol.
    } catch (err: any) {
      toast.error(err.message ?? "No pudimos iniciar sesión");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;
  if (user && (role === "agente" || role === "admin")) return <Navigate to="/soporte" replace />;

  return (
    <>
      <PageMeta title="Equipo Libra · Soporte" description="Acceso para agentes de soporte." />
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-6 sm:p-8 shadow-elevated">
          <div className="flex flex-col items-center mb-6 gap-3">
            <Logo size={48} />
            <div className="flex items-center gap-2 text-accent-electric">
              <Headphones className="h-4 w-4" />
              <p className="text-sm font-semibold">Equipo de Soporte</p>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Acceso exclusivo para agentes autorizados.
            </p>
          </div>

          {denied && (
            <div className="mb-4 rounded-lg border border-emergency/40 bg-emergency/10 px-3 py-2 text-sm text-emergency">
              Tu cuenta no tiene acceso al panel de soporte. Contacta al administrador.
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="email">Correo</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Entrar al panel
            </Button>
          </form>

          <p className="mt-4 text-[11px] text-center text-muted-foreground">
            ¿Eres cliente? <a href="/auth" className="underline">Inicia sesión aquí</a>.
          </p>
        </Card>
      </div>
    </>
  );
}
