// Tipos y helpers del flujo guiado del Abogado (abogado en sitio).

export type IncidentType =
  | "choque_leve"
  | "choque_fuerte"
  | "lesionados"
  | "autoridad"
  | "discusion";

export const INCIDENT_OPTIONS: { type: IncidentType; label: string; sub: string; icon: string }[] = [
  { type: "choque_leve",  label: "Choque leve",          sub: "Daños menores, sin lesionados",     icon: "🚗" },
  { type: "choque_fuerte", label: "Choque fuerte",        sub: "Daños considerables",                icon: "🚙" },
  { type: "lesionados",    label: "Con lesionados",       sub: "Hay personas lesionadas",            icon: "🚑" },
  { type: "autoridad",     label: "Problema con autoridad", sub: "Con tránsito o policía",           icon: "👮" },
  { type: "discusion",     label: "Discusión con otro conductor", sub: "Conflicto verbal o desacuerdo", icon: "🗣️" },
];

export const INCIDENT_LABEL: Record<IncidentType, string> = Object.fromEntries(
  INCIDENT_OPTIONS.map((o) => [o.type, o.label]),
) as Record<IncidentType, string>;

export type ClientKind = "fisica" | "moral";

export type AbogadoDraft = {
  step: number;
  // 1 - location
  coords: { lat: number; lng: number } | null;
  address: string;
  references: string;
  // 2 - incident
  incident: IncidentType | null;
  // 3 - client
  clientKind: ClientKind;
  fullName: string;
  phone: string;
  // 4 - evidence (URLs firmadas en support-attachments + fila en tabla evidence)
  evidence: {
    id?: string;
    path: string;
    url: string;
    type: string;
    kind: "photo" | "video" | "audio";
    durationSeconds?: number;
  }[];
  // 6 - terms
  acceptedTerms: boolean;
};

/** @deprecated Use AbogadoDraft */
export type LibradorDraft = AbogadoDraft;

export const EMPTY_DRAFT: AbogadoDraft = {
  step: 1,
  coords: null,
  address: "",
  references: "",
  incident: null,
  clientKind: "fisica",
  fullName: "",
  phone: "",
  evidence: [],
  acceptedTerms: false,
};

/** Serializa los datos del wizard al campo `notes` del request para no migrar el esquema. */
export function buildNotes(d: LibradorDraft): string {
  const parts = [
    d.incident ? `Incidente: ${INCIDENT_LABEL[d.incident]}` : null,
    `Cliente: ${d.clientKind === "fisica" ? "Persona Física" : "Persona Moral"} — ${d.fullName}`,
    d.phone ? `Tel: ${d.phone}` : null,
    d.references ? `Referencias: ${d.references}` : null,
    d.evidence.length ? `Evidencia (${d.evidence.length}): ${d.evidence.map((e) => e.url).join(" | ")}` : null,
  ].filter(Boolean);
  return parts.join("\n");
}

/** Genera un folio legible tipo #ABG-2026-0526 a partir del UUID del request. */
export function folioFromId(id: string): string {
  const hex = id.replace(/[^0-9a-f]/gi, "").slice(-4).toUpperCase();
  const num = parseInt(hex, 16) % 10000;
  return `ABG-${new Date().getFullYear()}-${String(num).padStart(4, "0")}`;
}
