import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Clock, MapPin, CheckCircle2, AlertTriangle } from "lucide-react";
import { getService, ServiceType, quote } from "@/lib/services";

export default function ServiceDetail() {
  const { type } = useParams<{ type: ServiceType }>();
  const nav = useNavigate();

  // Servicios con wizard visual dedicado: redirigir directo al flujo de las imágenes
  if (type === "grua") return <Navigate to="/request/grua" replace />;
  if (type === "ambulancia") return <Navigate to="/request/ambulancia" replace />;
  if (type === "librador") return <Navigate to="/request/abogado" replace />;
  if (type === "funeraria") return <Navigate to="/request/funeraria" replace />;


  const service = type ? getService(type as ServiceType) : null;

  if (!service) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader back />
        <main className="container max-w-2xl py-10 text-center">
          <p className="text-muted-foreground">Servicio no encontrado.</p>
          <Button className="mt-4 rounded-full" onClick={() => nav("/")}>Volver</Button>
        </main>
      </div>
    );
  }

  const Icon = service.icon;
  const estimatedKm = 5;
  const price = quote(service.type, estimatedKm);

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back />
      <main className="container max-w-2xl py-6 space-y-5">
        <button onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-smooth">
          <ArrowLeft className="h-4 w-4" /> Atrás
        </button>

        {/* Hero */}
        <div className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-elevated ${service.color}`}>
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-white/20 backdrop-blur grid place-items-center">
              <Icon className="h-7 w-7" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] opacity-90 font-semibold">Servicio</p>
              <h1 className="text-2xl font-bold leading-tight">{service.label}</h1>
            </div>
          </div>
          <p className="relative text-sm opacity-95 mt-4 leading-relaxed">{service.description}</p>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card rounded-2xl p-4 border border-border/40 shadow-card">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <p className="text-[11px] uppercase tracking-wider font-semibold">Tiempo estimado</p>
            </div>
            <p className="text-2xl font-bold mt-1.5">{service.etaMin}–{service.etaMax}<span className="text-sm font-normal text-muted-foreground"> min</span></p>
          </div>
          <div className="bg-card rounded-2xl p-4 border border-border/40 shadow-card">
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              <p className="text-[11px] uppercase tracking-wider font-semibold">Precio estimado</p>
            </div>
            <p className="text-2xl font-bold mt-1.5">${price}<span className="text-sm font-normal text-muted-foreground"> MXN</span></p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Base ${service.baseFee} {service.perKm > 0 && `+ $${service.perKm}/km`}</p>
          </div>
        </div>

        {/* Steps */}
        <section>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-1 mb-2">¿Cómo funciona?</p>
          <div className="bg-card rounded-2xl border border-border/40 shadow-card divide-y divide-border/40">
            {service.steps.map((s, i) => (
              <div key={i} className="flex items-start gap-3 p-4">
                <div className="h-7 w-7 rounded-full bg-primary-soft text-primary grid place-items-center shrink-0 text-xs font-bold">
                  {i + 1}
                </div>
                <p className="text-sm pt-0.5">{s}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <div className="flex items-start gap-3 bg-warning-soft text-warning rounded-2xl p-4">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed">
            El precio final puede variar según la distancia real, condiciones del servicio y refacciones requeridas.
          </p>
        </div>

        {/* CTA */}
        <Button
          size="lg"
          className="w-full rounded-full h-14 text-base font-semibold shadow-elevated"
          onClick={() => nav(
            service.type === "librador" ? "/request/abogado" :
            service.type === "grua" ? "/request/grua" :
            service.type === "ambulancia" ? "/request/ambulancia" :
            service.type === "funeraria" ? "/request/funeraria" :

            `/request/new?type=${service.type}`
          )}
        >
          <CheckCircle2 className="h-5 w-5" />
          Continuar y solicitar
        </Button>
      </main>
    </div>
  );
}
