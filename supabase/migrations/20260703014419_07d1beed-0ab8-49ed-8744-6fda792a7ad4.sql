-- Audit log table for sensitive changes (roles, payments)
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  table_name text NOT NULL,
  record_id text,
  target_user_id uuid,
  old_data jsonb,
  new_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Only admins can read audit log
CREATE POLICY "Admins can read audit log"
  ON public.audit_log FOR SELECT
  TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_audit_log_target_user ON public.audit_log(target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_table ON public.audit_log(table_name, created_at DESC);

-- ============================================================
-- Validation + audit trigger for user_roles
-- ============================================================
CREATE OR REPLACE FUNCTION public.audit_user_roles_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
  is_admin boolean := false;
BEGIN
  IF actor IS NOT NULL THEN
    SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = actor AND role = 'admin'::app_role)
      INTO is_admin;
  END IF;

  -- Validation: prevent privilege escalation to admin/agente unless the actor is admin
  IF TG_OP IN ('INSERT','UPDATE') THEN
    IF NEW.role IN ('admin'::app_role, 'agente'::app_role) AND NOT is_admin
       AND actor IS NOT NULL THEN
      -- allow the trigger `grant_proveedor_role_on_approval` (runs as definer, no auth.uid) to bypass
      RAISE EXCEPTION 'privilege escalation blocked: only admins can assign role %', NEW.role
        USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.audit_log(actor_id, action, table_name, record_id, target_user_id, old_data, new_data)
  VALUES (
    actor,
    TG_OP,
    'user_roles',
    COALESCE(NEW.id::text, OLD.id::text),
    COALESCE(NEW.user_id, OLD.user_id),
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_user_roles ON public.user_roles;
CREATE TRIGGER trg_audit_user_roles
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_user_roles_changes();

-- ============================================================
-- Audit trigger for payment_methods (insert/update/delete)
-- Logs metadata only, never full PANs or tokens
-- ============================================================
CREATE OR REPLACE FUNCTION public.audit_payment_methods_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  redacted_new jsonb;
  redacted_old jsonb;
BEGIN
  IF TG_OP IN ('INSERT','UPDATE') THEN
    redacted_new := jsonb_build_object(
      'id', NEW.id,
      'brand', NEW.brand,
      'last4', NEW.last4,
      'is_default', NEW.is_default,
      'environment', NEW.environment
    );
  END IF;
  IF TG_OP IN ('UPDATE','DELETE') THEN
    redacted_old := jsonb_build_object(
      'id', OLD.id,
      'brand', OLD.brand,
      'last4', OLD.last4,
      'is_default', OLD.is_default,
      'environment', OLD.environment
    );
  END IF;

  INSERT INTO public.audit_log(actor_id, action, table_name, record_id, target_user_id, old_data, new_data)
  VALUES (
    auth.uid(),
    TG_OP,
    'payment_methods',
    COALESCE(NEW.id::text, OLD.id::text),
    COALESCE(NEW.user_id, OLD.user_id),
    redacted_old,
    redacted_new
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_payment_methods ON public.payment_methods;
CREATE TRIGGER trg_audit_payment_methods
  AFTER INSERT OR UPDATE OR DELETE ON public.payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.audit_payment_methods_changes();

-- ============================================================
-- Audit trigger for payments (status/amount changes)
-- ============================================================
CREATE OR REPLACE FUNCTION public.audit_payments_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Validation: prevent negative amounts on insert/update
  IF TG_OP IN ('INSERT','UPDATE') THEN
    IF NEW.amount_cents IS NOT NULL AND NEW.amount_cents < 0 THEN
      RAISE EXCEPTION 'payments.amount_cents cannot be negative';
    END IF;
  END IF;

  INSERT INTO public.audit_log(actor_id, action, table_name, record_id, target_user_id, old_data, new_data)
  VALUES (
    auth.uid(),
    TG_OP,
    'payments',
    COALESCE(NEW.id::text, OLD.id::text),
    COALESCE(NEW.client_id, OLD.client_id),
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN
      jsonb_build_object('status', OLD.status, 'amount_cents', OLD.amount_cents, 'currency', OLD.currency)
    END,
    CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN
      jsonb_build_object('status', NEW.status, 'amount_cents', NEW.amount_cents, 'currency', NEW.currency)
    END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_payments ON public.payments;
CREATE TRIGGER trg_audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.audit_payments_changes();

-- Lock down helper execution
REVOKE EXECUTE ON FUNCTION public.audit_user_roles_changes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_payment_methods_changes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_payments_changes() FROM PUBLIC, anon, authenticated;
