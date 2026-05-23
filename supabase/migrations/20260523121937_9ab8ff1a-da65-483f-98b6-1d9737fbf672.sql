
DROP POLICY IF EXISTS "Auth read approved providers" ON public.providers;

CREATE POLICY "Owner read own provider" ON public.providers
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins read providers" ON public.providers
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved providers visible to peers" ON public.providers
  FOR SELECT TO authenticated
  USING (
    status = 'approved'::provider_status
    AND EXISTS (
      SELECT 1 FROM public.providers self
      WHERE self.user_id = auth.uid() AND self.status = 'approved'::provider_status
    )
  );

CREATE POLICY "Clients read assigned provider" ON public.providers
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.provider_id = providers.id
        AND sr.client_id = auth.uid()
        AND sr.status NOT IN ('cancelled'::request_status, 'completed'::request_status)
    )
  );
