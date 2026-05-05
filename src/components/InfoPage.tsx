import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, LucideIcon } from "lucide-react";
import { BottomNav } from "./BottomNav";

interface InfoPageProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  back?: string;
  updated?: string;
  children: ReactNode;
}

export function InfoPage({ title, subtitle, icon: Icon, back = "/perfil", updated, children }: InfoPageProps) {
  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="bg-gradient-primary text-primary-foreground sticky top-0 z-30 shadow-elevated">
        <div className="container max-w-2xl py-5">
          <Link to={back} className="inline-flex items-center gap-1 text-sm opacity-90 hover:opacity-100 mb-3">
            <ChevronLeft className="h-4 w-4" /> Atrás
          </Link>
          <div className="flex items-start gap-3">
            {Icon && (
              <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur grid place-items-center shrink-0">
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-2xl font-bold leading-tight">{title}</h1>
              {subtitle && <p className="text-sm opacity-90 mt-0.5">{subtitle}</p>}
              {updated && <p className="text-[11px] opacity-75 mt-1">Última actualización: {updated}</p>}
            </div>
          </div>
        </div>
      </header>
      <main className="container max-w-2xl py-6 space-y-4">{children}</main>
      <BottomNav />
    </div>
  );
}

export function Section({ n, title, children }: { n?: number; title: string; children: ReactNode }) {
  return (
    <section className="bg-card rounded-2xl p-5 shadow-card border border-border/40">
      <h2 className="font-bold text-base flex items-center gap-2 mb-2">
        {n !== undefined && (
          <span className="h-6 w-6 rounded-full bg-primary-soft text-primary text-xs grid place-items-center font-bold">{n}</span>
        )}
        {title}
      </h2>
      <div className="text-sm text-muted-foreground leading-relaxed space-y-2">{children}</div>
    </section>
  );
}
