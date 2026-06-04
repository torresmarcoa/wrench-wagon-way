import { useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { LegalShell, LegalHeader } from "./LegalShell";
import { LEGAL_SERVICES, getLegalService, calcQuote, fmtMXN, type Complejidad, type Urgencia, type Tiempo } from "./legal-data";
import { ChevronRight } from "lucide-react";

const SEG = "grid grid-cols-3 gap-2";
const SEG_BTN = (active: boolean) =>
  `py-2.5 rounded-xl text-xs font-bold border transition ${
    active ? "bg-blue-700 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
  }`;

export default function LegalQuote() {
  const { serviceId } = useParams<{ serviceId?: string }>();
  const nav = useNavigate();

  // Picker mode when no service in URL
  if (!serviceId) {
    return (
      <LegalShell>
        <LegalHeader kicker="Cotizar servicio" title="¿Qué servicio quieres cotizar?" />
        <main className="px-4 -mt-3">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
            {LEGAL_SERVICES.map((s) => (
              <Link key={s.id} to={`/legal/cotizar/${s.id}`} className="flex items-center gap-3 p-4 hover:bg-slate-50 transition">
                <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 grid place-items-center shrink-0">
                  <s.icon className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-slate-800">{s.name}</p>
                  <p className="text-xs text-slate-500 truncate">{s.priceLabel}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </main>
      </LegalShell>
    );
  }

  const service = getLegalService(serviceId);
  if (!service) {
    return (
      <LegalShell>
        <LegalHeader title="Servicio no encontrado" />
        <main className="px-4 -mt-3 text-center">
          <Link to="/legal" className="text-blue-700 font-semibold">Volver al inicio</Link>
        </main>
      </LegalShell>
    );
  }

  const [complejidad, setComplejidad] = useState<Complejidad>("media");
  const [urgencia, setUrgencia] = useState<Urgencia>("normal");
  const [tiempo, setTiempo] = useState<Tiempo>("1-3");
  const [zona, setZona] = useState("Ciudad de México");
  const [audiencia, setAudiencia] = useState(false);
  const [descripcion, setDescripcion] = useState("");

  const breakdown = useMemo(
    () => calcQuote(service, { complejidad, urgencia, tiempo, zona, audiencia, descripcion }),
    [service, complejidad, urgencia, tiempo, zona, audiencia, descripcion]
  );

  const goDetail = () => {
    nav(`/legal/cotizar/${service.id}/detalle`, {
      state: { serviceId: service.id, complejidad, urgencia, tiempo, zona, audiencia, descripcion },
    });
  };

  const Icon = service.icon;

  return (
    <LegalShell>
      <LegalHeader kicker="Cotizar servicio" title="Configura tu cotización" />
      <main className="px-4 -mt-3 space-y-5">
        {/* Selected service */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Servicio seleccionado</p>
          <div className="flex items-center gap-3 mt-2">
            <span className="h-11 w-11 rounded-xl bg-blue-50 text-blue-700 grid place-items-center">
              <Icon className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-bold text-slate-800">{service.name}</p>
              <p className="text-xs text-slate-500">Tarifa base {fmtMXN(service.basePrice || 1300)}</p>
            </div>
          </div>
        </section>

        {/* Criteria */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-5">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Criterios para cotizar</p>

          <div>
            <label className="text-sm font-semibold text-slate-700">Complejidad del caso</label>
            <div className={`${SEG} mt-2`}>
              {(["baja", "media", "alta"] as Complejidad[]).map((v) => (
                <button key={v} onClick={() => setComplejidad(v)} className={SEG_BTN(complejidad === v)}>
                  {v[0].toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Urgencia del asunto</label>
            <div className={`${SEG} mt-2`}>
              {([["normal", "Normal"], ["urgente", "Urgente"], ["inmediata", "Inmediata"]] as [Urgencia, string][]).map(([v, l]) => (
                <button key={v} onClick={() => setUrgencia(v)} className={SEG_BTN(urgencia === v)}>{l}</button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Normal: 24–48 hrs · Urgente: mismo día · Inmediata: &lt;2 hrs</p>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Tiempo estimado de trabajo</label>
            <div className={`${SEG} mt-2`}>
              {([["1-3", "1–3 hrs"], ["3-8", "3–8 hrs"], ["8+", "8+ hrs"]] as [Tiempo, string][]).map(([v, l]) => (
                <button key={v} onClick={() => setTiempo(v)} className={SEG_BTN(tiempo === v)}>{l}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Zona geográfica</label>
            <input
              value={zona}
              onChange={(e) => setZona(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ej. Ciudad de México"
            />
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm font-semibold text-slate-700">¿Requiere audiencia o diligencia?</span>
            <input
              type="checkbox"
              checked={audiencia}
              onChange={(e) => setAudiencia(e.target.checked)}
              className="h-5 w-5 accent-blue-700"
            />
          </label>

          <div>
            <label className="text-sm font-semibold text-slate-700">Descripción breve del asunto</label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Cuéntanos brevemente tu caso…"
            />
          </div>
        </section>

        {/* Sticky total */}
        <section className="bg-gradient-to-br from-blue-700 to-blue-800 text-white rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider opacity-80 font-bold">Total estimado</p>
              <p className="text-3xl font-extrabold leading-tight">{fmtMXN(breakdown.total)} <span className="text-sm font-bold opacity-80">MXN</span></p>
            </div>
            <button
              onClick={goDetail}
              className="bg-white text-blue-700 font-bold py-2.5 px-5 rounded-full text-sm shadow hover:bg-slate-100 transition"
            >
              Ver detalle
            </button>
          </div>
        </section>
      </main>
    </LegalShell>
  );
}
