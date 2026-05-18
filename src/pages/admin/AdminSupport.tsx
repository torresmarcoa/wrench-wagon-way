import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge, statusToTone } from "@/components/admin/StatusBadge";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

type Conv = {
  id: string; client_id: string; subject: string | null;
  status: string; last_message_at: string; created_at: string;
};
type Msg = { id: string; sender_role: string; body: string | null; created_at: string };

export default function AdminSupport() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [filter, setFilter] = useState<"all" | "open" | "resolved">("open");
  const [selected, setSelected] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      let q = supabase.from("support_conversations").select("*").order("last_message_at", { ascending: false }).limit(200);
      if (filter !== "all") q = q.eq("status", filter);
      const { data } = await q;
      setConvs((data ?? []) as Conv[]);
      setLoading(false);
      if (data && data.length && !selected) setSelected(data[0].id);
    })();
  }, [filter]);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      const { data } = await supabase.from("support_messages")
        .select("*").eq("conversation_id", selected).order("created_at", { ascending: true }).limit(200);
      setMsgs((data ?? []) as Msg[]);
    })();
  }, [selected]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Soporte</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Conversaciones con clientes.</p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-card p-0.5">
          {(["open", "resolved", "all"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2.5 py-1 text-[11.5px] font-medium rounded ${
                filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}>
              {f === "open" ? "Abiertas" : f === "resolved" ? "Resueltas" : "Todas"}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
        <aside className="rounded-md border border-border bg-card">
          <ul className="divide-y divide-border max-h-[70vh] overflow-y-auto">
            {convs.map((c) => (
              <li key={c.id}>
                <button onClick={() => setSelected(c.id)}
                  className={`flex w-full flex-col items-start gap-1 px-3 py-2 text-left text-sm hover:bg-muted/50 ${
                    selected === c.id ? "bg-muted/60" : ""
                  }`}>
                  <div className="flex w-full items-center justify-between">
                    <span className="font-medium truncate">{c.subject ?? "Conversación"}</span>
                    <StatusBadge tone={statusToTone(c.status)} size="xs" />
                  </div>
                  <span className="text-[10.5px] text-muted-foreground">
                    {formatDistanceToNow(new Date(c.last_message_at), { addSuffix: true, locale: es })}
                  </span>
                </button>
              </li>
            ))}
            {convs.length === 0 && !loading && (
              <li className="py-6 text-center text-xs text-muted-foreground">Sin conversaciones</li>
            )}
          </ul>
        </aside>

        <section className="rounded-md border border-border bg-card p-3 min-h-[60vh]">
          {!selected ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              Selecciona una conversación
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {msgs.map((m) => (
                <div key={m.id}
                  className={`max-w-[80%] rounded-md px-3 py-2 text-sm ${
                    m.sender_role === "agent"
                      ? "self-end bg-primary text-primary-foreground"
                      : "self-start bg-muted"
                  }`}>
                  <div className="text-[10px] uppercase tracking-wide opacity-70">{m.sender_role}</div>
                  <div className="whitespace-pre-wrap">{m.body}</div>
                </div>
              ))}
              {msgs.length === 0 && (
                <div className="py-8 text-center text-xs text-muted-foreground">Sin mensajes</div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
