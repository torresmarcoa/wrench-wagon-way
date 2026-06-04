import {
  MessageSquare, Gavel, Users, Banknote, Building2, ShieldAlert,
  Scale, Briefcase, Heart, HeartCrack, FileWarning, HandCoins, Landmark,
} from "lucide-react";

export type LegalService = {
  id: string;
  name: string;
  description: string;
  basePrice: number; // 0 = porcentaje
  priceLabel: string;
  icon: any;
};

export const LEGAL_SERVICES: LegalService[] = [
  { id: "consulta",         name: "Consulta básica",        description: "Asesoría legal general.",            basePrice: 1300, priceLabel: "Desde $1,300", icon: MessageSquare },
  { id: "juicios",          name: "Juicios y procedimientos", description: "Representación en juicios.",       basePrice: 5000, priceLabel: "Desde $5,000", icon: Gavel },
  { id: "familiar",         name: "Derecho familiar",       description: "Divorcios, pensión, custodia, etc.", basePrice: 4000, priceLabel: "Desde $4,000", icon: Users },
  { id: "cobranza-legal",   name: "Cobranza legal",         description: "Recuperación de adeudos.",           basePrice: 2000, priceLabel: "Desde $2,000", icon: Banknote },
  { id: "administrativo",   name: "Asunto administrativo",  description: "Trámites ante autoridades.",         basePrice: 5000, priceLabel: "Desde $5,000", icon: Building2 },
  { id: "civil",            name: "Juicio civil",           description: "Controversias civiles.",             basePrice: 18000, priceLabel: "Desde $18,000", icon: Scale },
  { id: "mercantil",        name: "Juicio mercantil",       description: "Asuntos mercantiles y contratos.",   basePrice: 25000, priceLabel: "Desde $25,000", icon: Briefcase },
  { id: "laboral",          name: "Asunto laboral",         description: "Conflictos laborales.",              basePrice: 10000, priceLabel: "Desde $10,000", icon: HandCoins },
  { id: "div-voluntario",   name: "Divorcio voluntario",    description: "Disolución de común acuerdo.",       basePrice: 8000, priceLabel: "Desde $8,000", icon: Heart },
  { id: "div-contencioso",  name: "Divorcio contencioso",   description: "Divorcio con controversia.",         basePrice: 25000, priceLabel: "Desde $25,000", icon: HeartCrack },
  { id: "penal",            name: "Asunto penal",           description: "Defensa penal especializada.",       basePrice: 30000, priceLabel: "Desde $30,000", icon: ShieldAlert },
  { id: "cobranza-extra",   name: "Cobranza extrajudicial", description: "Recuperación sin juicio.",           basePrice: 0, priceLabel: "15% de recuperación", icon: FileWarning },
  { id: "cobranza-jud",     name: "Cobranza judicial",      description: "Recuperación por vía judicial.",     basePrice: 0, priceLabel: "25% de recuperación", icon: Landmark },
];

export const getLegalService = (id: string) =>
  LEGAL_SERVICES.find((s) => s.id === id) ?? null;

export type Complejidad = "baja" | "media" | "alta";
export type Urgencia = "normal" | "urgente" | "inmediata";
export type Tiempo = "1-3" | "3-8" | "8+";

export type QuoteInput = {
  serviceId: string;
  complejidad: Complejidad;
  urgencia: Urgencia;
  tiempo: Tiempo;
  zona: string;
  audiencia: boolean;
  descripcion: string;
};

export type QuoteBreakdown = {
  base: number;
  complejidad: number;
  tiempo: number;
  urgencia: number;
  zona: number;
  audiencia: number;
  admin: number;
  total: number;
};

export function calcQuote(service: LegalService, q: Omit<QuoteInput, "serviceId">): QuoteBreakdown {
  const base = service.basePrice || 1300;
  const cMult = q.complejidad === "alta" ? 0.6 : q.complejidad === "media" ? 0.3 : 0;
  const tAdd = q.tiempo === "1-3" ? 400 : q.tiempo === "3-8" ? 900 : 1800;
  const uAdd = q.urgencia === "inmediata" ? 800 : q.urgencia === "urgente" ? 400 : 0;
  const zAdd = q.zona.toLowerCase().includes("cdmx") || q.zona.toLowerCase().includes("ciudad de méxico") ? 0 : 350;
  const aAdd = q.audiencia ? 600 : 0;
  const admin = 200;
  const complejidad = Math.round(base * cMult);
  const total = base + complejidad + tAdd + uAdd + zAdd + aAdd + admin;
  return { base, complejidad, tiempo: tAdd, urgencia: uAdd, zona: zAdd, audiencia: aAdd, admin, total };
}

export const fmtMXN = (n: number) =>
  `$${n.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`;
