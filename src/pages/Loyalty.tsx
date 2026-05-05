import { Award, Star, Battery, Percent, Truck, Crown } from "lucide-react";
import { InfoPage } from "@/components/InfoPage";
import { Button } from "@/components/ui/button";

const tiers = [
  {
    name: "Bronce",
    range: "0 - 499 pts",
    icon: "B",
    color: "from-amber-700 to-amber-900",
    benefits: ["Sin descuento", "Prioridad estándar", "1 punto por cada $10 MXN"],
  },
  {
    name: "Plata",
    range: "500 - 1499 pts",
    icon: "S",
    color: "from-slate-400 to-slate-600",
    current: true,
    benefits: [
      "10% de descuento en servicios",
      "Prioridad media",
      "1.5 puntos por cada $10 MXN",
      "Acceso a promociones exclusivas",
    ],
  },
  {
    name: "Oro",
    range: "1500 - 2999 pts",
    icon: "G",
    color: "from-yellow-400 to-yellow-600",
    benefits: [
      "15% de descuento en servicios",
      "Prioridad alta",
      "2 puntos por cada $10 MXN",
      "1 servicio gratuito al mes",
      "Soporte 24/7 preferencial",
    ],
  },
];

const rewards = [
  { icon: Battery, title: "Batería de Regalo", desc: "Batería nueva instalada gratis" },
  { icon: Percent, title: "Descuento", desc: "50% en tu próximo servicio" },
  { icon: Truck, title: "Servicio de Grúa Gratis", desc: "1 servicio de grúa sin costo" },
];

const activity = [
  { title: "Servicio de grúa", date: "Completado", points: "+100", icon: Truck },
  { title: "Cambio de llanta", date: "3 meses de beneficios", points: "+45", icon: Star },
  { title: "Membresía Premium", date: "3 meses de beneficios", points: "2000", icon: Crown },
];

export default function Loyalty() {
  return (
    <InfoPage title="Programa de Lealtad" subtitle="Gana puntos y obtén recompensas" icon={Award}>
      {/* Points hero */}
      <section className="bg-gradient-emergency text-emergency-foreground rounded-2xl p-5 shadow-emergency relative overflow-hidden">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <p className="text-[11px] uppercase tracking-wider opacity-90 font-semibold">Tienes</p>
        <p className="text-4xl font-bold mt-1">1,250 <span className="text-base font-medium opacity-90">puntos</span></p>
        <div className="mt-4 h-2 rounded-full bg-white/20 overflow-hidden">
          <div className="h-full w-[60%] bg-white rounded-full" />
        </div>
        <p className="text-xs opacity-95 mt-2">Faltan +250 puntos para Plata</p>
      </section>

      {/* Tiers */}
      <section className="space-y-3">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Niveles de membresía</p>
        {tiers.map((t) => (
          <div key={t.name} className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden">
            <div className="flex items-center gap-3 p-4 border-b border-border/40">
              <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${t.color} text-white grid place-items-center font-bold`}>
                {t.icon}
              </div>
              <div className="flex-1">
                <p className="font-bold">{t.name}</p>
                <p className="text-xs text-muted-foreground">{t.range}</p>
              </div>
              {t.current && (
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-warning-soft text-warning font-semibold">Nivel actual</span>
              )}
            </div>
            <ul className="p-4 space-y-1.5 text-sm text-muted-foreground">
              {t.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" /> {b}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Rewards */}
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Canjear puntos</p>
        <div className="space-y-3">
          {rewards.map((r) => (
            <div key={r.title} className="bg-card rounded-2xl border border-border/40 shadow-card p-4 flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-emergency-soft text-emergency grid place-items-center shrink-0">
                <r.icon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.desc}</p>
              </div>
              <Button size="sm" className="rounded-full bg-emergency hover:bg-emergency/90">Canjear</Button>
            </div>
          ))}
        </div>
      </section>

      {/* Activity */}
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Actividad reciente</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {activity.map((a) => (
            <div key={a.title} className="flex items-center gap-3 p-4">
              <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center">
                <a.icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{a.title}</p>
                <p className="text-xs text-muted-foreground">{a.date}</p>
              </div>
              <span className="text-sm font-bold text-success">{a.points} <span className="text-[10px] text-muted-foreground font-normal">puntos</span></span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-primary-soft rounded-2xl p-5 border border-primary/10">
        <p className="font-semibold text-primary mb-2">¿Cómo ganar puntos?</p>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li>• Contrata servicios y gana puntos automáticamente</li>
          <li>• Refiere a amigos y obtén puntos especiales</li>
          <li>• Aprovecha <strong className="text-foreground">promociones</strong> y eventos para ganar muchos más puntos</li>
        </ul>
      </section>
    </InfoPage>
  );
}
