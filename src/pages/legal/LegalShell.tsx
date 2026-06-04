import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Home, ListChecks, Calculator, CreditCard, User } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/legal",           label: "Inicio",       icon: Home, exact: true },
  { to: "/legal/servicios", label: "Mis servicios", icon: ListChecks },
  { to: "/legal/cotizar",   label: "Cotizar",      icon: Calculator },
  { to: "/legal/pagos",     label: "Pagos",        icon: CreditCard },
  { to: "/perfil",          label: "Perfil",       icon: User },
];

export function LegalHeader({
  title, subtitle, back = true, kicker,
}: { title: string; subtitle?: string; back?: boolean; kicker?: string }) {
  const nav = useNavigate();
  return (
    <header className="bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#1e40af] text-white px-5 pt-12 pb-7 rounded-b-3xl shadow-lg">
      {back && (
        <button
          onClick={() => nav(-1)}
          className="inline-flex items-center gap-1.5 text-sm opacity-90 hover:opacity-100 mb-3"
        >
          <ArrowLeft className="h-4 w-4" /> Atrás
        </button>
      )}
      {kicker && (
        <p className="text-[11px] uppercase tracking-[0.18em] opacity-80 font-semibold">{kicker}</p>
      )}
      <h1 className="text-2xl font-extrabold leading-tight">{title}</h1>
      {subtitle && <p className="text-sm opacity-95 mt-1">{subtitle}</p>}
    </header>
  );
}

export function LegalBottomNav() {
  const loc = useLocation();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5">
        {NAV.map((it) => {
          const active = it.exact ? loc.pathname === it.to : loc.pathname.startsWith(it.to);
          const Icon = it.icon;
          return (
            <li key={it.to}>
              <Link
                to={it.to}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold tracking-wide uppercase transition-colors",
                  active ? "text-blue-700" : "text-slate-500"
                )}
              >
                {active && <span className="absolute top-0 h-[2px] w-8 rounded-b-full bg-blue-700" />}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                <span>{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function LegalShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {children}
      <LegalBottomNav />
    </div>
  );
}
