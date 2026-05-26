-- Fix RLS helpers after direct EXECUTE revocation broke policy evaluation.
-- Keep helpers narrow: authenticated users can only evaluate predicates for auth.uid().

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role = _role
    );
$function$;

CREATE OR REPLACE FUNCTION public.user_has_approved_provider(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.providers
      WHERE user_id = _user_id
        AND status = 'approved'::public.provider_status
    );
$function$;

CREATE OR REPLACE FUNCTION public.provider_owns_provider_id(_provider_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.providers
      WHERE id = _provider_id
        AND user_id = _user_id
    );
$function$;

CREATE OR REPLACE FUNCTION public.client_has_active_request_with_provider(_provider_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.service_requests
      WHERE provider_id = _provider_id
        AND client_id = _user_id
        AND status <> ALL (ARRAY['cancelled'::public.request_status, 'completed'::public.request_status])
    );
$function$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_approved_provider(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.provider_owns_provider_id(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.client_has_active_request_with_provider(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.user_has_approved_provider(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.provider_owns_provider_id(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.client_has_active_request_with_provider(uuid, uuid) FROM anon, PUBLIC;

DROP POLICY IF EXISTS "Approved providers visible to peers" ON public.providers;
CREATE POLICY "Approved providers visible to peers"
ON public.providers
FOR SELECT
TO authenticated
USING (status = 'approved'::public.provider_status AND public.user_has_approved_provider(auth.uid()));

DROP POLICY IF EXISTS "Clients read assigned provider" ON public.providers;
CREATE POLICY "Clients read assigned provider"
ON public.providers
FOR SELECT
TO authenticated
USING (public.client_has_active_request_with_provider(id, auth.uid()));

DROP POLICY IF EXISTS "Client view own requests" ON public.service_requests;
CREATE POLICY "Client view own requests"
ON public.service_requests
FOR SELECT
TO authenticated
USING (
  auth.uid() = client_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.provider_owns_provider_id(provider_id, auth.uid())
  OR (status = 'pending'::public.request_status AND public.user_has_approved_provider(auth.uid()))
);

DROP POLICY IF EXISTS "Provider update assigned" ON public.service_requests;
CREATE POLICY "Provider update assigned"
ON public.service_requests
FOR UPDATE
TO authenticated
USING (
  public.provider_owns_provider_id(provider_id, auth.uid())
  OR (status = 'pending'::public.request_status AND public.user_has_approved_provider(auth.uid()))
);
