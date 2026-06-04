import { Shield, Smartphone, KeyRound, Lock, Activity, AlertTriangle, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { InfoPage } from "@/components/InfoPage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";

export default function Security() {
  const [twoFA, setTwoFA] = useState(true);

  const status = [
    {
      icon: Smartphone,
      title: "Dispositivos Vinculados",
      desc: "2 dispositivos activos",
      to: "/perfil/seguridad/dispositivos",
      action: <ChevronRight className="h-4 w-4 text-muted-foreground" />,
    },
    {
      icon: KeyRound,
      title: "Autenticación de Dos Factores",
      desc: twoFA ? "Activada" : "Desactivada",
      action: <Switch checked={twoFA} onCheckedChange={setTwoFA} />,
    },
    {
      icon: Lock,
      title: "Cambiar Contraseña",
      desc: "Última actualización hace 30 días",
      to: "/perfil/seguridad/contrasena",
      action: <ChevronRight className="h-4 w-4 text-muted-foreground" />,
    },
  ];

  const activity = [
    { date: "Hoy, 10:30 AM", label: "Inicio de sesión", device: "iPhone · CDMX" },
    { date: "Ayer, 8:15 PM", label: "Inicio de sesión", device: "Web · CDMX" },
    { date: "26 feb 2026", label: "Cambio de contraseña", device: "iPhone" },
  ];

  return (
    <InfoPage title="Seguridad" subtitle="Protege tu cuenta" icon={Shield}>
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">
          Estado de seguridad
        </p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {status.map((it) => {
            const content = (
              <div className="flex items-center gap-3 p-4">
                <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center shrink-0">
                  <it.icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">{it.title}</p>
                  <p className="text-xs text-muted-foreground">{it.desc}</p>
                </div>
                {it.action}
              </div>
            );
            return it.to ? (
              <Link key={it.title} to={it.to} className="block hover:bg-muted/30">
                {content}
              </Link>
            ) : (
              <div key={it.title}>{content}</div>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">
          Actividad reciente
        </p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {activity.map((a) => (
            <div key={a.date} className="flex items-center gap-3 p-4">
              <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center shrink-0">
                <Activity className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{a.label}</p>
                <p className="text-xs text-muted-foreground">{a.device}</p>
              </div>
              <span className="text-xs text-muted-foreground">{a.date}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-destructive/5 border border-destructive/20 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-destructive/10 text-destructive grid place-items-center shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-foreground mb-1">¿Detectaste actividad sospechosa?</p>
            <p className="text-sm text-muted-foreground mb-3">
              Si crees que tu cuenta ha sido comprometida, contacta soporte inmediatamente.
            </p>
            <Button asChild variant="destructive" className="rounded-full">
              <Link to="/ayuda">Contactar Soporte</Link>
            </Button>
          </div>
        </div>
      </section>
    </InfoPage>
  );
}
