import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Card } from "@/components/ui/card";
import { SERVICES, REQUEST_STATUS_LABEL } from "@/lib/services";
import { Clock } from "lucide-react";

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

  function statusClass(s: string) {
    if (s === "completed") return "bg-success/15 text-success border-success/30";
    if (s === "cancelled") return "bg-destructive/15 text-destructive border-destructive/30";
    return "bg-warning/15 text-warning-foreground border-warning/30";
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader />
      <main className="container max-w-2xl py-6 space-y-4">
        <h1 className="text-2xl font-bold">Historial</h1>
        <p className="text-sm text-muted-foreground -mt-3">Tus servicios anteriores</p>

        <Card className="p-4 shadow-card">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-2xl font-bold text-primary">{stats.count}</p>
              <p className="text-[11px] text-muted-foreground">Servicios</p>
            </div>
            <div className="border-x">
              <p className="text-2xl font-bold">${stats.total.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Total gastado</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-warning">{stats.rating || "—"}</p>
              <p className="text-[11px] text-muted-foreground">Calificación</p>
            </div>
          </div>
        </Card>

        {list.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>Aún no tienes servicios</p>
          </Card>
        ) : (
          list.map((r) => {
            const svc = SERVICES.find((s) => s.type === r.service_type);
            const Icon = svc?.icon ?? Clock;
            return (
              <Card key={r.id} className="p-4 shadow-card cursor-pointer hover:shadow-elevated transition-smooth"
                onClick={() => nav(`/request/${r.id}`)}>
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-accent grid place-items-center">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold capitalize">{svc?.label ?? r.service_type}</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">${Number(r.final_price ?? r.quoted_price ?? 0).toLocaleString()}</p>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${statusClass(r.status)}`}>
                      {REQUEST_STATUS_LABEL[r.status] ?? r.status}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </main>
      <BottomNav />
    </div>
  );
}
