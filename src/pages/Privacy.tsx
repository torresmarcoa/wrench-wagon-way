import { Shield } from "lucide-react";
import { InfoPage, Section } from "@/components/InfoPage";
import { PageMeta } from "@/components/PageMeta";

export default function Privacy() {
  return (
    <>
    <PageMeta
      title="Política de Privacidad — LIBRA"
      description="Cómo LIBRA recopila, usa y protege tus datos personales, ubicación y pagos al solicitar asistencia vial."
      canonicalPath="/privacidad"
    />
    <InfoPage title="Política de Privacidad" icon={Shield} updated="9 de marzo, 2026">
      <Section n={1} title="Información que Recopilamos">
        Recopilamos información personal que usted nos proporciona directamente como nombre, correo
        electrónico, número de teléfono, ubicación GPS, información del vehículo y datos de pago.
        También recopilamos datos de uso de la aplicación y preferencias.
      </Section>
      <Section n={2} title="Cómo Usamos su Información">
        Utilizamos su información para proporcionar y mejorar nuestros servicios, conectando con
        proveedores de asistencia, procesar pagos, enviar notificaciones importantes, personalizar su
        experiencia y cumplir con requisitos legales.
      </Section>
      <Section n={3} title="Compartir Información">
        Compartimos su información con proveedores de servicios verificados para completar su solicitud
        de asistencia.
        <ul className="list-disc pl-5 space-y-1 mt-2">
          <li>También compartimos datos con procesadores de pago, servicios de análisis y autoridades.</li>
          <li>Personalizar su experiencia y cumplir con requisitos legales.</li>
        </ul>
      </Section>
      <Section n={4} title="Seguridad de Datos">
        Implementamos medidas de seguridad técnicas y organizativas para proteger su información
        personal: cifrado SSL/TLS, almacenamiento seguro en servidores certificados y acceso restringido
        a personal autorizado.
      </Section>
      <Section n={5} title="Sus Derechos">
        Usted tiene derecho a acceder a sus datos personales, corregir información inexacta, solicitar
        la eliminación de sus datos, oponerse al procesamiento, portar sus datos y revocar
        consentimientos. Para ejercer estos derechos contáctenos.
      </Section>
      <Section n={6} title="Comunicaciones">
        Podemos enviarle mensajes en correos electrónicos y notificaciones sobre nuevos productos,
        ofertas y actualizaciones de la aplicación. Puede optar por no recibir comunicaciones
        promocionales en cualquier momento desde la configuración.
      </Section>
      <Section n={7} title="Cookies y Tecnologías Similares">
        Utilizamos cookies y tecnologías similares para mejorar la funcionalidad de la aplicación,
        analizar el uso y personalizar contenido. Puede gestionar las preferencias de cookies en la
        configuración de su dispositivo.
      </Section>
      <Section n={8} title="Retención de Datos">
        Conservamos su información personal durante el tiempo necesario para cumplir con los fines
        descritos en esta política, a menos que la ley requiera o permita un período de retención más
        prolongado.
      </Section>
      <Section n={9} title="Menores de Edad">
        Libra Asistencia Vial no está dirigido a menores de 18 años. No recopilamos intencionalmente
        información personal de menores. Si descubrimos que hemos recopilado datos de un menor,
        tomaremos medidas para eliminarlos.
      </Section>
      <Section n={10} title="Cambios a esta Política">
        Podemos actualizar esta Política de Privacidad periódicamente. Le notificaremos sobre cambios
        significativos mediante un aviso en la aplicación o por correo electrónico.
      </Section>
      <Section n={11} title="Transferencias Internacionales">
        Sus datos pueden ser transferidos y procesados en países fuera de México. En tales casos,
        garantizamos que se implementen medidas adecuadas para proteger su información según las leyes
        aplicables.
      </Section>
      <Section n={12} title="Contacto">
        Si tiene preguntas sobre esta Política de Privacidad o desea ejercer sus derechos, contáctenos
        en: <a className="text-primary font-medium" href="mailto:libra-asistencia-vial.com">libra-asistencia-vial.com</a>
      </Section>
    </InfoPage>
    </>
  );
}
