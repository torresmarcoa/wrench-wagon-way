
-- 1) support_conversations: agentes pueden ver y actualizar
DROP POLICY IF EXISTS "Clients view own conversations" ON public.support_conversations;
CREATE POLICY "Clients and staff view conversations"
  ON public.support_conversations FOR SELECT TO authenticated
  USING (
    auth.uid() = client_id
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'agente')
  );

DROP POLICY IF EXISTS "Admins update conversations" ON public.support_conversations;
CREATE POLICY "Staff update conversations"
  ON public.support_conversations FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'agente')
    OR auth.uid() = client_id
  );

-- 2) support_messages: agentes ven todo y pueden enviar como agent/system
DROP POLICY IF EXISTS "View messages of accessible conversations" ON public.support_messages;
CREATE POLICY "View messages of accessible conversations"
  ON public.support_messages FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'agente')
    OR EXISTS (
      SELECT 1 FROM public.support_conversations c
      WHERE c.id = support_messages.conversation_id AND c.client_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Clients send own messages" ON public.support_messages;
CREATE POLICY "Send messages by role"
  ON public.support_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND (
      (sender_role = 'client' AND EXISTS (
        SELECT 1 FROM public.support_conversations c
        WHERE c.id = support_messages.conversation_id AND c.client_id = auth.uid()
      ))
      OR (sender_role IN ('agent','system')
          AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'agente')))
    )
  );

DROP POLICY IF EXISTS "Update read receipts" ON public.support_messages;
CREATE POLICY "Update read receipts"
  ON public.support_messages FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'agente')
    OR EXISTS (
      SELECT 1 FROM public.support_conversations c
      WHERE c.id = support_messages.conversation_id AND c.client_id = auth.uid()
    )
  );

-- 3) Storage bucket support-attachments: agentes con acceso completo
DROP POLICY IF EXISTS "support attachments admin read" ON storage.objects;
DROP POLICY IF EXISTS "support attachments staff read" ON storage.objects;
CREATE POLICY "support attachments staff read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'support-attachments' AND (
      public.has_role(auth.uid(),'admin')
      OR public.has_role(auth.uid(),'agente')
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "support attachments client upload" ON storage.objects;
CREATE POLICY "support attachments upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'support-attachments' AND (
      public.has_role(auth.uid(),'admin')
      OR public.has_role(auth.uid(),'agente')
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "support attachments client delete" ON storage.objects;
CREATE POLICY "support attachments delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'support-attachments' AND (
      public.has_role(auth.uid(),'admin')
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

-- 4) Helper: buscar user_id por email (solo admins)
CREATE OR REPLACE FUNCTION public.find_user_id_by_email(_email text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1;
  RETURN uid;
END;
$$;

REVOKE ALL ON FUNCTION public.find_user_id_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_user_id_by_email(text) TO authenticated;
