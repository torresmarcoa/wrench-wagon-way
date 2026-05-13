-- Harden SECURITY DEFINER and helper functions: revoke from public/anon, grant minimally.

-- has_role: used by RLS policies; only needs to be callable by authenticated users.
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

-- handle_new_user: trigger function on auth.users; should NOT be callable by clients directly.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;

-- touch_updated_at: trigger function; clients should not invoke directly.
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM anon;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM authenticated;

-- ensure_single_primary_vehicle: trigger function; lock down direct invocation.
REVOKE ALL ON FUNCTION public.ensure_single_primary_vehicle() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ensure_single_primary_vehicle() FROM anon;
REVOKE ALL ON FUNCTION public.ensure_single_primary_vehicle() FROM authenticated;

-- refresh_provider_rating: trigger function; lock down direct invocation.
REVOKE ALL ON FUNCTION public.refresh_provider_rating() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.refresh_provider_rating() FROM anon;
REVOKE ALL ON FUNCTION public.refresh_provider_rating() FROM authenticated;