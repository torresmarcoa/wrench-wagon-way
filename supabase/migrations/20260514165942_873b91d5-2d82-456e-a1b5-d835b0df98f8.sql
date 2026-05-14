
-- client_type enum
DO $$ BEGIN
  CREATE TYPE public.client_type AS ENUM ('persona_fisica', 'persona_moral');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS client_type public.client_type NOT NULL DEFAULT 'persona_fisica',
  ADD COLUMN IF NOT EXISTS stripe_customer_id text;

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS commission_pct numeric(5,2) NOT NULL DEFAULT 15.0;

CREATE TABLE IF NOT EXISTS public.pricing_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_key text NOT NULL UNIQUE,
  description text,
  base_price_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'MXN',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pricing_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth read pricing" ON public.pricing_config FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage pricing" ON public.pricing_config FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE TRIGGER trg_pricing_config_updated BEFORE UPDATE ON public.pricing_config
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.pricing_config (service_key, description, base_price_cents) VALUES
  ('librador_crucero', 'Librador en crucero', 120000),
  ('grua_basica', 'Servicio básico de grúa', 150000),
  ('ambulancia_basica', 'Traslado básico de ambulancia', 200000)
ON CONFLICT (service_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.discount_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  applies_to text NOT NULL CHECK (applies_to IN ('client_type','cancellation','promo')),
  client_type public.client_type,
  discount_pct numeric(5,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.discount_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth read discounts" ON public.discount_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage discounts" ON public.discount_rules FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE TRIGGER trg_discount_rules_updated BEFORE UPDATE ON public.discount_rules
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.provider_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL,
  commission_pct numeric(5,2) NOT NULL,
  note text,
  effective_from timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.provider_commissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read commissions" ON public.provider_commissions FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE POLICY "Admins manage commissions" ON public.provider_commissions FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  provider_id uuid,
  request_id uuid,
  service_key text NOT NULL,
  client_type public.client_type NOT NULL,
  total_amount_cents integer NOT NULL,
  discount_cents integer NOT NULL DEFAULT 0,
  commission_pct numeric(5,2) NOT NULL DEFAULT 15.0,
  commission_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'MXN',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','authorized','partially_captured','captured','failed','refunded','canceled')),
  stripe_customer_id text,
  environment text NOT NULL DEFAULT 'sandbox',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_client ON public.payments(client_id);
CREATE INDEX IF NOT EXISTS idx_payments_request ON public.payments(request_id);
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Client view own payments" ON public.payments FOR SELECT TO authenticated
  USING (auth.uid() = client_id);
CREATE POLICY "Provider view assigned payments" ON public.payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM providers p WHERE p.id = payments.provider_id AND p.user_id = auth.uid()));
CREATE POLICY "Admins manage payments" ON public.payments FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.payment_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  stage_number integer NOT NULL,
  stage_label text NOT NULL,
  amount_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','succeeded','failed','refunded','skipped')),
  stripe_payment_intent_id text,
  trigger_event text,
  captured_at timestamptz,
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, stage_number)
);
CREATE INDEX IF NOT EXISTS idx_payment_stages_payment ON public.payment_stages(payment_id);
ALTER TABLE public.payment_stages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Client view own stages" ON public.payment_stages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM payments p WHERE p.id = payment_stages.payment_id AND p.client_id = auth.uid()));
CREATE POLICY "Provider view assigned stages" ON public.payment_stages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM payments p JOIN providers pr ON pr.id = p.provider_id
    WHERE p.id = payment_stages.payment_id AND pr.user_id = auth.uid()
  ));
CREATE POLICY "Admins manage stages" ON public.payment_stages FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE TRIGGER trg_payment_stages_updated BEFORE UPDATE ON public.payment_stages
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  stripe_customer_id text NOT NULL,
  stripe_payment_method_id text NOT NULL,
  brand text,
  last4 text,
  exp_month integer,
  exp_year integer,
  is_default boolean NOT NULL DEFAULT true,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, stripe_payment_method_id)
);
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own payment methods" ON public.payment_methods FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users delete own payment methods" ON public.payment_methods FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS payment_id uuid REFERENCES public.payments(id);
