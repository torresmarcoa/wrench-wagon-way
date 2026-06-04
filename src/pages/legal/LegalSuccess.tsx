import { useLocation, Link, Navigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { LegalShell } from "./LegalShell";
import { fmtMXN } from "./legal-data";

export default function LegalSuccess() {
  const loc = useLocation();
  const state = loc.state as {
    refId: string; service: { name: string }; total: number; method: string; when: string;
  } | null;
  if (!state) return <Navigate to="/legal" replace />;

  const when = new Date(state.when).toLocaleString("es-MX", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  const rows: [string, string][] = [
    ["Número de servicio", state.refId],
    ["Servicio", state.service.name],
    ["Fecha y hora", when],
    ["Total pagado", `${fmtMXN(state.total)} MXN`],
    ["Método de pago", state.method],
  ];

  return (
    <LegalShell>
      <header className="bg-gradient-to-br from-emerald-600 via-emerald-500 to-emerald-700 text-white px-5 pt-14 pb-10 rounded-b-3xl shadow-lg text-center">
        <div className="mx-auto h-16 w-16 rounded-full bg-white/20 grid place-items-center mb-3">
          <CheckCircle2 className="h-10 w-10" strokeWidth={2.2} />
        </div>
        <h1 className="text-2xl font-extrabold">¡Pago realizado!</h1>
        <p className="text-sm opacity-95">Tu servicio ha sido confirmado</p>
      </header>

      <main className="px-4 -mt-3 space-y-5">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <ul className="divide-y divide-slate-100">
            {rows.map(([k, v]) => (
              <li key={k} className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-xs uppercase tracking-wide font-bold text-slate-500">{k}</span>
                <span className="text-sm font-semibold text-slate-800 text-right">{v}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">¿Qué sigue?</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>Un abogado ha sido asignado a tu caso.</li>
            <li>Te contactaremos en menos de 30 minutos.</li>
            <li>Podrás seguir tu servicio desde <strong>Mis servicios</strong>.</li>
          </ul>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <Link to="/legal/servicios" className="bg-blue-700 text-white text-center font-bold py-3 rounded-full text-sm shadow hover:bg-blue-800 transition">
            Ir a Mis servicios
          </Link>
          <Link to="/legal" className="bg-white text-blue-700 text-center font-bold py-3 rounded-full text-sm border border-blue-200 hover:bg-blue-50 transition">
            Volver al inicio
          </Link>
        </div>
      </main>
    </LegalShell>
  );
}
