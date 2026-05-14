import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageMeta } from "@/components/PageMeta";
import { Loader2, Search, AlertCircle, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

type WebhookEvent = {
  id: string;
  stripe_event_id: string;
  event_type: string;
  environment: string;
  payment_id: string | null;
  result: string;
  error_message: string | null;
  created_at: string;
};

export default function AdminWebhooks() {
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [resultFilter, setResultFilter] = useState<"all" | "ok" | "error">("all");

  useEffect(() => {
    load();
    const ch = supabase
      .channel("webhooks-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "webhook_events" },
        (payload) => {
          setEvents((prev) => [payload.new as WebhookEvent, ...prev]);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("webhook_events")
      .select("id, stripe_event_id, event_type, environment, payment_id, result, error_message, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      console.error(error);
    }
    setEvents(data ?? []);
    setLoading(false);
  }

  const filtered = events.filter((e) => {
    const matchesText =
      !filter ||
      e.event_type.toLowerCase().includes(filter.toLowerCase()) ||
      e.stripe_event_id.toLowerCase().includes(filter.toLowerCase()) ||
      (e.payment_id ?? "").toLowerCase().includes(filter.toLowerCase());
    const matchesResult = resultFilter === "all" || e.result === resultFilter;
    return matchesText && matchesResult;
  });

  return (
    <div className="min-h-screen bg-background">
      <PageMeta title="Admin · Webhooks" description="Auditoría de eventos Stripe" />
      <AppHeader back title="Auditoría de Webhooks" />
      <main className="container max-w-5xl py-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por tipo, event ID o payment_id…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "ok", "error"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setResultFilter(r)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  resultFilter === r
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-accent"
                }`}
              >
                {r === "all" ? "Todos" : r === "ok" ? "OK" : "Error"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground py-8">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando eventos…
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No se encontraron eventos.
          </p>
        ) : (
          <div className="space-y-2">
            {filtered.map((e) => (
              <Card key={e.id} className="p-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {e.result === "ok" ? (
                      <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700">
                        <CheckCircle2 className="h-3 w-3 mr-1" />OK
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <AlertCircle className="h-3 w-3 mr-1" />Error
                      </Badge>
                    )}
                    <span className="font-medium text-sm">{e.event_type}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {e.environment}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {format(new Date(e.created_at), "dd MMM yyyy HH:mm:ss")}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-muted-foreground">
                  <p>
                    <span className="font-medium text-foreground">Stripe Event ID:</span>{" "}
                    <span className="font-mono">{e.stripe_event_id}</span>
                  </p>
                  {e.payment_id && (
                    <p>
                      <span className="font-medium text-foreground">Payment ID:</span>{" "}
                      <span className="font-mono">{e.payment_id}</span>
                    </p>
                  )}
                  {e.error_message && (
                    <p className="sm:col-span-2 text-destructive">
                      <span className="font-medium">Error:</span> {e.error_message}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
