import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { ChevronRight, User, HelpCircle, Settings, Shield, FileText, Clock, LogOut, Car, MapPin, Award, Star, Briefcase, BadgeCheck, Check, Sparkles, CalendarDays, CreditCard, Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useMembership } from "@/hooks/use-membership";

const DEFAULT_BENEFITS = [
  "Asistencia vial 24/7",
  "Grúa a tu ubicación",
  "Ambulancia médica",
  "Asesoría legal telefónica",
  "Ajustador de siniestros",
];

const items = [
  { to: "/perfil/info", label: "Información Personal", icon: User },
  { to: "/vehiculos", label: "Mis Vehículos", icon: Car },
  { to: "/pagos/metodos", label: "Métodos de Pago", icon: CreditCard },
  { to: "/notificaciones", label: "Notificaciones", icon: Bell },
  { to: "/historial", label: "Historial", icon: Clock },
  { to: "/cobertura", label: "Cobertura de Servicios", icon: MapPin },
  { to: "/lealtad", label: "Programa de Lealtad", icon: Award },
  { to: "/perfil/config", label: "Configuración", icon: Settings },
  { to: "/perfil/seguridad", label: "Seguridad", icon: Shield },
  { to: "/costos", label: "Costo por Servicio", icon: CreditCard },
  { to: "/privacidad", label: "Política de Privacidad", icon: Shield },
  { to: "/terminos", label: "Términos y Condiciones", icon: FileText },
  { to: "/ayuda", label: "Ayuda y Soporte", icon: HelpCircle },
];

export default function Profile() {
  const { user, roles, signOut } = useAuth();
  const { plan, isActive, membership } = useMembership();
  const nav = useNavigate();
  const [profile, setProfile] = useState<{ full_name: string | null; phone: string | null } | null>(null);
  const [stats, setStats] = useState({ completed: 0, rating: 0 });
  const [providerStatus, setProviderStatus] = useState<string | null | "none">(null);
  const initials = profile?.full_name?.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase() ?? "U";
  const isProvider = roles.includes("proveedor");

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle()
      .then(({ data }) => setProfile(data));
    supabase.from("service_requests").select("id", { count: "exact", head: true })
      .eq("client_id", user.id).eq("status", "completed")
      .then(({ count }) => setStats((s) => ({ ...s, completed: count ?? 0 })));
    supabase.from("providers").select("status").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setProviderStatus(data?.status ?? "none"));
  }, [user]);

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader />
      <main className="container max-w-2xl py-7 space-y-6">
        {/* Profile hero */}
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-primary text-primary-foreground grid place-items-center font-bold text-xl shadow-glow">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-xl truncate">{profile?.full_name ?? "Usuario"}</h1>
            <p className="text-sm text-muted-foreground truncate">{user?.email}</p>
          </div>
          <Button variant="ghost" size="sm" className="rounded-full" asChild>
            <Link to="/perfil/info">Editar</Link>
          </Button>
        </div>

        {/* Active plan card */}
        {plan && isActive ? (
          (() => {
            const benefits = (plan.benefits && plan.benefits.length > 0 ? plan.benefits : DEFAULT_BENEFITS).slice(0, 5);
            const renewal = membership?.current_period_end
              ? new Date(membership.current_period_end).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })
              : null;
            return (
              <div className="rounded-2xl p-4 sm:p-5 border border-accent-electric/30 bg-gradient-to-br from-accent-electric/10 via-accent-electric/5 to-transparent shadow-card">
                {/* Header row */}
                <div className="flex items-start gap-3">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-accent-electric text-white grid place-items-center shrink-0 shadow-glow">
                    <BadgeCheck className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-accent-electric">
                      Tu plan LIBRA
                    </p>
                    <p className="font-bold text-base sm:text-lg leading-tight break-words">{plan.name}</p>
                    {renewal && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />
                        Vence {renewal}
                      </p>
                    )}
                  </div>
                  <Badge className="gap-1 bg-success text-white hover:bg-success border-0 shadow-sm shrink-0 whitespace-nowrap">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    Activo
                  </Badge>
                </div>

                {/* Benefits */}
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                  {benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-[12.5px] leading-snug">
                      <Check className="h-3.5 w-3.5 text-accent-electric shrink-0 mt-0.5" />
                      <span className="break-words">{b}</span>
                    </li>
                  ))}
                </ul>

                {/* Actions */}
                <div className="mt-4 flex flex-col sm:flex-row gap-2">
                  <Button asChild variant="outline" size="sm" className="flex-1 rounded-xl border-accent-electric/40 text-accent-electric hover:bg-accent-electric/10 hover:text-accent-electric">
                    <Link to="/mi-poliza">Ver póliza</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1 rounded-xl bg-accent-electric text-white hover:bg-accent-electric/90">
                    <Link to="/cotizar"><Sparkles className="h-3.5 w-3.5" /> Cambiar plan</Link>
                  </Button>
                </div>
              </div>
            );
          })()
        ) : (
          <Link
            to="/cotizar"
            className="block rounded-2xl p-4 sm:p-5 border border-dashed border-accent-electric/40 bg-accent-electric/5 hover:bg-accent-electric/10 transition-smooth"
          >
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-accent-electric/15 text-accent-electric grid place-items-center shrink-0">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm sm:text-base text-foreground">Aún no tienes un plan activo</p>
                <p className="text-[12px] text-muted-foreground break-words">Cotiza tu plan LIBRA y protégete en cada kilómetro.</p>
              </div>
              <ChevronRight className="h-4 w-4 text-accent-electric shrink-0" />
            </div>
          </Link>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-card rounded-2xl p-5 border border-border/40 shadow-card">
            <Clock className="h-4 w-4 text-primary mb-2.5" />
            <p className="text-2xl font-bold">{stats.completed}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Servicios completados</p>
          </div>
          <div className="bg-card rounded-2xl p-5 border border-border/40 shadow-card">
            <Star className="h-4 w-4 text-warning mb-2.5 fill-warning" />
            <p className="text-2xl font-bold">{stats.rating || "—"}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Calificación promedio</p>
          </div>
        </div>


        {/* Become a provider CTA */}
        {providerStatus !== null && (providerStatus === "none" || (isProvider && providerStatus !== "approved")) && (
          <Link
            to="/proveedor/registro"
            className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-primary text-primary-foreground shadow-glow hover:opacity-95 transition-smooth"
          >
            <div className="h-11 w-11 rounded-xl bg-white/15 grid place-items-center shrink-0">
              <Briefcase className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">
                {providerStatus === "none" ? "Conviértete en proveedor" : "Continúa tu registro de proveedor"}
              </p>
              <p className="text-xs opacity-90 truncate">
                {providerStatus === "none"
                  ? "Recibe solicitudes y genera ingresos en tu zona."
                  : "Te falta poco para ser aprobado."}
              </p>
            </div>
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}

        {/* Menu */}
        <div className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden divide-y divide-border/40">
          {items.map((it) => (
            <Link key={it.to} to={it.to} className="flex items-center gap-3.5 px-4 py-4 hover:bg-accent/50 transition-smooth">
              <div className="h-10 w-10 rounded-xl bg-primary-soft grid place-items-center shrink-0">
                <it.icon className="h-4 w-4 text-primary" />
              </div>
              <span className="flex-1 font-medium text-sm">{it.label}</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </div>


        <Button
          variant="ghost"
          className="w-full text-destructive hover:bg-destructive/5 hover:text-destructive rounded-2xl h-12"
          onClick={async () => { await signOut(); nav("/auth"); }}
        >
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </Button>
      </main>
      <BottomNav />
    </div>
  );
}
