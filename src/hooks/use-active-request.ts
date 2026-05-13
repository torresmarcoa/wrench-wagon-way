import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ActiveRequest = {
  id: string;
  status: string;
  service_type: string;
  origin_lat: number;
  origin_lng: number;
  destination_lat?: number | null;
  destination_lng?: number | null;
  provider_id?: string | null;
  created_at: string;
};

const TERMINAL_STATUSES = new Set(["completed", "cancelled"]);

/**
 * Single source of truth for the user's currently-active service request.
 * Subscribes to realtime changes scoped per user. Safe to call from multiple
 * components — Supabase deduplicates the channel subscription internally.
 */
export function useActiveRequest(userId: string | undefined) {
  const [request, setRequest] = useState<ActiveRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error: qErr } = await supabase
        .from("service_requests")
        .select("*")
        .eq("client_id", userId)
        .not("status", "in", "(completed,cancelled)")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (qErr) throw qErr;
      setRequest((data as ActiveRequest | null) ?? null);
      setError(null);
    } catch (e: any) {
      console.error("[useActiveRequest] load failed", e);
      setError(e);
      // Toast only on transient errors; PGRST = no rows / shape issue.
      if (e?.message && !String(e.message).includes("PGRST")) {
        toast.error("No se pudo cargar tu solicitud activa");
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setRequest(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    load();
    const ch = supabase
      .channel(`client-active:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_requests",
          filter: `client_id=eq.${userId}`,
        },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, load]);

  return {
    request,
    loading,
    error,
    isActive: !!request && !TERMINAL_STATUSES.has(request.status),
    refresh: load,
  };
}
