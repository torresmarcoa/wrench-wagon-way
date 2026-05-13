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
) {
  const trimmed = body.trim();
  if (!trimmed) return;
  const { error } = await supabase.from("support_messages").insert({
    conversation_id: conversationId,
    sender_id: senderId,
    sender_role: role,
    body: trimmed,
  });
  if (error) throw error;
}

export function subscribeToConversation(
  conversationId: string,
  onMessage: (m: SupportMessage) => void,
) {
  const channel = supabase
    .channel(`support:${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "support_messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => onMessage(payload.new as SupportMessage),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export async function closeConversation(conversationId: string) {
  const { error } = await supabase
    .from("support_conversations")
    .update({ status: "closed" })
    .eq("id", conversationId);
  if (error) throw error;
}
