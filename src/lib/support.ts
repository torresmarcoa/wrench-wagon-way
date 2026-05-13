// Centralized support contact. Update here to change everywhere.
export const SUPPORT_PHONE_DISPLAY = "800 LIBRA 24";
export const SUPPORT_PHONE_TEL = "+528000000000";
export const SUPPORT_HREF = `tel:${SUPPORT_PHONE_TEL}`;

import { supabase } from "@/integrations/supabase/client";

export type SupportConversation = {
  id: string;
  client_id: string;
  subject: string | null;
  status: "open" | "closed";
  last_message_at: string;
  created_at: string;
};

export type SupportMessage = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_role: "client" | "agent" | "system";
  body: string | null;
  attachment_url: string | null;
  attachment_type: string | null;
  read_by_client_at: string | null;
  read_by_agent_at: string | null;
  created_at: string;
};

/** Find an open conversation for the user, or create one. */
export async function getOrCreateConversation(
  userId: string,
  subject = "Chat de ayuda",
): Promise<SupportConversation> {
  const { data: existing } = await supabase
    .from("support_conversations")
    .select("*")
    .eq("client_id", userId)
    .eq("status", "open")
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) return existing as SupportConversation;

  const { data, error } = await supabase
    .from("support_conversations")
    .insert({ client_id: userId, subject })
    .select()
    .single();
  if (error) throw error;

  // Welcome system message.
  await supabase.from("support_messages").insert({
    conversation_id: data.id,
    sender_id: null,
    sender_role: "system",
    body: "Hola 👋 Un agente te atenderá en breve. Tiempo promedio de respuesta: menos de 8 minutos.",
  });

  return data as SupportConversation;
}

export async function fetchMessages(conversationId: string): Promise<SupportMessage[]> {
  const { data, error } = await supabase
    .from("support_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as SupportMessage[];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  body: string,
  role: "client" | "agent" = "client",
  attachment?: { url: string; type: string } | null,
) {
  const trimmed = body.trim();
  if (!trimmed && !attachment) return;
  const { error } = await supabase.from("support_messages").insert({
    conversation_id: conversationId,
    sender_id: senderId,
    sender_role: role,
    body: trimmed || null,
    attachment_url: attachment?.url ?? null,
    attachment_type: attachment?.type ?? null,
  });
  if (error) throw error;
}

/** Upload a photo to the private support-attachments bucket and return a signed URL. */
export async function uploadSupportPhoto(
  userId: string,
  conversationId: string,
  file: File,
): Promise<{ url: string; type: string }> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${userId}/${conversationId}/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("support-attachments")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw upErr;
  const { data, error: signErr } = await supabase.storage
    .from("support-attachments")
    .createSignedUrl(path, 60 * 60 * 24 * 7); // 7 days
  if (signErr || !data) throw signErr ?? new Error("No se pudo firmar la URL");
  return { url: data.signedUrl, type: file.type || "image/jpeg" };
}

type SubscribeOpts = {
  onMessage: (m: SupportMessage) => void;
  onTyping?: (who: "client" | "agent", typing: boolean) => void;
  onMessageUpdate?: (m: SupportMessage) => void;
};

/**
 * Suscripción enriquecida: mensajes nuevos + actualizaciones (read receipts) + typing broadcast.
 * Devuelve un unsuscribe y una función para emitir "typing".
 */
export function subscribeRich(
  conversationId: string,
  opts: SubscribeOpts,
): { unsubscribe: () => void; sendTyping: (role: "client" | "agent", typing: boolean) => void } {
  const channel = supabase.channel(`support:${conversationId}`, {
    config: { broadcast: { self: false } },
  });

  channel
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "support_messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => opts.onMessage(payload.new as SupportMessage),
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "support_messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => opts.onMessageUpdate?.(payload.new as SupportMessage),
    )
    .on("broadcast", { event: "typing" }, (payload) => {
      const { role, typing } = (payload.payload ?? {}) as {
        role: "client" | "agent";
        typing: boolean;
      };
      if (role) opts.onTyping?.(role, !!typing);
    })
    .subscribe();

  const sendTyping = (role: "client" | "agent", typing: boolean) => {
    void channel.send({ type: "broadcast", event: "typing", payload: { role, typing } });
  };
  return {
    unsubscribe: () => {
      supabase.removeChannel(channel);
    },
    sendTyping,
  };
}

// Compat: versión simple para clientes que sólo quieren mensajes.
export function subscribeToConversation(
  conversationId: string,
  onMessage: (m: SupportMessage) => void,
) {
  const { unsubscribe } = subscribeRich(conversationId, { onMessage });
  return unsubscribe;
}

/** Marca todos los mensajes de la conversación como leídos por el rol indicado. */
export async function markConversationRead(
  conversationId: string,
  role: "client" | "agent",
) {
  const col = role === "agent" ? "read_by_agent_at" : "read_by_client_at";
  const otherRole = role === "agent" ? "client" : "agent";
  await supabase
    .from("support_messages")
    .update({ [col]: new Date().toISOString() } as any)
    .eq("conversation_id", conversationId)
    .eq("sender_role", otherRole)
    .is(col, null);
}

export async function closeConversation(conversationId: string) {
  const { error } = await supabase
    .from("support_conversations")
    .update({ status: "closed" })
    .eq("id", conversationId);
  if (error) throw error;
}
