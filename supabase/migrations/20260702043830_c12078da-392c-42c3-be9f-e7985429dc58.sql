
-- 1. Tighten support-attachments staff SELECT so agents cannot read evidence/* via folder-owner match.
DROP POLICY IF EXISTS "support attachments staff read" ON storage.objects;
CREATE POLICY "support attachments staff read"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'support-attachments'
  AND (storage.foldername(name))[1] <> 'evidence'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'agente'::app_role)
    OR (auth.uid())::text = (storage.foldername(name))[1]
  )
);

-- Same tightening for staff DELETE on support-attachments (evidence has its own owner-scoped delete policy).
DROP POLICY IF EXISTS "support attachments delete" ON storage.objects;
CREATE POLICY "support attachments delete"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'support-attachments'
  AND (storage.foldername(name))[1] <> 'evidence'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR (auth.uid())::text = (storage.foldername(name))[1]
  )
);

-- Admin read policy specifically for evidence files (joins evidence table for request assignment could be added later).
CREATE POLICY "Admins read evidence files"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'support-attachments'
  AND (storage.foldername(name))[1] = 'evidence'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

-- 2. Payment methods: allow owner INSERT via RLS.
CREATE POLICY "Users insert own payment methods"
ON public.payment_methods FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 3. Standardize policy-docs admin read on public.has_role.
DROP POLICY IF EXISTS "Users read own policy docs" ON storage.objects;
CREATE POLICY "Users read own policy docs"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'policy-docs'
  AND (
    (storage.foldername(name))[1] = (auth.uid())::text
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);

-- 4. Allow owners to remove their own 'cliente' role (mirrors the self-assign INSERT scope).
CREATE POLICY "Users can remove own cliente role"
ON public.user_roles FOR DELETE
TO authenticated
USING (auth.uid() = user_id AND role = 'cliente'::app_role);
