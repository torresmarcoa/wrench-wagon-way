import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell, ChevronRight, Star, LifeBuoy, Truck, Ambulance, ClipboardCheck,
  Scale, UserCog, MapPin, Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ProviderShell } from "@/components/provider/ProviderShell";
import { ProviderBottomNav } from "@/components/provider/ProviderBottomNav";
import { Skeleton } from "@/components/ui/skeleton";

type Stats = { assigned: number; completed: number; inProgress: number; earnings: number };

const SERVICE_CATALOG = [
  { key: "grua", label: "GRÚA", icon: Truck },
  { key: "ambulancia", label: "AMBULANCIA", icon: Ambulance },
  { key: "librador", label: "LIBRADOR", icon: ClipboardCheck },
  { key: "ajustador", label: "AJUSTADOR", icon: UserCog },
  { key: "abogado", label: "ABOGADO", icon: Scale },
] as const;

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  accepted: "Asignado",
  enroute: "En camino al lugar",
  arrived: "En el lugar",
  in_progress: "En proceso",
  servicing: "En proceso",
  completed: "Completado",
};

export default function ProviderDashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [providerId, setProviderId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({ assigned: 0, completed: 0, inProgress: 0, earnings: 0 });
  const [requests, setRequests] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [rating, setRating] = useState<number>(5);
  const [loading, setLoading] = useState(true);

  const today = useMemo(
    () => new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    [],
  );

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: p } = await supabase
        .from("providers").select("id, rating").eq("user_id", user.id).maybeSingle();
      if (!p) { setLoading(false); return; }
      setProviderId(p.id);
      setRating(Number(p.rating ?? 5));

      const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);

      const [{ data: todays }, { data: mine }, { data: ns }] = await Promise.all([
        supabase.from("service_requests")
          .select("id,status,final_price")
          .eq("provider_id", p.id)
          .gte("created_at", startOfDay.toISOString()),
        supabase.from("service_requests")
          .select("id,service_type,origin_address,status,created_at")
          .eq("provider_id", p.id)
          .not("status", "in", "(completed,cancelled)")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase.from("notifications")
          .select("id,title,body,created_at,read_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);

      const all = todays ?? [];
      setStats({
        assigned: all.length,
        completed: all.filter((r) => r.status === "completed").length,
        inProgress: all.filter((r) => ["accepted", "enroute", "arrived", "in_progress"].includes(r.status)).length,
        earnings: all
          .filter((r) => r.status === "completed")
          .reduce((s, r) => s + Number(r.final_price ?? 0), 0),
      });
      setRequests(mine ?? []);
      setNotifs(ns ?? []);
      setLoading(false);
    })();
  }, [user]);

  return (
    <ProviderShell>
      <div className="min-h-screen bg-slate-50 pb-24">
        {/* Header */}
        <header className="bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#1e40af] text-white px-5 pt-12 pb-8 rounded-b-3xl shadow-lg">
          <h1 className="text-2xl font-extrabold leading-tight">¡Bienvenido, Proveedor!</h1>
          <p className="text-xs uppercase tracking-wider opacity-80 mt-3 font-semibold">Resumen del día</p>
          <p className="text-sm opacity-95 capitalize">{today}</p>

          {/* Stats grid */}
          <div className="grid grid-cols-4 gap-2 mt-5">
            <StatCard value={stats.assigned} label="Asignados" />
            <StatCard value={stats.completed} label="Completados" />
            <StatCard value={stats.inProgress} label="En proceso" />
            <StatCard
              value={`$${stats.earnings.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`}
              label="Ganancias"
              wide
            />
          </div>
        </header>

        <main className="px-4 -mt-3 space-y-5">
          {/* Servicios disponibles */}
          <section className="space-y-2">
            <h2 className="text-[11px] uppercase tracking-wider font-bold text-slate-500 px-1">
              Servicios disponibles
            </h2>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
              {SERVICE_CATALOG.map((s) => (
                <button
                  key={s.key}
                  onClick={() => nav("/proveedor/servicios")}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-slate-50 transition"
                >
                  <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 grid place-items-center shrink-0">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="flex-1 font-bold text-sm tracking-wide text-slate-800">{s.label}</span>
                  <span className="text-xs font-semibold text-blue-700">Ver solicitudes</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </section>

          {/* Mis solicitudes */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
                Mis solicitudes
              </h2>
              <Link to="/proveedor" className="text-xs font-semibold text-blue-700">
                Ver todas
              </Link>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
              {loading ? (
                <div className="p-4 space-y-3">
                  {[1, 2].map((i) => <Skeleton key={i} className="h-14" />)}
                </div>
              ) : requests.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8 px-4">
                  No tienes solicitudes activas.
                </p>
              ) : requests.map((r) => (
                <button
                  key={r.id}
                  onClick={() => nav(`/request/${r.id}`)}
                  className="w-full text-left p-4 hover:bg-slate-50 transition flex items-start gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-sm text-slate-800">
                        Solicitud #{r.id.slice(0, 6).toUpperCase()}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold uppercase tracking-wide">
                        {r.service_type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 flex items-start gap-1 mb-1">
                      <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                      <span className="truncate">{r.origin_address ?? "Sin dirección"}</span>
                    </p>
                    <p className="text-xs italic text-slate-500">
                      {STATUS_LABEL[r.status] ?? r.status}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(r.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    <ChevronRight className="h-4 w-4 text-slate-400 ml-auto mt-1" />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Notificaciones */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
                Notificaciones
              </h2>
              <Link to="/notificaciones" className="text-xs font-semibold text-blue-700">
                Ver todas
              </Link>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
              {notifs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6 px-4">Sin notificaciones recientes.</p>
              ) : notifs.map((n) => (
                <div key={n.id} className="p-4 flex items-start gap-3">
                  <span className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 grid place-items-center shrink-0">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-800 truncate">{n.title}</p>
                    {n.body && <p className="text-xs text-slate-600 line-clamp-2">{n.body}</p>}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{timeAgo(n.created_at)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Calificación */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 text-center">
            <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
              Calificación promedio
            </p>
            <p className="text-4xl font-extrabold text-slate-800 mt-2">{rating.toFixed(1)}</p>
            <div className="flex justify-center gap-0.5 mt-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className={`h-5 w-5 ${i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`}
                />
              ))}
            </div>
            <p className="text-sm text-slate-500 mt-1">Excelente trabajo</p>
          </section>

          {/* Soporte */}
          <section className="bg-gradient-to-br from-blue-700 to-blue-800 text-white rounded-2xl p-5 shadow-md">
            <div className="flex items-start gap-3">
              <span className="h-11 w-11 rounded-xl bg-white/15 grid place-items-center shrink-0">
                <LifeBuoy className="h-5 w-5" />
              </span>
              <div className="flex-1">
                <p className="font-bold">Soporte</p>
                <p className="text-sm opacity-90">¿Necesitas ayuda? Nuestro equipo está disponible 24/7.</p>
              </div>
            </div>
            <Link
              to="/ayuda"
              className="block text-center mt-4 bg-white text-blue-700 font-bold py-2.5 rounded-full text-sm shadow hover:bg-slate-100 transition"
            >
              Contactar soporte
            </Link>
          </section>
        </main>

        <ProviderBottomNav />
      </div>
    </ProviderShell>
  );
}

function StatCard({ value, label, wide }: { value: number | string; label: string; wide?: boolean }) {
  return (
    <div className={`bg-white/15 backdrop-blur rounded-xl px-2 py-3 text-center ${wide ? "" : ""}`}>
      <p className="text-lg font-extrabold leading-none">{value}</p>
      <p className="text-[10px] uppercase tracking-wide opacity-90 mt-1 font-semibold leading-tight">{label}</p>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `Hace ${min} min`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  return new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}
