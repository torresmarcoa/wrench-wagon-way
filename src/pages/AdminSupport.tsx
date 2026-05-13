import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Loader2, Send, MessageSquare, CheckCheck } from "lucide-react";
import {
  closeConversation,
  fetchMessages,
  sendMessage,
  subscribeToConversation,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/support";
import { cn } from "@/lib/utils";

function formatTime(iso: string) {
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
}

export default function AdminSupport() {
  const { user, role, loading } = useAuth();
  const [convs, setConvs] = useState<SupportConversation[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string | null; phone: string | null }>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const loadConvs = useCallback(async () => {
    const { data } = await supabase
      .from("support_conversations")
      .select("*")
      .order("last_message_at", { ascending: false })
      .limit(100);
    const list = (data ?? []) as SupportConversation[];
    setConvs(list);
    if (list.length) {
      const ids = Array.from(new Set(list.map((c) => c.client_id)));
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", ids);
      const map: Record<string, any> = {};
      (profs ?? []).forEach((p: any) => { map[p.id] = p; });
      setProfiles(map);
    }
    setLoadingList(false);
  }, []);

  useEffect(() => {
    if (loading || role !== "admin") return;
    loadConvs();
    const ch = supabase
      .channel("admin-support-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_conversations" }, () => loadConvs())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages" }, () => loadConvs())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [role, loading, loadConvs]);

  // Load messages when active conversation changes.
  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    let alive = true;
    fetchMessages(activeId).then((m) => { if (alive) setMessages(m); });
    const unsub = subscribeToConversation(activeId, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    return () => { alive = false; unsub(); };
  }, [activeId]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const active = useMemo(() => convs.find((c) => c.id === activeId) ?? null, [convs, activeId]);

  const handleSend = useCallback(async () => {
    if (!active || !user || !draft.trim()) return;
    setSending(true);
    const body = draft.trim();
    setDraft("");
    try {
      await sendMessage(active.id, user.id, body, "agent");
    } catch (e: any) {
      toast.error(e.message ?? "Error al enviar");
      setDraft(body);
    } finally {
      setSending(false);
    }
  }, [active, user, draft]);

  const handleClose = useCallback(async () => {
    if (!active) return;
    try {
      await closeConversation(active.id);
      toast.success("Conversación cerrada");
      loadConvs();
    } catch (e: any) {
      toast.error(e.message);
    }
  }, [active, loadConvs]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (role !== "admin") return <Navigate to="/" replace />;

  return (
    <>
      <PageMeta title="Soporte en vivo · Admin" description="Atiende a usuarios en tiempo real." />
      <div className="min-h-screen flex flex-col bg-background">
        <AppHeader back="/admin" title="Soporte en vivo" />

        <main className="flex-1 container max-w-6xl py-4">
          <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-9rem)]">
            {/* List */}
            <aside className="rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col">
              <div className="px-3 py-2 border-b border-border/60 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Conversaciones ({convs.length})
              </div>
              <div className="flex-1 overflow-y-auto">
                {loadingList ? (
                  <div className="p-6 text-center text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Cargando…</div>
                ) : convs.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground text-sm">No hay conversaciones aún.</div>
                ) : convs.map((c) => {
                  const p = profiles[c.client_id];
                  const sel = c.id === activeId;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setActiveId(c.id)}
                      className={cn(
                        "w-full text-left px-3 py-2.5 border-b border-border/40 transition-colors",
                        sel ? "bg-accent" : "hover:bg-muted/40"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-sm truncate">{p?.full_name ?? "Cliente"}</p>
                        <span className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full font-semibold",
                          c.status === "open" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                        )}>{c.status === "open" ? "Abierta" : "Cerrada"}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {c.subject ?? "Chat de ayuda"} · {formatTime(c.last_message_at)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Detail */}
            <section className="rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col min-h-0">
              {!active ? (
                <div className="flex-1 grid place-items-center text-muted-foreground text-sm">
                  <div className="text-center">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-60" />
                    Selecciona una conversación
                  </div>
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{profiles[active.client_id]?.full_name ?? "Cliente"}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {profiles[active.client_id]?.phone ?? active.client_id}
                      </p>
                    </div>
                    {active.status === "open" && (
                      <Button size="sm" variant="outline" onClick={handleClose}>
                        <CheckCheck className="h-4 w-4 mr-1" /> Cerrar
                      </Button>
                    )}
                  </div>

                  <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-2">
                    {messages.map((m) => {
                      const mine = m.sender_role === "agent";
                      const system = m.sender_role === "system";
                      if (system) {
                        return (
                          <div key={m.id} className="flex justify-center my-2">
                            <span className="text-[11px] px-3 py-1 rounded-full bg-muted text-muted-foreground">{m.body}</span>
                          </div>
                        );
                      }
                      return (
                        <div key={m.id} className={cn("flex w-full", mine ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[78%] rounded-2xl px-3.5 py-2 text-[14px] leading-snug shadow-sm",
                              mine
                                ? "bg-accent-electric text-accent-electric-foreground rounded-br-md"
                                : "bg-muted text-foreground rounded-bl-md",
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            <p className={cn("text-[10px] mt-1 tabular-nums", mine ? "text-accent-electric-foreground/70" : "text-muted-foreground")}>
                              {formatTime(m.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {active.status === "open" ? (
                    <div className="border-t border-border/60 p-3 flex items-end gap-2">
                      <Textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        rows={1}
                        placeholder="Responder al cliente…"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
                        }}
                        className="min-h-[44px] max-h-32 resize-none rounded-2xl"
                        disabled={sending}
                      />
                      <Button
                        type="button"
                        size="icon"
                        onClick={handleSend}
                        disabled={sending || !draft.trim()}
                        className="h-11 w-11 rounded-full shrink-0 bg-accent-electric text-accent-electric-foreground hover:bg-accent-electric/90"
                        aria-label="Enviar"
                      >
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                  ) : (
                    <div className="border-t border-border/60 p-3 text-center text-xs text-muted-foreground">
                      Esta conversación está cerrada.
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </main>
      </div>
    </>
  );
}
