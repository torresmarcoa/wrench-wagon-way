import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Headphones, Loader2, Trash2, UserPlus } from "lucide-react";

type AgentRow = {
  user_id: string;
  full_name: string | null;
  phone: string | null;
};

export default function AdminAgents() {
  const { user, role, loading } = useAuth();
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [refreshing, setRefreshing] = useState(true);

  const load = useCallback(async () => {
    setRefreshing(true);
    const { data: rolesRows, error } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "agente");
    if (error) {
      toast.error(error.message);
      setRefreshing(false);
      return;
    }
    const ids = (rolesRows ?? []).map((r) => r.user_id);
    if (ids.length === 0) {
      setAgents([]);
      setRefreshing(false);
      return;
    }
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, full_name, phone")
      .in("id", ids);
    const map = new Map((profs ?? []).map((p: any) => [p.id, p]));
    setAgents(
      ids.map((id) => ({
        user_id: id,
        full_name: map.get(id)?.full_name ?? null,
        phone: map.get(id)?.phone ?? null,
      })),
    );
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (loading || role !== "admin") return;
    load();
  }, [loading, role, load]);

  const promote = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return;
    setBusy(true);
    try {
      const { data: uid, error } = await supabase.rpc("find_user_id_by_email", {
        _email: value,
      });
      if (error) throw error;
      if (!uid) {
        toast.error("No existe ningún usuario con ese correo. Pídele que se registre primero en /auth.");
        return;
      }
      const { error: insErr } = await supabase
        .from("user_roles")
        .insert({ user_id: uid as string, role: "agente" as any });
      if (insErr && !insErr.message.includes("duplicate")) throw insErr;
      toast.success("Agente promovido");
      setEmail("");
      load();
    } catch (err: any) {
      toast.error(err.message ?? "No se pudo promover");
    } finally {
      setBusy(false);
    }
  }, [email, load]);

  const revoke = useCallback(async (uid: string) => {
    if (!confirm("¿Revocar acceso de soporte a este usuario?")) return;
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", uid)
      .eq("role", "agente");
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Acceso revocado");
    load();
  }, [load]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (role !== "admin") return <Navigate to="/" replace />;

  return (
    <>
      <PageMeta title="Equipo de soporte · Admin" description="Administra los agentes que atienden el chat de ayuda." />
      <div className="min-h-screen bg-background">
        <AppHeader back="/admin" title="Equipo de soporte" />
        <main className="container max-w-3xl py-6 space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Headphones className="h-4 w-4 text-accent-electric" />
              <h2 className="font-semibold">Promover usuario a agente</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              El usuario debe tener una cuenta en Libra. Ingresa su correo para darle acceso al panel <code>/soporte</code>.
            </p>
            <form onSubmit={promote} className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <Label htmlFor="agent-email">Correo del empleado</Label>
                <Input
                  id="agent-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="empleado@libra.app"
                  required
                />
              </div>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UserPlus className="h-4 w-4 mr-2" />}
                Promover
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold mb-3">Agentes activos ({agents.length})</h2>
            {refreshing ? (
              <div className="text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Cargando…</div>
            ) : agents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no hay agentes. Promueve a alguien arriba.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {agents.map((a) => (
                  <li key={a.user_id} className="flex items-center justify-between py-3 gap-3">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{a.full_name ?? "Sin nombre"}</p>
                      <p className="text-xs text-muted-foreground truncate">{a.phone ?? a.user_id}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => revoke(a.user_id)}
                      className="text-emergency hover:text-emergency"
                    >
                      <Trash2 className="h-4 w-4 mr-1" /> Revocar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <p className="text-[11px] text-muted-foreground">
            Los agentes inician sesión en <a href="/soporte/login" className="underline">/soporte/login</a> y solo ven el chat de soporte.
          </p>
        </main>
      </div>
    </>
  );
}
