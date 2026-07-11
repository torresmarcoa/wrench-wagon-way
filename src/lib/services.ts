import { Wrench, Truck, Ambulance, ShieldCheck, Hammer, Fuel, Battery, Key, Church } from "lucide-react";

export type ServiceType =
  | "librador"
  | "grua"
  | "ambulancia"
  | "mecanico"
  | "taller"
  | "combustible"
  | "funeraria"
  | "bateria"
  | "cerrajeria";


export type ServiceDef = {
  type: ServiceType;
  label: string;
  icon: any;
  description: string;
  baseFee: number;
  perKm: number;
  color: string;
  etaMin: number;
  etaMax: number;
  steps: string[];
};

export const SERVICES: ServiceDef[] = [
  {
    type: "librador",
    label: "Abogado",
    icon: ShieldCheck,
    description: "Asesor que protege tu economía y derechos al momento del siniestro.",
    baseFee: 350,
    perKm: 0,
    color: "bg-svc-safety",
    etaMin: 8,
    etaMax: 15,
    steps: [
      "Recibimos tu alerta y compartimos tu ubicación",
      "Asignamos un Abogado certificado más cercano",
      "Llega al sitio y te acompaña en el proceso legal y operativo",
      "Coordina los siguientes servicios necesarios (grúa, ambulancia, etc.)",
    ],
  },
  {
    type: "grua",
    label: "Grúa",
    icon: Truck,
    description: "Traslado seguro de tu vehículo al destino que indiques.",
    baseFee: 450,
    perKm: 25,
    color: "bg-svc-towing",
    etaMin: 15,
    etaMax: 35,
    steps: [
      "Confirmamos origen y destino del traslado",
      "Despachamos la grúa más cercana a tu ubicación",
      "El operador asegura tu vehículo y lo carga",
      "Traslado y entrega en el destino",
    ],
  },
  {
    type: "ambulancia",
    label: "Ambulancia",
    icon: Ambulance,
    description: "Atención médica prehospitalaria con paramédicos certificados.",
    baseFee: 800,
    perKm: 30,
    color: "bg-svc-medical",
    etaMin: 8,
    etaMax: 20,
    steps: [
      "Triage telefónico para evaluar la urgencia",
      "Despacho de la ambulancia más cercana",
      "Atención y estabilización en sitio",
      "Traslado al hospital si es necesario",
    ],
  },
  {
    type: "mecanico",
    label: "Mecánico",
    icon: Wrench,
    description: "Reparación menor en sitio para que vuelvas a la carretera.",
    baseFee: 400,
    perKm: 15,
    color: "bg-svc-mechanic",
    etaMin: 20,
    etaMax: 40,
    steps: [
      "Describes la falla del vehículo",
      "Asignamos al mecánico mejor calificado",
      "Diagnóstico y reparación en el lugar",
      "Pruebas y entrega del vehículo",
    ],
  },
  {
    type: "taller",
    label: "Taller",
    icon: Hammer,
    description: "Diagnóstico avanzado y servicio en taller certificado.",
    baseFee: 350,
    perKm: 12,
    color: "bg-svc-shop",
    etaMin: 30,
    etaMax: 60,
    steps: [
      "Coordinamos cita en el taller más cercano",
      "Traslado del vehículo si lo necesitas",
      "Diagnóstico completo y cotización",
      "Reparación y entrega",
    ],
  },
  {
    type: "combustible",
    label: "Combustible",
    icon: Fuel,
    description: "Entrega de combustible de emergencia en el lugar.",
    baseFee: 350,
    perKm: 10,
    color: "bg-svc-fuel",
    etaMin: 15,
    etaMax: 30,
    steps: [
      "Indicas el tipo de combustible (Magna / Premium / Diésel)",
      "Despachamos al proveedor más cercano",
      "Entrega de hasta 5 litros en sitio",
      "Continúas tu camino",
    ],
  },
  {
    type: "funeraria",
    label: "Funeraria",
    icon: Church,
    description: "Asistencia funeraria 24/7: traslado, paquetes y trámites con acompañamiento.",
    baseFee: 1500,
    perKm: 22,
    color: "bg-svc-funeral",
    etaMin: 15,
    etaMax: 40,
    steps: [
      "Un asesor te contacta y evalúa la asistencia requerida",
      "Coordinamos el traslado y/o el paquete funerario elegido",
      "Te acompañamos en trámites (acta, permisos, traslados)",
      "Servicio completo con seguimiento hasta el cierre",
    ],
  },
  {
    type: "bateria",

    label: "Batería",
    icon: Battery,
    description: "Arranque con cables o cambio de batería en el lugar.",
    baseFee: 380,
    perKm: 12,
    color: "bg-svc-mechanic",
    etaMin: 15,
    etaMax: 30,
    steps: [
      "Diagnosticamos la batería por teléfono",
      "Asignamos técnico con equipo de paso de corriente",
      "Intento de arranque o reemplazo",
      "Verificamos sistema eléctrico antes de irnos",
    ],
  },
  {
    type: "cerrajeria",
    label: "Cerrajería",
    icon: Key,
    description: "Apertura de vehículo por llaves perdidas o bloqueadas.",
    baseFee: 450,
    perKm: 12,
    color: "bg-svc-locksmith",
    etaMin: 20,
    etaMax: 40,
    steps: [
      "Verificamos propiedad del vehículo",
      "Asignamos cerrajero certificado",
      "Apertura no destructiva del vehículo",
      "Recomendaciones para evitar futuros bloqueos",
    ],
  },
];

export const REQUEST_STATUS_LABEL: Record<string, string> = {
  pending: "Buscando proveedor",
  matched: "Proveedor asignado",
  accepted: "Aceptado",
  enroute: "En camino",
  arrived: "Llegó",
  in_progress: "En servicio",
  completed: "Completado",
  cancelled: "Cancelado",
};

export function getService(type: ServiceType) {
  return SERVICES.find((x) => x.type === type)!;
}

export function quote(serviceType: ServiceType, distanceKm: number) {
  const s = getService(serviceType);
  return Math.round(s.baseFee + s.perKm * distanceKm);
}

/** Maps a UI service type to a pricing_config.service_key. Returns null if not chargeable via Stripe. */
export function serviceKeyFor(type: ServiceType): string | null {
  switch (type) {
    case "librador":   return "librador_crucero";
    case "grua":       return "grua_basica";
    case "ambulancia": return "ambulancia_basica";
    case "funeraria":  return "funeraria_basica";

    default:           return null;
  }
}

/** Maps a service_requests.status transition to the matching payment_stages.trigger_event. */
export function triggerEventForStatus(status: string): string | null {
  switch (status) {
    case "arrived":     return "provider_arrived";
    case "in_progress": return "service_in_progress";
    case "completed":   return "service_completed";
    default:            return null;
  }
}
