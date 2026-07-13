
-- 1) profiles: add WITH CHECK and column-level guard trigger
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.guard_profiles_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'cannot change profile id' USING ERRCODE = '42501';
  END IF;
  IF NEW.client_type IS DISTINCT FROM OLD.client_type THEN
    RAISE EXCEPTION 'client_type is admin-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id THEN
    RAISE EXCEPTION 'stripe_customer_id is admin-managed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_profiles_update ON public.profiles;
CREATE TRIGGER trg_guard_profiles_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profiles_update();

-- 2) providers: add WITH CHECK and column-level guard trigger
DROP POLICY IF EXISTS "Provider update own" ON public.providers;
CREATE POLICY "Provider update own" ON public.providers
  FOR UPDATE TO authenticated
  USING ((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK ((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.guard_providers_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'cannot reassign provider owner' USING ERRCODE = '42501';
  END IF;
  IF NEW.commission_pct IS DISTINCT FROM OLD.commission_pct THEN
    RAISE EXCEPTION 'commission_pct is admin-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.rating IS DISTINCT FROM OLD.rating THEN
    RAISE EXCEPTION 'rating is system-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'status is admin-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.total_jobs IS DISTINCT FROM OLD.total_jobs THEN
    RAISE EXCEPTION 'total_jobs is system-managed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_providers_update ON public.providers;
CREATE TRIGGER trg_guard_providers_update
  BEFORE UPDATE ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.guard_providers_update();

-- 3) service_requests: add WITH CHECK and column-level guard trigger
DROP POLICY IF EXISTS "Client cancel own" ON public.service_requests;
CREATE POLICY "Client cancel own" ON public.service_requests
  FOR UPDATE TO authenticated
  USING (auth.uid() = client_id)
  WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "Provider update assigned" ON public.service_requests;
CREATE POLICY "Provider update assigned" ON public.service_requests
  FOR UPDATE TO authenticated
  USING (
    private.provider_owns_provider_id(provider_id, auth.uid())
    OR (status = 'pending'::request_status AND private.user_has_approved_provider(auth.uid()))
  )
  WITH CHECK (
    private.provider_owns_provider_id(provider_id, auth.uid())
    OR (status = 'pending'::request_status AND private.user_has_approved_provider(auth.uid()))
  );

CREATE OR REPLACE FUNCTION public.guard_service_requests_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := public.has_role(uid, 'admin'::app_role);
  is_client boolean := (uid = OLD.client_id);
BEGIN
  IF is_admin THEN
    RETURN NEW;
  END IF;

  -- No one but admin may change ownership or pricing
  IF NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    RAISE EXCEPTION 'cannot change client_id' USING ERRCODE = '42501';
  END IF;
  IF NEW.quoted_price IS DISTINCT FROM OLD.quoted_price THEN
    RAISE EXCEPTION 'quoted_price is admin-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.final_price IS DISTINCT FROM OLD.final_price THEN
    RAISE EXCEPTION 'final_price is admin-managed' USING ERRCODE = '42501';
  END IF;
  IF NEW.payment_id IS DISTINCT FROM OLD.payment_id THEN
    RAISE EXCEPTION 'payment_id is system-managed' USING ERRCODE = '42501';
  END IF;

  IF is_client THEN
    -- Clients may only cancel their own request (status -> cancelled) and set cancellation fields
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'cancelled'::request_status THEN
      RAISE EXCEPTION 'clients may only cancel their request' USING ERRCODE = '42501';
    END IF;
    IF NEW.provider_id IS DISTINCT FROM OLD.provider_id THEN
      RAISE EXCEPTION 'clients cannot reassign provider' USING ERRCODE = '42501';
    END IF;
  ELSE
    -- Provider path: cannot claim someone else's request except moving pending -> accepted by assigning self
    IF NEW.provider_id IS DISTINCT FROM OLD.provider_id
       AND OLD.provider_id IS NOT NULL THEN
      RAISE EXCEPTION 'cannot reassign provider once set' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_service_requests_update ON public.service_requests;
CREATE TRIGGER trg_guard_service_requests_update
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_service_requests_update();

-- 4) Lock down SECURITY DEFINER function EXECUTE privileges
-- Trigger-only definer functions: no direct callers needed
REVOKE ALL ON FUNCTION public.apply_loyalty_transaction() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_points_on_completion() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_user_roles_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_payment_methods_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_payments_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bump_support_conversation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_proveedor_role_on_approval() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_provider_status_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_profiles_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_providers_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_service_requests_update() FROM PUBLIC, anon, authenticated;

-- RPCs that must remain callable by signed-in users
REVOKE ALL ON FUNCTION public.find_user_id_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_user_id_by_email(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_request_client_info(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_request_client_info(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.has_active_membership(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_membership(uuid, text) TO authenticated;
