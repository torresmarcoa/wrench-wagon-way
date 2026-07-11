
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ine_url text;

DROP POLICY IF EXISTS "client_docs_owner_all" ON storage.objects;
CREATE POLICY "client_docs_owner_all" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'client-docs' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'client-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "client_docs_admin_read" ON storage.objects;
CREATE POLICY "client_docs_admin_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'client-docs' AND public.has_role(auth.uid(),'admin'::app_role));

-- Allow assigned provider to read client's INE file (path: <client_id>/...)
DROP POLICY IF EXISTS "client_docs_assigned_provider_read" ON storage.objects;
CREATE POLICY "client_docs_assigned_provider_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'client-docs'
    AND EXISTS (
      SELECT 1
      FROM public.service_requests sr
      JOIN public.providers p ON p.id = sr.provider_id
      WHERE p.user_id = auth.uid()
        AND sr.client_id::text = (storage.foldername(storage.objects.name))[1]
        AND sr.status IN ('accepted'::request_status,'enroute'::request_status,'arrived'::request_status,'in_progress'::request_status)
    )
  );

CREATE OR REPLACE FUNCTION public.get_request_client_info(_request_id uuid)
RETURNS TABLE(client_id uuid, full_name text, phone text, ine_url text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _client uuid;
  _provider_user uuid;
BEGIN
  SELECT sr.client_id, p.user_id
    INTO _client, _provider_user
    FROM public.service_requests sr
    LEFT JOIN public.providers p ON p.id = sr.provider_id
    WHERE sr.id = _request_id;

  IF _client IS NULL THEN
    RAISE EXCEPTION 'request not found' USING ERRCODE='P0002';
  END IF;

  IF NOT (auth.uid() = _provider_user OR public.has_role(auth.uid(),'admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
    SELECT pr.id, pr.full_name, pr.phone, pr.ine_url
      FROM public.profiles pr WHERE pr.id = _client;
END $$;

GRANT EXECUTE ON FUNCTION public.get_request_client_info(uuid) TO authenticated;
