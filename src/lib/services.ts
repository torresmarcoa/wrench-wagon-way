import { Wrench, Truck, Ambulance, ShieldCheck, Hammer } from "lucide-react";

export type ServiceType = "librador" | "grua" | "ambulancia" | "mecanico" | "taller";

export const SERVICES: { type: ServiceType; label: string; icon: any; description: string; baseFee: number; perKm: number }[] = [
  { type: "librador", label: "Librador / Asesor", icon: ShieldCheck, description: "Asesor que protege tu economía en el siniestro", baseFee: 350, perKm: 0 },
  { type: "grua", label: "Grúa", icon: Truck, description: "Traslado de tu vehículo", baseFee: 450, perKm: 25 },
  { type: "ambulancia", label: "Ambulancia", icon: Ambulance, description: "Atención médica de emergencia", baseFee: 800, perKm: 30 },
  { type: "mecanico", label: "Mecánico", icon: Wrench, description: "Reparación menor en sitio", baseFee: 400, perKm: 15 },
  { type: "taller", label: "Taller", icon: Hammer, description: "Diagnóstico y servicio en taller", baseFee: 350, perKm: 12 },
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

export function quote(serviceType: ServiceType, distanceKm: number) {
  const s = SERVICES.find((x) => x.type === serviceType)!;
  return Math.round(s.baseFee + s.perKm * distanceKm);
}
