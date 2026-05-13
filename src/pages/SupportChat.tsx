import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageMeta } from "@/components/PageMeta";
import { toast } from "sonner";
import { Loader2, Send, Phone, ShieldCheck, Paperclip, X as XIcon, CheckCheck } from "lucide-react";
import {
  fetchMessages,
  getOrCreateConversation,
  markConversationRead,
  sendMessage,
  subscribeRich,
  uploadSupportPhoto,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/support";
import { cn } from "@/lib/utils";

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function SupportChat() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [conv, setConv] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [booting, setBooting] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Boot — find/create conversation + initial fetch.
  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    (async () => {
      try {
        const c = await getOrCreateConversation(user.id, "Chat de ayuda");
        if (!alive) return;
        setConv(c);
        const msgs = await fetchMessages(c.id);
        if (!alive) return;
        setMessages(msgs);
      } catch (e: any) {
        toast.error(e.message ?? "No pudimos abrir el chat");
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user, loading]);

  // Realtime subscription (mensajes + typing del agente).
  const sendTypingRef = useRef<((role: "client" | "agent", typing: boolean) => void) | null>(null);
  const [agentTyping, setAgentTyping] = useState(false);
  const agentTypingTimerRef = useRef<number | null>(null);
  const typingEmitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!conv) return;
    const sub = subscribeRich(conv.id, {
      onMessage: (m) => {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_role === "agent") {
          void markConversationRead(conv.id, "client");
        }
      },
      onMessageUpdate: (m) => {
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
      },
      onTyping: (who, typing) => {
        if (who !== "agent") return;
        setAgentTyping(typing);
        if (agentTypingTimerRef.current) window.clearTimeout(agentTypingTimerRef.current);
        if (typing) {
          agentTypingTimerRef.current = window.setTimeout(() => setAgentTyping(false), 4000);
        }
      },
    });
    sendTypingRef.current = sub.sendTyping;
    void markConversationRead(conv.id, "client");
    return () => {
      sub.unsubscribe();
      sendTypingRef.current = null;
    };
  }, [conv?.id]);

  const emitTyping = useCallback(() => {
    if (!sendTypingRef.current) return;
    sendTypingRef.current("client", true);
    if (typingEmitTimerRef.current) window.clearTimeout(typingEmitTimerRef.current);
    typingEmitTimerRef.current = window.setTimeout(() => {
      sendTypingRef.current?.("client", false);
    }, 1500);
  }, []);

  // Auto-scroll on new messages.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const handleSend = useCallback(async () => {
    if (!conv || !user || !draft.trim()) return;
    setSending(true);
    const body = draft.trim();
    setDraft("");
    try {
      await sendMessage(conv.id, user.id, body, "client");
    } catch (e: any) {
      toast.error(e.message ?? "No pudimos enviar el mensaje");
      setDraft(body);
    } finally {
      setSending(false);
    }
  }, [conv, user, draft]);

  const groupedMessages = useMemo(() => messages, [messages]);
  const lastClientMsg = useMemo(
    () => [...messages].reverse().find((m) => m.sender_role === "client"),
    [messages],
  );

  if (!loading && !user) return <Navigate to="/auth" replace />;

  return (
    <>
      <PageMeta title="Chat de ayuda · Libra" description="Habla con un agente de Libra en tiempo real." />
      <div className="min-h-screen flex flex-col bg-background">
        <AppHeader back="/emergencia" title="Chat de Ayuda" />

        {/* Status strip */}
        <div className="border-b border-border/60 bg-card/40">
          <div className="container max-w-2xl flex items-center gap-3 py-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-75 animate-ping" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground leading-tight">Soporte Libra</p>
              <p className="text-[11px] text-muted-foreground leading-tight">
                En línea · respuesta &lt; 8 min
              </p>
            </div>
            <a
              href="tel:911"
              className="inline-flex items-center gap-1.5 rounded-full bg-emergency/10 text-emergency px-3 py-1.5 text-xs font-semibold hover:bg-emergency/15 active:scale-95 transition"
            >
              <Phone className="h-3.5 w-3.5" /> 911
            </a>
          </div>
        </div>

        {/* Messages */}
        <div
          ref={scrollerRef}
          className="flex-1 overflow-y-auto"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <div className="container max-w-2xl py-4 space-y-2">
            {booting ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Conectando con soporte…
              </div>
            ) : groupedMessages.length === 0 ? (
              <div className="text-center text-muted-foreground py-20">
                <ShieldCheck className="h-8 w-8 mx-auto mb-2 text-accent-electric" />
                <p className="text-sm">Inicia la conversación. Estamos aquí para ayudarte.</p>
              </div>
            ) : (
              groupedMessages.map((m) => {
                const mine = m.sender_role === "client";
                const system = m.sender_role === "system";
                if (system) {
                  return (
                    <div key={m.id} className="flex justify-center my-2">
                      <span className="text-[11px] px-3 py-1 rounded-full bg-muted text-muted-foreground">
                        {m.body}
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={m.id}
                    className={cn("flex w-full", mine ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[78%] rounded-2xl px-3.5 py-2 text-[14px] leading-snug shadow-sm",
                        mine
                          ? "bg-accent-electric text-accent-electric-foreground rounded-br-md"
                          : "bg-card border border-border/60 text-foreground rounded-bl-md",
                      )}
                    >
                      {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                      {m.attachment_url && (
                        <a href={m.attachment_url} target="_blank" rel="noreferrer">
                          <img src={m.attachment_url} alt="Adjunto" className="mt-1 max-h-56 rounded-lg object-cover" />
                        </a>
                      )}
                      <p
                        className={cn(
                          "text-[10px] mt-1 tabular-nums flex items-center gap-1",
                          mine ? "text-accent-electric-foreground/70 justify-end" : "text-muted-foreground",
                        )}
                      >
                        {formatTime(m.created_at)}
                        {mine && lastClientMsg?.id === m.id && (
                          <CheckCheck className={cn("h-3 w-3", m.read_by_agent_at ? "opacity-100" : "opacity-50")} />
                        )}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            {agentTyping && (
              <div className="flex justify-start">
                <div className="bg-card border border-border/60 rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="sticky bottom-0 border-t border-border/60 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
          <div className="container max-w-2xl py-3 flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => { setDraft(e.target.value); emitTyping(); }}
              placeholder="Escribe tu mensaje…"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="min-h-[44px] max-h-32 resize-none rounded-2xl"
              disabled={booting || sending || !conv}
            />
            <Button
              type="button"
              size="icon"
              onClick={handleSend}
              disabled={booting || sending || !draft.trim() || !conv}
              className="h-11 w-11 rounded-full shrink-0 bg-accent-electric text-accent-electric-foreground hover:bg-accent-electric/90"
              aria-label="Enviar mensaje"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
