import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { Clock, Image as ImageIcon, ChevronRight } from "lucide-react";

export default function History() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [list, setList] = useState<any[]>([]);
  const [stats, setStats] = useState({ count: 0, total: 0, rating: 0 });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: reqs } = await supabase
        .from("service_requests").select("*")
        .eq("client_id", user.id).order("created_at", { ascending: false });
      setList(reqs ?? []);
      const completed = (reqs ?? []).filter((r) => r.status === "completed");
      const total = completed.reduce((s, r) => s + Number(r.final_price ?? r.quoted_price ?? 0), 0);
      const { data: rs } = await supabase.from("ratings").select("stars").eq("client_id", user.id);
      const avg = rs && rs.length ? rs.reduce((s, r) => s + r.stars, 0) / rs.length : 0;
      setStats({ count: completed.length, total, rating: Number(avg.toFixed(1)) });
    })();
  }, [user]);

  function statusBadge(s: string) {
    if (s === "completed") return "bg-success-soft text-success";
    if (s === "cancelled") return "bg-destructive/10 text-destructive";
    return "bg-warning-soft text-warning";
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back title="Historial" />
      <main className="container max-w-2xl py-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold">Historial</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Tus servicios anteriores</p>
        </div>

        {/* Stats card */}
        <div className="bg-gradient-primary text-primary-foreground rounded-3xl p-6 shadow-glow relative overflow-hidden">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
          <p className="text-xs uppercase tracking-wider opacity-80 font-semibold">Total gastado</p>
          <p className="text-4xl font-bold mt-1">${stats.total.toLocaleString()} <span className="text-base font-normal opacity-70">MXN</span></p>
          <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-white/15">
            <div>
              <p className="text-2xl font-bold">{stats.count}</p>
              <p className="text-[11px] opacity-80">Servicios</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.rating || "—"}</p>
              <p className="text-[11px] opacity-80">Calificación</p>
            </div>
          </div>
        </div>

        <button
          onClick={() => nav("/historial/evidencia")}
          className="w-full bg-card rounded-2xl p-4 border border-border/40 shadow-card hover:shadow-elevated transition-smooth flex items-center gap-3"
        >
          <div className="h-11 w-11 rounded-2xl bg-accent-electric/10 grid place-items-center shrink-0">
            <ImageIcon className="h-5 w-5 text-accent-electric" />
          </div>
          <div className="flex-1 text-left min-w-0">
            <p className="font-semibold text-sm">Evidencia guardada</p>
            <p className="text-[11px] text-muted-foreground">Fotos, videos y notas de voz</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>

        {list.length === 0 ? (
          <div className="bg-card rounded-2xl p-10 text-center text-muted-foreground border border-dashed">
            <Clock className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">Aún no tienes servicios</p>
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((r) => {
              const svc = SERVICES.find((s) => s.type === r.service_type);
              const Icon = svc?.icon ?? Clock;
              return (
                <button
                  key={r.id}
                  onClick={() => nav(`/request/${r.id}`)}
                  className="w-full text-left bg-card rounded-2xl p-4 border border-border/40 shadow-card hover:shadow-elevated transition-smooth flex items-center gap-3"
                >
                  <div className="h-11 w-11 rounded-2xl bg-primary-soft grid place-items-center shrink-0">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm">{svc?.label ?? r.service_type}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(r.created_at).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">${Number(r.final_price ?? r.quoted_price ?? 0).toLocaleString()}</p>
                    <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-semibold mt-1 ${statusBadge(r.status)}`}>
                      {REQUEST_STATUS_LABEL[r.status] ?? r.status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
