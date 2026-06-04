import { DollarSign, Truck, Ambulance, ClipboardCheck, Scale } from "lucide-react";
import { InfoPage } from "@/components/InfoPage";

const services = [
  {
    icon: Truck,
    title: "1. Grúa",
    desc: "El servicio de grúa se cotiza de acuerdo con la distancia a recorrer y el horario en que se solicita. Esto permite brindar una atención más precisa según la ubicación y la urgencia del servicio. Estamos disponibles para apoyarte cuando lo necesites.",
  },
  {
    icon: Ambulance,
    title: "2. Ambulancia",
    desc: "El servicio de ambulancia se cotiza de acuerdo con la distancia, el tipo de traslado y el horario en que se solicita. Esto permite ofrecer una atención adecuada según la urgencia y las condiciones del servicio, garantizando apoyo oportuno cuando más se necesita.",
  },
  {
    icon: ClipboardCheck,
    title: "3. Librador",
    desc: "El servicio de librador (ajustador) se brinda de acuerdo con el tipo de incidente, la ubicación y el horario en que se solicita. Esto permite ofrecer una atención oportuna y adecuada para apoyar en la resolución del accidente de manera ágil y eficiente.",
  },
  {
    icon: Scale,
    title: "4. Abogado",
    desc: "El servicio de asesoría legal se brinda de acuerdo con el tipo de situación, la complejidad del caso y el horario en que se solicita. Esto permite ofrecer orientación adecuada y oportuna para cada caso, brindando respaldo y acompañamiento en todo momento.",
  },
];

export default function ServiceCosts() {
  return (
    <InfoPage title="Costo por servicio" subtitle="Cómo se calculan nuestras tarifas" icon={DollarSign}>
      <div className="bg-primary-soft border border-primary/10 rounded-2xl p-4 text-sm">
        <p className="text-muted-foreground">
          Cada servicio se cotiza según sus características particulares. El precio mostrado al
          solicitar es un estimado y puede variar según las condiciones reales del servicio.
        </p>
      </div>

      <section className="space-y-3">
        {services.map((s) => (
          <article
            key={s.title}
            className="bg-card rounded-2xl border border-border/40 shadow-card p-4"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary grid place-items-center shrink-0">
                <s.icon className="h-5 w-5" />
              </div>
              <h2 className="font-bold text-base">{s.title}</h2>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
          </article>
        ))}
      </section>

      <section className="bg-card rounded-2xl border border-border/40 shadow-card p-5 text-sm text-muted-foreground">
        <p>
          ¿Necesitas una cotización exacta? Inicia una solicitud desde el inicio y verás el costo
          estimado antes de confirmar.
        </p>
      </section>
    </InfoPage>
  );
}
