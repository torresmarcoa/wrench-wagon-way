
-- 1) Evidence: scope all policies to authenticated only (not public role)
DROP POLICY IF EXISTS "Admin manage evidence" ON public.evidence;
DROP POLICY IF EXISTS "Providers view assigned evidence" ON public.evidence;
DROP POLICY IF EXISTS "Users delete own evidence" ON public.evidence;
DROP POLICY IF EXISTS "Users insert own evidence" ON public.evidence;
DROP POLICY IF EXISTS "Users update own evidence" ON public.evidence;
DROP POLICY IF EXISTS "Users view own evidence" ON public.evidence;

CREATE POLICY "Admin manage evidence" ON public.evidence
  AS PERMISSIVE FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Providers view assigned evidence" ON public.evidence
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    request_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM service_requests sr
      JOIN providers p ON p.id = sr.provider_id
      WHERE sr.id = evidence.request_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users view own evidence" ON public.evidence
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own evidence" ON public.evidence
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own evidence" ON public.evidence
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own evidence" ON public.evidence
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 2) Prevent privilege escalation: users may only self-assign 'cliente'
DROP POLICY IF EXISTS "Users self-assign cliente or proveedor on signup" ON public.user_roles;
CREATE POLICY "Users self-assign cliente on signup" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND role = 'cliente'::app_role);

-- 3) Signup trigger: always assign 'cliente'; never trust client-supplied role.
--    'proveedor' role will be granted by trigger only after admin approval.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'phone');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'cliente'::app_role)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- 4) Grant 'proveedor' role automatically when a provider becomes approved.
CREATE OR REPLACE FUNCTION public.grant_proveedor_role_on_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved'::provider_status
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.user_id, 'proveedor'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_grant_proveedor_role_on_approval ON public.providers;
CREATE TRIGGER trg_grant_proveedor_role_on_approval
AFTER INSERT OR UPDATE OF status ON public.providers
FOR EACH ROW EXECUTE FUNCTION public.grant_proveedor_role_on_approval();

-- Backfill: existing approved providers without role
INSERT INTO public.user_roles (user_id, role)
SELECT p.user_id, 'proveedor'::app_role
FROM public.providers p
WHERE p.status = 'approved'::provider_status
ON CONFLICT (user_id, role) DO NOTHING;

-- 5) SECURITY DEFINER function exposed to authenticated: restrict to admins
CREATE OR REPLACE FUNCTION public.find_user_id_by_email(_email text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  uid uuid;
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO uid FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1;
  RETURN uid;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.find_user_id_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_user_id_by_email(text) TO authenticated;

-- 6) Restrict realtime broadcast/presence subscriptions to authenticated users
--    (prevents anonymous users from joining any topic).
ALTER TABLE IF EXISTS realtime.messages ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Authenticated can use realtime'
      AND polrelid = 'realtime.messages'::regclass
  ) THEN
    CREATE POLICY "Authenticated can use realtime" ON realtime.messages
      FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Authenticated can write realtime" ON realtime.messages
      FOR INSERT TO authenticated WITH CHECK (true);
  END IF;
END $$;
