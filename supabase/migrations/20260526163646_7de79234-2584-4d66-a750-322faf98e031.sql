
-- 1. discount_rules: restrict reads to admins/finance (was open to all authenticated)
DROP POLICY IF EXISTS "Auth read discounts" ON public.discount_rules;
CREATE POLICY "Admins read discounts"
ON public.discount_rules
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
  OR public.has_role(auth.uid(), 'finance'::app_role)
);

-- 2. ratings: replace open read with scoped policy
DROP POLICY IF EXISTS "Auth read ratings" ON public.ratings;
CREATE POLICY "Participants read ratings"
ON public.ratings
FOR SELECT
TO authenticated
USING (
  auth.uid() = client_id
  OR EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = ratings.provider_id AND p.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

-- 3. support-attachments: add UPDATE policy scoped to owner / staff
CREATE POLICY "Owners and staff update support attachments"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'support-attachments'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'agente'::app_role)
  )
)
WITH CHECK (
  bucket_id = 'support-attachments'
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'agente'::app_role)
  )
);
