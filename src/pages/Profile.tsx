import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronRight, User, HelpCircle, Settings, Shield, CreditCard, Clock, LogOut, Car, Bell } from "lucide-react";

const items = [
  { to: "/perfil/info", label: "Información Personal", icon: User },
  { to: "/vehiculos", label: "Mis Vehículos", icon: Car },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/notificaciones", label: "Notificaciones", icon: Bell },
  { to: "/pagos", label: "Métodos de Pago", icon: CreditCard },
  { to: "/perfil/seguridad", label: "Seguridad", icon: Shield },
  { to: "/ayuda", label: "Ayuda y Soporte", icon: HelpCircle },
  { to: "/perfil/config", label: "Configuración", icon: Settings },
];

export default function Profile() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [profile, setProfile] = useState<{ full_name: string | null; phone: string | null } | null>(null);
  const [stats, setStats] = useState({ completed: 0, rating: 0 });
  const initials = profile?.full_name?.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase() ?? "U";

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle()
      .then(({ data }) => setProfile(data));
    supabase.from("service_requests").select("id", { count: "exact", head: true })
      .eq("client_id", user.id).eq("status", "completed")
      .then(({ count }) => setStats((s) => ({ ...s, completed: count ?? 0 })));
  }, [user]);

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-4">
        <Card className="p-5 shadow-card bg-gradient-primary text-primary-foreground">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-primary-foreground/20 grid place-items-center font-bold text-lg">{initials}</div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-lg truncate">{profile?.full_name ?? "Usuario"}</p>
              <p className="text-sm opacity-90 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div className="bg-primary-foreground/15 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold">{stats.completed}</p>
              <p className="text-[11px] opacity-90">Servicios completados</p>
            </div>
            <div className="bg-primary-foreground/15 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold">{stats.rating || "—"}</p>
              <p className="text-[11px] opacity-90">Calificación promedio</p>
            </div>
          </div>
        </Card>

        <Card className="divide-y overflow-hidden">
          {items.map((it) => (
            <Link key={it.to} to={it.to} className="flex items-center gap-3 p-4 hover:bg-accent transition-smooth">
              <it.icon className="h-5 w-5 text-primary" />
              <span className="flex-1 font-medium text-sm">{it.label}</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </Card>

        <Button
          variant="outline"
          className="w-full text-destructive border-destructive/30 hover:bg-destructive/5"
          onClick={async () => { await signOut(); nav("/auth"); }}
        >
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </Button>
      </main>
      <BottomNav />
    </div>
  );
}
