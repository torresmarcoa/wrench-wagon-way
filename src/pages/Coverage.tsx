import { MapPin, Fuel, Battery, Truck, Key, Wrench, CheckCircle2, XCircle } from "lucide-react";
import { InfoPage } from "@/components/InfoPage";

const services = [
  { icon: Fuel, title: "Sin Combustible", desc: "Entrega de combustible de emergencia", info: "5 litros incluidos", color: "text-warning bg-warning-soft" },
  { icon: Battery, title: "Batería Descargada", desc: "Arranque con cables pasacorriente", info: "Servicio incluye sin límite", color: "text-success bg-success-soft" },
  { icon: Truck, title: "Servicio de Grúa", desc: "Traslado de vehículo a taller", info: "Hasta 50 km incluidos", color: "text-primary bg-primary-soft" },
  { icon: Key, title: "Llaves Perdidas", desc: "Apertura de vehículo y cerrajería de urgencia por llaves perdidas o bloqueadas", info: "", color: "text-primary bg-primary-soft" },
  { icon: Wrench, title: "Reparación Menor", desc: "Reparación de desperfectos mecánicos menores", info: "", color: "text-warning bg-warning-soft" },
];

const zones = [
  { name: "Ciudad de México", time: "15 min", providers: 150 },
  { name: "Área Metropolitana", time: "20 - 25 min", providers: 95 },
  { name: "Monterrey", time: "15 - 35 min", providers: 89 },
  { name: "Guadalajara", time: "15 - 30 min", providers: 75 },
  { name: "León", time: "45 min", providers: 50 },
  { name: "Tijuana", time: "25 min", providers: 35 },
  { name: "Puebla", time: "20+ min", providers: 40 },
  { name: "Querétaro", time: "30 min", providers: 45 },
];

const exclusions = [
  "Servicio fuera de las zonas de cobertura especificadas",
  "Daños ocasionados por eventos naturales (terremotos, inundaciones)",
  "Vehículos con modificaciones no autorizadas",
  "Servicios solicitados bajo influencia de alcohol o drogas",
  "Daños intencionales por negligencia grave del usuario",
  "Vehículos utilizados para competencias o carreras",
];

export default function Coverage() {
  return (
    <InfoPage title="Cobertura de Servicios" subtitle="Disponibilidad y alcance de asistencia" icon={MapPin}>
      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Servicios disponibles</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {services.map((s) => (
            <div key={s.title} className="flex items-center gap-3 p-4">
              <div className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${s.color}`}>
                <s.icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{s.title}</p>
                <p className="text-xs text-muted-foreground">{s.desc}</p>
                {s.info && <p className="text-[11px] text-primary font-medium mt-0.5">{s.info}</p>}
              </div>
              <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Zonas de cobertura</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
          {zones.map((z) => (
            <div key={z.name} className="flex items-center gap-3 p-4">
              <div className="h-9 w-9 rounded-full bg-primary-soft grid place-items-center">
                <MapPin className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{z.name}</p>
                <p className="text-xs text-muted-foreground">Tiempo: {z.time} · {z.providers} proveedores</p>
              </div>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-success-soft text-success font-semibold">Disponible</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1">Exclusiones y limitaciones</p>
        <div className="bg-card rounded-2xl border border-border/40 shadow-card p-4 space-y-3">
          {exclusions.map((e) => (
            <div key={e} className="flex items-start gap-3 text-sm">
              <XCircle className="h-4 w-4 text-emergency mt-0.5 shrink-0" />
              <span className="text-muted-foreground">{e}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-gradient-primary text-primary-foreground rounded-2xl p-5 shadow-elevated">
        <p className="text-[11px] uppercase tracking-wider opacity-90 font-semibold">¿Expandimos cobertura?</p>
        <p className="text-sm opacity-95 mt-2 leading-relaxed">
          Constantemente estamos expandiendo nuestra red de proveedores. Si tu zona no está cubierta,
          envíanos un mensaje y te notificaremos cuando esté disponible.
        </p>
      </section>
    </InfoPage>
  );
}
