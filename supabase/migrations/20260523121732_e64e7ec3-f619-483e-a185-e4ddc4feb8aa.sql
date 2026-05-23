
-- Tighten service_requests: require an APPROVED providers row, not just the role.
DROP POLICY IF EXISTS "Client view own requests" ON public.service_requests;
DROP POLICY IF EXISTS "Provider update assigned" ON public.service_requests;

CREATE POLICY "Client view own requests" ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    auth.uid() = client_id
    OR has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM providers p
      WHERE p.id = service_requests.provider_id AND p.user_id = auth.uid()
    )
    OR (
      status = 'pending'::request_status
      AND EXISTS (
        SELECT 1 FROM providers p
        WHERE p.user_id = auth.uid() AND p.status = 'approved'::provider_status
      )
    )
  );

CREATE POLICY "Provider update assigned" ON public.service_requests
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM providers p
      WHERE p.id = service_requests.provider_id AND p.user_id = auth.uid()
    )
    OR (
      status = 'pending'::request_status
      AND EXISTS (
        SELECT 1 FROM providers p
        WHERE p.user_id = auth.uid() AND p.status = 'approved'::provider_status
      )
    )
  );

-- Restore provider self-signup flow: handle_new_user respects role metadata,
-- but the new service_requests RLS makes this safe (still blocked until approval).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'phone');

  requested_role := COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'cliente'::app_role);
  -- Only 'cliente' or 'proveedor' are allowed at signup; everything else falls back to cliente.
  IF requested_role NOT IN ('cliente'::app_role, 'proveedor'::app_role) THEN
    requested_role := 'cliente'::app_role;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, requested_role)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
