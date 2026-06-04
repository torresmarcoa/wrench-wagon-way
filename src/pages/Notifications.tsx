import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Bell, Download, Tag, Sparkles, Wrench, CheckCheck, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Notif {
  id: string;
  type: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

function iconFor(type: string) {
  if (type.includes("discount") || type.includes("promo")) return Tag;
  if (type.includes("update") || type.includes("version")) return Download;
  if (type.includes("service") || type.includes("request")) return Wrench;
  return Sparkles;
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "ahora";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
}

export default function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "unread">("all");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    setItems((data ?? []) as any);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`notif:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const unreadCount = useMemo(() => items.filter((i) => !i.read_at).length, [items]);
  const visible = tab === "unread" ? items.filter((i) => !i.read_at) : items;

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    const prev = items;
    const now = new Date().toISOString();
    setItems((xs) => xs.map((x) => ({ ...x, read_at: x.read_at ?? now })));
    const { error } = await supabase
      .from("notifications").update({ read_at: now })
      .eq("user_id", user!.id).is("read_at", null);
    if (error) { setItems(prev); toast.error("No se pudo actualizar"); }
  };

  const markOneRead = async (id: string) => {
    setItems((xs) => xs.map((x) => x.id === id ? { ...x, read_at: x.read_at ?? new Date().toISOString() } : x));
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  };

  const clearAll = async () => {
    if (items.length === 0) return;
    const prev = items;
    setItems([]);
    const { error } = await supabase.from("notifications").delete().eq("user_id", user!.id);
    if (error) { setItems(prev); toast.error("No se pudo borrar"); }
    else toast.success("Notificaciones borradas");
  };

  return (
    <div className="min-h-screen bg-background pb-32">
      <AppHeader back="/perfil" title="Notificaciones" />
      <main className="container max-w-2xl py-6 space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-bold text-xl">Notificaciones</h1>
            <p className="text-sm text-muted-foreground">
              {unreadCount > 0 ? `${unreadCount} sin leer` : "Todo al día"}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-accent-electric/10 text-accent-electric grid place-items-center">
            <Bell className="h-5 w-5" />
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="w-full rounded-2xl">
            <TabsTrigger value="all" className="flex-1 rounded-xl">Todas ({items.length})</TabsTrigger>
            <TabsTrigger value="unread" className="flex-1 rounded-xl">Sin leer ({unreadCount})</TabsTrigger>
          </TabsList>

          <div className="mt-3 flex items-center justify-between text-xs">
            <button
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1 text-accent-electric font-medium disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Marcar todas como leídas
            </button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  disabled={items.length === 0}
                  className="inline-flex items-center gap-1 text-destructive font-medium disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Borrar todas
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Borrar todas las notificaciones?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta acción no se puede deshacer. Se eliminarán {items.length} notificaciones.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={clearAll}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Borrar todas
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          <TabsContent value={tab} className="mt-4">
            {loading ? (
              <div className="p-10 grid place-items-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : visible.length === 0 ? (
              <div className="bg-card rounded-2xl border border-border/40 p-10 text-center">
                <Bell className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">No hay notificaciones por aquí.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {visible.map((n) => {
                  const Icon = iconFor(n.type);
                  const unread = !n.read_at;
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => unread && markOneRead(n.id)}
                        className={`w-full text-left rounded-2xl border p-4 flex gap-3 transition-smooth ${
                          unread
                            ? "border-accent-electric/30 bg-accent-electric/5 hover:bg-accent-electric/10"
                            : "border-border/40 bg-card hover:bg-accent/30"
                        }`}
                      >
                        <div className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${
                          unread ? "bg-accent-electric text-white" : "bg-muted text-muted-foreground"
                        }`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-2">
                            <p className="font-semibold text-sm flex-1 break-words">{n.title}</p>
                            {unread && <span className="h-2 w-2 rounded-full bg-accent-electric mt-1.5 shrink-0" />}
                          </div>
                          {n.body && <p className="text-[12.5px] text-muted-foreground mt-0.5 break-words">{n.body}</p>}
                          <p className="text-[11px] text-muted-foreground/70 mt-1">{timeAgo(n.created_at)}</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </main>
      <BottomNav />
    </div>
  );
}
