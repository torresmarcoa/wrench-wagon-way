import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Loader2, Send, MessageSquare, CheckCheck, Bell, BellOff, Zap } from "lucide-react";
import {
  closeConversation,
  fetchMessages,
  markConversationRead,
  sendMessage,
  subscribeRich,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/support";
import { SUPPORT_TEMPLATES } from "@/lib/support-templates";
import {
  bumpBadge,
  clearBadge,
  ensureNotificationPermission,
  notifyAgent,
  playDing,
} from "@/lib/notifier";
import { cn } from "@/lib/utils";

function formatTime(iso: string) {
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
}

export default function SupportAgentDesk() {
  const { user, role, loading } = useAuth();
  const [convs, setConvs] = useState<SupportConversation[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string | null; phone: string | null }>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [clientTyping, setClientTyping] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "denied"
  );
  const [unread, setUnread] = useState<Record<string, number>>({});
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sendTypingRef = useRef<((role: "client" | "agent", typing: boolean) => void) | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const clientTypingTimerRef = useRef<number | null>(null);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);
  useEffect(() => () => { clearBadge(); }, []);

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
    if (loading || (role !== "admin" && role !== "agente")) return;
    loadConvs();
    // Feed global: cualquier mensaje entrante en cualquier conversación → sonido/badge/notif si no es la activa.
    const ch = supabase
      .channel("admin-support-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_conversations" }, () => loadConvs())
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages" },
        (payload) => {
          const m = payload.new as SupportMessage;
          loadConvs();
          if (m.sender_role !== "client") return;
          const isActive =
            activeIdRef.current === m.conversation_id &&
            document.visibilityState === "visible" &&
            document.hasFocus();
          if (isActive) return;
          playDing();
          bumpBadge();
          setUnread((u) => ({ ...u, [m.conversation_id]: (u[m.conversation_id] ?? 0) + 1 }));
          notifyAgent("Nuevo mensaje de soporte", m.body ?? "📷 Foto recibida", `support-${m.conversation_id}`);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [role, loading, loadConvs]);

  // Mensajes + typing de la conversación activa.
  useEffect(() => {
    if (!activeId) { setMessages([]); setClientTyping(false); return; }
    let alive = true;
    fetchMessages(activeId).then((m) => {
      if (!alive) return;
      setMessages(m);
      void markConversationRead(activeId, "agent");
    });
    const sub = subscribeRich(activeId, {
      onMessage: (m) => {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_role === "client") {
          void markConversationRead(activeId, "agent");
        }
      },
      onMessageUpdate: (m) => {
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
      },
      onTyping: (who, typing) => {
        if (who !== "client") return;
        setClientTyping(typing);
        if (clientTypingTimerRef.current) window.clearTimeout(clientTypingTimerRef.current);
        if (typing) {
          clientTypingTimerRef.current = window.setTimeout(() => setClientTyping(false), 4000);
        }
      },
    });
    sendTypingRef.current = sub.sendTyping;
    // Limpia unread y badge para esta conv.
    setUnread((u) => {
      const total = Object.entries(u).reduce((acc, [k, v]) => acc + (k === activeId ? 0 : v), 0);
      clearBadge();
      if (total > 0) {
        // Re-añadir el resto (Chrome) — usamos setBadge mediante bumpBadge en N.
        for (let i = 0; i < total; i++) bumpBadge();
      }
      return { ...u, [activeId]: 0 };
    });
    return () => {
      alive = false;
      sub.unsubscribe();
      sendTypingRef.current = null;
    };
  }, [activeId]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, clientTyping]);

  const active = useMemo(() => convs.find((c) => c.id === activeId) ?? null, [convs, activeId]);

  const emitTyping = useCallback(() => {
    if (!sendTypingRef.current) return;
    sendTypingRef.current("agent", true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendTypingRef.current?.("agent", false);
    }, 1500);
  }, []);

  const handleSend = useCallback(async (text?: string) => {
    const body = (text ?? draft).trim();
    if (!active || !user || !body) return;
    setSending(true);
    if (text === undefined) setDraft("");
    try {
      await sendMessage(active.id, user.id, body, "agent");
      sendTypingRef.current?.("agent", false);
    } catch (e: any) {
      toast.error(e.message ?? "Error al enviar");
      if (text === undefined) setDraft(body);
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

  const handleEnableNotifs = useCallback(async () => {
    const perm = await ensureNotificationPermission();
    setNotifPerm(perm);
    if (perm === "granted") toast.success("Notificaciones activadas");
    else toast.error("Permiso denegado por el navegador");
  }, []);

  // Último mensaje del agente — para mostrar "Visto" si el cliente lo leyó.
  const lastAgentMsg = useMemo(
    () => [...messages].reverse().find((m) => m.sender_role === "agent"),
    [messages],
  );

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (role !== "admin" && role !== "agente") return <Navigate to="/soporte/login" replace />;

  return (
    <>
      <PageMeta title="Soporte en vivo · Admin" description="Atiende a usuarios en tiempo real." />
      <div className="min-h-screen flex flex-col bg-background">
        <AppHeader title="Soporte en vivo" />
        <div className="border-b border-border/60 bg-card/40">
          <div className="container max-w-6xl flex items-center justify-end gap-3 py-1.5 text-xs text-muted-foreground">
            <span className="truncate">Sesión: {user.email}</span>
            <button onClick={() => { void supabase.auth.signOut().then(() => window.location.assign("/soporte/login")); }} className="underline hover:text-foreground">Cerrar sesión</button>
          </div>
        </div>

        <main className="flex-1 container max-w-6xl py-4">
          {notifPerm !== "granted" && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-3 py-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <BellOff className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="truncate">
                  Activa las notificaciones del navegador para recibir mensajes aunque no estés en esta pestaña.
                </span>
              </div>
              <Button size="sm" variant="outline" onClick={handleEnableNotifs}>
                <Bell className="h-4 w-4 mr-1" /> Activar
              </Button>
            </div>
          )}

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
                  const u = unread[c.id] ?? 0;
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
                        <div className="flex items-center gap-1.5 shrink-0">
                          {u > 0 && (
                            <span className="text-[10px] min-w-5 h-5 px-1.5 rounded-full bg-emergency text-emergency-foreground font-bold grid place-items-center">
                              {u}
                            </span>
                          )}
                          <span className={cn(
                            "text-[10px] px-2 py-0.5 rounded-full font-semibold",
                            c.status === "open" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                          )}>{c.status === "open" ? "Abierta" : "Cerrada"}</span>
                        </div>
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
                      const isLastAgent = mine && lastAgentMsg?.id === m.id;
                      const seen = isLastAgent && !!m.read_by_client_at;
                      return (
                        <div key={m.id} className={cn("flex w-full", mine ? "justify-end" : "justify-start")}>
                          <div className={cn("max-w-[78%] flex flex-col", mine ? "items-end" : "items-start")}>
                            <div
                              className={cn(
                                "rounded-2xl px-3.5 py-2 text-[14px] leading-snug shadow-sm",
                                mine
                                  ? "bg-accent-electric text-accent-electric-foreground rounded-br-md"
                                  : "bg-muted text-foreground rounded-bl-md",
                              )}
                            >
                              {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                              {m.attachment_url && (
                                <a href={m.attachment_url} target="_blank" rel="noreferrer">
                                  <img
                                    src={m.attachment_url}
                                    alt="Adjunto"
                                    className="mt-1 max-h-48 rounded-lg object-cover"
                                  />
                                </a>
                              )}
                              <p className={cn("text-[10px] mt-1 tabular-nums flex items-center gap-1", mine ? "text-accent-electric-foreground/70 justify-end" : "text-muted-foreground")}>
                                {formatTime(m.created_at)}
                                {mine && (
                                  <CheckCheck className={cn("h-3 w-3", seen ? "opacity-100" : "opacity-50")} />
                                )}
                              </p>
                            </div>
                            {isLastAgent && seen && (
                              <span className="text-[10px] text-muted-foreground mt-0.5 mr-1">Visto</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {clientTyping && (
                      <div className="flex justify-start">
                        <div className="bg-muted rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    )}
                  </div>

                  {active.status === "open" ? (
                    <>
                      {/* Plantillas */}
                      <div className="border-t border-border/60 px-3 py-2 flex items-center gap-2 overflow-x-auto bg-muted/30">
                        <Zap className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        {SUPPORT_TEMPLATES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDraft((d) => (d ? d + " " + t.body : t.body))}
                            title={t.body}
                            className="shrink-0 text-[11px] px-2.5 py-1 rounded-full border border-border/60 bg-card hover:bg-accent transition-colors whitespace-nowrap"
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <div className="border-t border-border/60 p-3 flex items-end gap-2">
                        <Textarea
                          value={draft}
                          onChange={(e) => { setDraft(e.target.value); emitTyping(); }}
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
                          onClick={() => handleSend()}
                          disabled={sending || !draft.trim()}
                          className="h-11 w-11 rounded-full shrink-0 bg-accent-electric text-accent-electric-foreground hover:bg-accent-electric/90"
                          aria-label="Enviar"
                        >
                          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>
                      </div>
                    </>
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
