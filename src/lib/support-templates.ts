// Plantillas de respuesta rápida para agentes de soporte.
export type SupportTemplate = { id: string; label: string; body: string };

export const SUPPORT_TEMPLATES: SupportTemplate[] = [
  {
    id: "saludo",
    label: "👋 Saludo",
    body: "Hola, soy {agente} de Libra. ¿En qué puedo ayudarte?",
  },
  {
    id: "ubicacion",
    label: "📍 Pedir ubicación",
    body: "Para asignarte el servicio más cercano, ¿podrías compartirme tu ubicación exacta o referencias del lugar?",
  },
  {
    id: "espera",
    label: "⏱️ Tiempo de espera",
    body: "Estamos buscando al proveedor más cercano. El tiempo estimado es de 8 a 15 minutos.",
  },
  {
    id: "foto",
    label: "📷 Pedir foto",
    body: "¿Podrías enviarnos una foto del vehículo o del problema para entender mejor la situación?",
  },
  {
    id: "asignado",
    label: "✅ Servicio asignado",
    body: "Listo, ya asignamos a un proveedor. Recibirás los datos del operador y el seguimiento en la app.",
  },
  {
    id: "pago",
    label: "💳 Pago",
    body: "El cargo aparecerá en tu método de pago una vez finalizado el servicio. ¿Tienes alguna duda con el monto?",
  },
  {
    id: "cierre",
    label: "🙏 Cierre",
    body: "Cualquier otra cosa estamos a tus órdenes. ¡Gracias por usar Libra!",
  },
  {
    id: "emergencia",
    label: "🚨 Emergencia 911",
    body: "Si hay riesgo para tu vida o terceros, por favor llama al 911. Nosotros coordinamos el servicio de auxilio en paralelo.",
  },
];
