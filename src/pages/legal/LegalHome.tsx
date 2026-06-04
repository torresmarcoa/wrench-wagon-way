import { Link } from "react-router-dom";
import { Scale, ChevronRight, ShieldCheck, BookOpen } from "lucide-react";
import { LegalShell } from "./LegalShell";
import { LEGAL_SERVICES } from "./legal-data";

export default function LegalHome() {
  const featured = LEGAL_SERVICES.slice(0, 4);

  return (
    <LegalShell>
      {/* Hero */}
      <header className="bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#1e40af] text-white px-5 pt-12 pb-10 rounded-b-3xl shadow-lg">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 rounded-2xl bg-white/15 backdrop-blur grid place-items-center shrink-0">
            <Scale className="h-8 w-8" strokeWidth={2} />
          </div>
          <div className="flex-1">
            <p className="text-[11px] uppercase tracking-[0.18em] opacity-80 font-semibold">Asistencia Legal</p>
            <h1 className="text-2xl font-extrabold leading-tight">Abogado a tu alcance</h1>
            <p className="text-sm opacity-95 mt-1">Asesoría y representación legal rápida y confiable.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-6">
          <Link
            to="/legal/servicios"
            className="bg-white text-blue-700 font-bold py-3 rounded-full text-sm text-center shadow hover:bg-slate-100 transition"
          >
            Solicitar servicio
          </Link>
          <Link
            to="/legal/cotizar"
            className="bg-white/15 backdrop-blur text-white border border-white/30 font-bold py-3 rounded-full text-sm text-center hover:bg-white/25 transition"
          >
            Cotizar servicio
          </Link>
        </div>
      </header>

      <main className="px-4 -mt-3 space-y-5">
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-base font-extrabold text-slate-800">Nuestros servicios</h2>
              <p className="text-xs text-slate-500">Selecciona el tipo de servicio que necesitas.</p>
            </div>
            <Link to="/legal/servicios" className="text-xs font-semibold text-blue-700">Ver todos</Link>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
            {featured.map((s) => (
              <Link
                key={s.id}
                to={`/legal/cotizar/${s.id}`}
                className="flex items-center gap-3 p-4 hover:bg-slate-50 transition"
              >
                <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 grid place-items-center shrink-0">
                  <s.icon className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-slate-800">{s.name}</p>
                  <p className="text-xs text-slate-500 truncate">{s.description}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-xl bg-blue-50 text-blue-700 grid place-items-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-slate-800">Abogados certificados</p>
              <p className="text-sm text-slate-600">
                Todos nuestros profesionales están verificados y cuentan con cédula vigente.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-br from-blue-700 to-blue-800 text-white rounded-2xl p-5 shadow-md">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-xl bg-white/15 grid place-items-center shrink-0">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-bold">¿No sabes qué servicio elegir?</p>
              <p className="text-sm opacity-90">Cotiza sin compromiso y recibe una estimación al instante.</p>
            </div>
          </div>
          <Link
            to="/legal/cotizar"
            className="block text-center mt-4 bg-white text-blue-700 font-bold py-2.5 rounded-full text-sm shadow hover:bg-slate-100 transition"
          >
            Cotizar ahora
          </Link>
        </section>
      </main>
    </LegalShell>
  );
}
