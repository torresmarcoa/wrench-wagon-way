import { Wrench, Truck, Ambulance, ShieldCheck, Hammer } from "lucide-react";

export type ServiceType = "librador" | "grua" | "ambulancia" | "mecanico" | "taller";

export const SERVICES: { type: ServiceType; label: string; icon: any; description: string; baseFee: number; perKm: number; color: string }[] = [
  { type: "librador", label: "Librador", icon: ShieldCheck, description: "Asesor que protege tu economía en el siniestro", baseFee: 350, perKm: 0, color: "bg-[hsl(210_85%_45%)]" },
  { type: "grua", label: "Grúa", icon: Truck, description: "Traslado de tu vehículo", baseFee: 450, perKm: 25, color: "bg-[hsl(25_90%_55%)]" },
  { type: "ambulancia", label: "Ambulancia", icon: Ambulance, description: "Atención médica de emergencia", baseFee: 800, perKm: 30, color: "bg-[hsl(340_82%_52%)]" },
  { type: "mecanico", label: "Mecánico", icon: Wrench, description: "Reparación menor en sitio", baseFee: 400, perKm: 15, color: "bg-[hsl(150_60%_40%)]" },
  { type: "taller", label: "Taller", icon: Hammer, description: "Diagnóstico y servicio en taller", baseFee: 350, perKm: 12, color: "bg-[hsl(260_55%_55%)]" },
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
