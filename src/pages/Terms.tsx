import { FileText, Mail, Phone } from "lucide-react";
import { InfoPage, Section } from "@/components/InfoPage";
import { Button } from "@/components/ui/button";
import { PageMeta } from "@/components/PageMeta";

const TERMS_LD = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Libra Asistencia Vial",
  url: "https://wrench-wagon-way.lovable.app/",
  telephone: "+52-55-4227-0891",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Av. Samuel Gompers 7",
    addressLocality: "Ciudad de México",
    addressCountry: "MX",
  },
};

export default function Terms() {
  return (
    <>
    <PageMeta
      title="Términos y Condiciones — LIBRA"
      description="Términos de uso de LIBRA: registro, tarifas, cancelaciones y responsabilidades del servicio de asistencia vial."
      canonicalPath="/terminos"
    />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(TERMS_LD) }} />
    <InfoPage title="Términos y Condiciones" icon={FileText} updated="05 de abril de 2025">
      <div className="bg-primary-soft border border-primary/10 rounded-2xl p-4 text-sm">
        <p className="font-semibold text-primary mb-1">Importante</p>
        <p className="text-muted-foreground">
          Lea atentamente los Términos y Condiciones antes de utilizar nuestros servicios. Su uso
          implica la aceptación de los mismos.
        </p>
      </div>
      <Section n={1} title="Aceptación de Términos">
        Al acceder y utilizar Libra Asistencia Vial acepta estar sujeto a estos Términos y Condiciones
        de Uso. Si no está de acuerdo con alguna parte de estos Términos, no debe utilizar nuestra
        aplicación.
      </Section>
      <Section n={2} title="Descripción del Servicio">
        Libra Asistencia Vial es una plataforma que conecta a usuarios con proveedores de servicios de
        asistencia vial en situaciones de emergencia. Actuamos como intermediarios y no somos
        responsables directos de los servicios prestados por terceros.
      </Section>
      <Section n={3} title="Registro de Usuario">
        Para utilizar ciertos servicios debe crear una cuenta proporcionando información precisa y
        actualizada. Usted es responsable de mantener la confidencialidad de sus credenciales de acceso.
      </Section>
      <Section n={4} title="Uso Apropiado">
        Se compromete a utilizar Libra Asistencia Vial únicamente para fines legales y de acuerdo con
        estos términos. Está prohibido usar la plataforma para actividades fraudulentas, interferir con
        el funcionamiento del servicio o violar derechos de propiedad intelectual.
      </Section>
      <Section n={5} title="Tarifas y Pagos">
        Las tarifas por servicios se determinarán según el tipo de asistencia requerida. Todos los
        pagos deben realizarse a través de los métodos de pago aceptados.
      </Section>
      <Section n={6} title="Cancelación y Reembolso">
        Puede cancelar un servicio solicitado antes de que el proveedor llegue a su ubicación. Las
        políticas de reembolso varían según el momento de la cancelación y se aplicarán cargos según
        nuestras políticas vigentes.
      </Section>
      <Section n={7} title="Responsabilidad">
        Libra Asistencia Vial no se hace responsable por daños indirectos, incidentales o consecuentes
        derivados del uso de la plataforma o servicios prestados por terceros. La responsabilidad
        máxima se limita al monto pagado por el servicio específico.
      </Section>
      <Section n={8} title="Privacidad de Datos">
        El tratamiento de sus datos personales se rige por nuestra política de Privacidad. Al utilizar
        Libra Asistencia Vial consiente la recopilación y uso de su información según lo descrito en
        dicha política.
      </Section>
      <Section n={9} title="Modificaciones">
        Nos reservamos el derecho de modificar estos términos en cualquier momento. Las modificaciones
        entrarán en vigor inmediatamente después de su publicación en la aplicación. El uso continuado
        constituye aceptación de los términos modificados.
      </Section>
      <Section n={10} title="Terminación">
        Podemos suspender o terminar su acceso a Libra Asistencia Vial en cualquier momento sin previo
        aviso por conducta que consideremos viola estos términos o es perjudicial para otros usuarios,
        nosotros o terceros.
      </Section>
      <Section n={11} title="Ley Aplicable">
        Estos términos se regirán e interpretarán de acuerdo con las leyes de México. Cualquier disputa
        se someterá a la jurisdicción exclusiva de los tribunales de la Ciudad de México.
      </Section>
      <Section n={12} title="Contacto">
        Para preguntas sobre estos Términos, póngase en contacto con nuestro equipo ubicado en
        Av. Samuel Gompers 7, Santa Cruz Meyehualco, Iztapalapa, 09290 Ciudad de México, CDMX.
        <div className="mt-3 space-y-2">
          <a href="mailto:libra-asistencia-vial.com" className="flex items-center gap-2 text-foreground"><Mail className="h-4 w-4 text-primary" />libra-asistencia-vial.com</a>
          <a href="tel:5542270891" className="flex items-center gap-2 text-foreground"><Phone className="h-4 w-4 text-primary" />55 4227 0891</a>
          <a href="tel:5515467803" className="flex items-center gap-2 text-foreground"><Phone className="h-4 w-4 text-primary" />55 1546 7803</a>
        </div>
        <Button className="w-full mt-4 rounded-full">¿Necesita más ayuda?</Button>
      </Section>
    </InfoPage>
    </>
  );
}
