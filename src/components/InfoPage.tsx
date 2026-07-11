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
      <header className="bg-gradient-primary text-primary-foreground sticky top-0 z-30 shadow-elevated rounded-b-[2rem]">
        <div className="container max-w-2xl py-6">
          <Link to={back} className="inline-flex items-center gap-1 text-sm opacity-90 hover:opacity-100 mb-4">
            <ChevronLeft className="h-4 w-4" /> Atrás
          </Link>
          <div className="flex items-start gap-3">
            {Icon && (
              <div className="h-12 w-12 rounded-2xl bg-white/20 backdrop-blur grid place-items-center shrink-0 ring-1 ring-white/25">
                <Icon className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-[26px] font-bold leading-tight tracking-tight">{title}</h1>
              {subtitle && <p className="text-sm opacity-90 mt-1">{subtitle}</p>}
              {updated && <p className="text-[11px] opacity-75 mt-1">Última actualización: {updated}</p>}
            </div>
          </div>
        </div>
      </header>
      <main className="container max-w-2xl py-7 space-y-5">{children}</main>
      <BottomNav />
    </div>
  );
}

export function Section({ n, title, children }: { n?: number; title: string; children: ReactNode }) {
  return (
    <section className="bg-card rounded-3xl p-6 shadow-card border border-border/30">
      <h2 className="font-bold text-base flex items-center gap-2.5 mb-3">
        {n !== undefined && (
          <span className="h-7 w-7 rounded-full bg-primary-soft text-primary text-xs grid place-items-center font-bold">{n}</span>
        )}
        {title}
      </h2>
      <div className="text-sm text-muted-foreground leading-relaxed space-y-3">{children}</div>
    </section>
  );
}

