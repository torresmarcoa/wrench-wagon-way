import { useState } from "react";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import { CreditCard, Building2, Wallet, ShieldCheck } from "lucide-react";
import { LegalShell, LegalHeader } from "./LegalShell";
import { fmtMXN } from "./legal-data";

type Method = "card" | "transfer" | "paypal" | "balance";

export default function LegalPayment() {
  const loc = useLocation();
  const nav = useNavigate();
  const state = loc.state as { service: { id: string; name: string }; total: number } | null;
  if (!state) return <Navigate to="/legal" replace />;

  const [method, setMethod] = useState<Method>("card");
  const [num, setNum] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [save, setSave] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const pay = () => {
    setSubmitting(true);
    setTimeout(() => {
      const refId = `AL-${new Date().getFullYear()}-${Math.floor(Math.random() * 900000 + 100000)}`;
      nav("/legal/pago/exito", {
        replace: true,
        state: {
          refId,
          service: state.service,
          total: state.total,
          method: method === "card" ? `VISA **** ${num.slice(-4) || "3456"}` : labelOf(method),
          when: new Date().toISOString(),
        },
      });
    }, 1200);
  };

  return (
    <LegalShell>
      <LegalHeader kicker="Pago del servicio" title="Confirma y paga" />
      <main className="px-4 -mt-3 space-y-5">
        <section className="bg-gradient-to-br from-blue-700 to-blue-800 text-white rounded-2xl p-5 shadow-md text-center">
          <p className="text-[11px] uppercase tracking-wider opacity-80 font-bold">Total a pagar</p>
          <p className="text-4xl font-extrabold mt-1">{fmtMXN(state.total)} <span className="text-base font-bold opacity-80">MXN</span></p>
          <p className="text-xs opacity-90 mt-2 inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Pago 100% seguro
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Método de pago</p>
          <div className="mt-3 space-y-2">
            <MethodRow icon={CreditCard} label="Tarjeta de crédito / débito" sub="VISA · Mastercard" active={method === "card"} onClick={() => setMethod("card")} />
            <MethodRow icon={Building2} label="Transferencia bancaria" active={method === "transfer"} onClick={() => setMethod("transfer")} />
            <MethodRow icon={Wallet} label="PayPal" active={method === "paypal"} onClick={() => setMethod("paypal")} />
            <MethodRow icon={Wallet} label="Saldo en cuenta" sub="Saldo disponible: $0.00" active={method === "balance"} onClick={() => setMethod("balance")} disabled />
          </div>
        </section>

        {method === "card" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">Datos de la tarjeta</p>
            <Field label="Número de tarjeta">
              <input value={num} onChange={(e) => setNum(e.target.value)} inputMode="numeric" placeholder="1234 5678 9012 3456" className={INPUT} />
            </Field>
            <Field label="Nombre en la tarjeta">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre completo" className={INPUT} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Expiración"><input value={exp} onChange={(e) => setExp(e.target.value)} placeholder="MM/AA" className={INPUT} /></Field>
              <Field label="CVC"><input value={cvc} onChange={(e) => setCvc(e.target.value)} placeholder="123" inputMode="numeric" className={INPUT} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 mt-2">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-4 w-4 accent-blue-700" />
              Guardar tarjeta para futuros pagos
            </label>
          </section>
        )}

        <button
          onClick={pay}
          disabled={submitting}
          className="w-full bg-blue-700 text-white font-bold py-3.5 rounded-full text-sm shadow hover:bg-blue-800 transition disabled:opacity-60"
        >
          {submitting ? "Procesando…" : `Pagar ${fmtMXN(state.total)} MXN`}
        </button>

        <p className="text-[11px] text-slate-500 text-center inline-flex items-center justify-center gap-1.5 w-full">
          <ShieldCheck className="h-3.5 w-3.5" /> Tus datos están protegidos con cifrado de seguridad.
        </p>
      </main>
    </LegalShell>
  );
}

const INPUT = "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-semibold text-slate-600">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function MethodRow({
  icon: Icon, label, sub, active, onClick, disabled,
}: { icon: any; label: string; sub?: string; active: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl border transition text-left ${
        active ? "border-blue-700 bg-blue-50/60" : "border-slate-200 hover:bg-slate-50"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <span className={`h-9 w-9 rounded-lg grid place-items-center shrink-0 ${active ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-slate-800">{label}</p>
        {sub && <p className="text-[11px] text-slate-500">{sub}</p>}
      </div>
      <span className={`h-4 w-4 rounded-full border-2 ${active ? "border-blue-700 bg-blue-700" : "border-slate-300"}`} />
    </button>
  );
}

function labelOf(m: Method) {
  return m === "transfer" ? "Transferencia bancaria" : m === "paypal" ? "PayPal" : "Saldo en cuenta";
}
