import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { LegalShell, LegalHeader } from "./LegalShell";
import { LEGAL_SERVICES } from "./legal-data";

export default function LegalCatalog() {
  return (
    <LegalShell>
      <LegalHeader
        kicker="Asistencia Legal"
        title="Nuestros servicios"
        subtitle="Selecciona el tipo de servicio que necesitas."
      />
      <main className="px-4 -mt-3">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
          {LEGAL_SERVICES.map((s, i) => (
            <Link
              key={s.id}
              to={`/legal/cotizar/${s.id}`}
              className="flex items-center gap-3 p-4 hover:bg-slate-50 transition"
            >
              <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 grid place-items-center shrink-0 font-bold text-sm">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-slate-800">{s.name}</p>
                <p className="text-xs text-slate-500 truncate">{s.description}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-bold text-blue-700">{s.priceLabel}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          ))}
        </div>
      </main>
    </LegalShell>
  );
}
