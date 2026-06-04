import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Search, LifeBuoy, MessageCircle, Mail, Phone, HelpCircle,
  Wrench, CreditCard, ShieldCheck, Info, ChevronRight,
} from "lucide-react";

type FAQ = { q: string; a: string };
type Group = { key: string; title: string; icon: typeof Wrench; faqs: FAQ[] };

const GROUPS: Group[] = [
  {
    key: "servicio",
    title: "Solicitar Servicio",
    icon: Wrench,
    faqs: [
      { q: "¿Cómo solicito asistencia vial?", a: "Desde la pantalla principal presiona el botón de asistencia y selecciona el tipo de servicio que necesitas." },
      { q: "¿Cuánto tiempo tarda en llegar?", a: "El tiempo promedio de llegada es de 15 a 30 minutos, dependiendo de tu ubicación y la disponibilidad de proveedores." },
      { q: "¿Puedo cancelar una solicitud?", a: "Sí, puedes cancelar sin costo hasta 2 minutos después de confirmar. Después puede aplicar un cargo por cancelación." },
    ],
  },
  {
    key: "pagos",
    title: "Pagos y Facturación",
    icon: CreditCard,
    faqs: [
      { q: "¿Qué métodos de pago aceptan?", a: "Aceptamos tarjetas de crédito y débito, transferencias y efectivo. También puedes vincular tu tarjeta corporativa." },
      { q: "¿Cómo obtengo mi factura?", a: "Las facturas se envían automáticamente por email. También puedes descargarlas desde tu historial de servicios." },
      { q: "¿Hay costos ocultos?", a: "No. El precio estimado incluye todos los costos. Sólo puede variar si el servicio requiere trabajo adicional aprobado por ti." },
    ],
  },
  {
    key: "seguridad",
    title: "Seguridad",
    icon: ShieldCheck,
    faqs: [
      { q: "¿Qué hago en caso de emergencia?", a: "Usa el botón SOS dentro de la app para contactar a emergencias o llama al 911. También enviamos tu ubicación a tus contactos de emergencia." },
      { q: "¿Puedo compartir mi ubicación?", a: "Sí, puedes compartir tu ubicación en tiempo real con familiares o amigos desde el seguimiento del servicio." },
      { q: "¿Los proveedores están verificados?", a: "Sí, todos nuestros proveedores pasan por verificación de antecedentes, capacitación y certificación." },
    ],
  },
  {
    key: "mas",
    title: "Más Información",
    icon: Info,
    faqs: [
      { q: "¿Dónde reviso la cobertura?", a: "En la sección Cobertura de Servicios de tu perfil puedes ver las zonas y servicios disponibles en tu ciudad." },
      { q: "¿Cómo cambio mi plan?", a: "Desde Mi Perfil presiona Cambiar plan para ver las opciones disponibles y actualizar tu membresía." },
    ],
  },
];

export default function HelpCenter() {
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return GROUPS;
    return GROUPS
      .map((g) => ({ ...g, faqs: g.faqs.filter((f) => (f.q + " " + f.a).toLowerCase().includes(term)) }))
      .filter((g) => g.faqs.length > 0);
  }, [q]);

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back="/perfil" title="Centro de Ayuda" />
      <main className="container max-w-2xl py-6 space-y-5">
        {/* Hero */}
        <header className="rounded-2xl p-5 bg-gradient-primary text-primary-foreground shadow-glow">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur grid place-items-center shrink-0">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold leading-tight">Centro de Ayuda</h1>
              <p className="text-sm opacity-90 mt-0.5">Estamos aquí para ayudarte</p>
            </div>
          </div>
          <div className="mt-4 relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-80" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar ayuda..."
              className="w-full h-11 rounded-xl pl-9 pr-3 bg-white/15 placeholder:text-white/70 text-sm outline-none focus:bg-white/20"
            />
          </div>
        </header>

        {/* Contact options */}
        <section className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden divide-y divide-border/40">
          <ContactRow
            to="/request/new"
            icon={Wrench}
            tone="bg-accent-electric/10 text-accent-electric"
            label="Solicitar Servicio"
            hint="Pide asistencia ahora"
          />
          <ContactRow
            to="/ayuda/chat"
            icon={MessageCircle}
            tone="bg-success/10 text-success"
            label="Chat en Vivo"
            hint="Respuesta en minutos"
          />
          <ContactRow
            as="a"
            href="mailto:soporte@libra-asistencia-vial.com"
            icon={Mail}
            tone="bg-primary-soft text-primary"
            label="Email"
            hint="Respuesta en 24 hrs"
          />
          <ContactRow
            as="a"
            href="tel:+525542270891"
            icon={Phone}
            tone="bg-warning/10 text-warning"
            label="Llamar a Soporte"
            hint="Lun-Dom 24/7"
          />
        </section>

        {/* FAQs */}
        {groups.length === 0 ? (
          <div className="bg-card rounded-2xl p-6 border border-border/40 text-center text-sm text-muted-foreground">
            No encontramos resultados para "{q}". Prueba con otra palabra o contáctanos.
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden">
              <header className="flex items-center gap-3 px-4 py-3 border-b border-border/40">
                <div className="h-9 w-9 rounded-xl bg-primary-soft grid place-items-center">
                  <g.icon className="h-4 w-4 text-primary" />
                </div>
                <h2 className="font-bold text-sm">{g.title}</h2>
              </header>
              <Accordion type="single" collapsible className="px-2">
                {g.faqs.map((f, i) => (
                  <AccordionItem key={i} value={`${g.key}-${i}`} className="border-border/40">
                    <AccordionTrigger className="px-2 text-left text-sm font-medium hover:no-underline">
                      {f.q}
                    </AccordionTrigger>
                    <AccordionContent className="px-2 text-[13px] text-muted-foreground leading-relaxed">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ))
        )}

        {/* Footer links */}
        <section className="bg-card rounded-2xl border border-border/40 shadow-card overflow-hidden divide-y divide-border/40">
          <FooterLink to="/terminos" label="Términos y Condiciones" />
          <FooterLink to="/privacidad" label="Política de Privacidad" />
          <FooterLink to="/cobertura" label="Cobertura de Servicios" />
          <FooterLink to="/membresias" label="Costo por Servicios" />
        </section>

        <p className="text-[11px] text-muted-foreground text-center px-4">
          ¿Necesitas más ayuda? Escríbenos a soporte@libra-asistencia-vial.com
        </p>
      </main>
      <BottomNav />
    </div>
  );
}

function ContactRow(props: {
  icon: typeof Wrench;
  label: string;
  hint: string;
  tone: string;
  to?: string;
  as?: "a";
  href?: string;
}) {
  const { icon: Icon, label, hint, tone } = props;
  const inner = (
    <>
      <div className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">{label}</p>
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
    </>
  );
  const cls = "flex items-center gap-3 px-4 py-3.5 hover:bg-accent/50 transition-smooth";
  if (props.as === "a") return <a href={props.href} className={cls}>{inner}</a>;
  return <Link to={props.to!} className={cls}>{inner}</Link>;
}

function FooterLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-accent/50 transition-smooth">
      <HelpCircle className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1 font-medium text-sm">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
