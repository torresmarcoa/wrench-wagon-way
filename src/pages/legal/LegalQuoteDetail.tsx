import { useLocation, useNavigate, useParams, Navigate } from "react-router-dom";
import { Check } from "lucide-react";
import { LegalShell, LegalHeader } from "./LegalShell";
import { calcQuote, fmtMXN, getLegalService, type QuoteInput } from "./legal-data";

export default function LegalQuoteDetail() {
  const { serviceId } = useParams<{ serviceId: string }>();
  const loc = useLocation();
  const nav = useNavigate();
  const state = loc.state as Omit<QuoteInput, "serviceId"> | null;

  const service = serviceId ? getLegalService(serviceId) : null;
  if (!service || !state) return <Navigate to={`/legal/cotizar/${serviceId ?? ""}`} replace />;

  const b = calcQuote(service, state);
  const rows: [string, number, string?][] = [
    ["Tarifa base", b.base],
    [`Complejidad (${cap(state.complejidad)})`, b.complejidad],
    [`Tiempo estimado (${state.tiempo === "1-3" ? "1–3 hrs" : state.tiempo === "3-8" ? "3–8 hrs" : "8+ hrs"})`, b.tiempo],
    [`Urgencia (${cap(state.urgencia)})`, b.urgencia],
    [`Zona geográfica (${state.zona})`, b.zona],
    ...(state.audiencia ? [["Audiencia/diligencia", b.audiencia] as [string, number]] : []),
    ["Gastos administrativos", b.admin],
  ];

  const goPago = () =>
    nav("/legal/pago", { state: { service: { id: service.id, name: service.name }, total: b.total } });

  return (
    <LegalShell>
      <LegalHeader kicker="Detalle de cotización" title="Resumen del servicio" />
      <main className="px-4 -mt-3 space-y-5">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-xl bg-blue-50 text-blue-700 grid place-items-center">
              <service.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-slate-800">{service.name}</p>
              <p className="text-xs text-slate-500">{service.description}</p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Detalle de costos</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {rows.map(([label, val]) => (
              <li key={label} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-700">{label}</span>
                <span className={`font-semibold ${val === 0 ? "text-slate-400" : "text-slate-800"}`}>
                  {val === 0 ? "$0" : `+${fmtMXN(val)}`}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 pt-4 border-t border-dashed border-slate-200 flex items-center justify-between">
            <span className="font-bold text-slate-800">Total estimado</span>
            <span className="font-extrabold text-blue-700 text-lg">{fmtMXN(b.total)} MXN</span>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Incluye</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {[
              "Asesoría legal por abogado especialista",
              "Revisión y análisis de documentos",
              "Respuesta a dudas relacionadas",
              "Recomendaciones legales",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <Check className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-500 mt-4 leading-relaxed">
            La tarifa base del abogado es de {fmtMXN(service.basePrice || 1300)}. Los costos pueden ajustarse al iniciar el servicio.
          </p>
        </section>

        <button
          onClick={goPago}
          className="w-full bg-blue-700 text-white font-bold py-3.5 rounded-full text-sm shadow hover:bg-blue-800 transition"
        >
          Proceder al pago
        </button>
      </main>
    </LegalShell>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
