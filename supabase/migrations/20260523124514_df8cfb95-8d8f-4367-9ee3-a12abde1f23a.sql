
-- Membership plans: link to Stripe + audience/benefits
ALTER TABLE public.membership_plans
  ADD COLUMN IF NOT EXISTS stripe_price_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_product_id text,
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'cliente' CHECK (audience IN ('cliente','proveedor')),
  ADD COLUMN IF NOT EXISTS included_services_per_month integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS provider_commission_pct numeric,
  ADD COLUMN IF NOT EXISTS tier integer NOT NULL DEFAULT 1;

-- Memberships: extend for Stripe lifecycle
ALTER TABLE public.memberships
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS price_id text,
  ADD COLUMN IF NOT EXISTS current_period_start timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox';

CREATE INDEX IF NOT EXISTS idx_memberships_user_env ON public.memberships(user_id, environment);
CREATE INDEX IF NOT EXISTS idx_memberships_stripe_sub ON public.memberships(stripe_subscription_id);

-- Credits ledger for included services
CREATE TABLE IF NOT EXISTS public.membership_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  credits_total integer NOT NULL DEFAULT 0,
  credits_used integer NOT NULL DEFAULT 0,
  request_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (membership_id, period_start)
);

ALTER TABLE public.membership_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own credits" ON public.membership_credits
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins manage credits" ON public.membership_credits
  FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));

CREATE TRIGGER membership_credits_touch BEFORE UPDATE ON public.membership_credits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Active membership check (used by client UI / pricing engine)
CREATE OR REPLACE FUNCTION public.has_active_membership(_user_id uuid, _env text DEFAULT 'sandbox')
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships
    WHERE user_id = _user_id
      AND environment = _env
      AND (
        (status IN ('active','trialing','past_due') AND (current_period_end IS NULL OR current_period_end > now()))
        OR (status = 'canceled' AND current_period_end > now())
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_active_membership(uuid, text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_membership(uuid, text) TO authenticated;

-- Seed/upsert the 4 plans
INSERT INTO public.membership_plans (key, name, description, price_cents, currency, billing_cycle, audience, included_services_per_month, provider_commission_pct, tier, stripe_price_id, stripe_product_id, benefits, active)
VALUES
  ('cliente_basic','Cliente Basic','Soporte prioritario, tarifas reducidas y emparejamiento más rápido.',9900,'MXN','monthly','cliente',0,NULL,1,'cliente_basic_monthly','cliente_basic',
    '["Soporte prioritario","Tarifas reducidas","Emparejamiento más rápido"]'::jsonb, true),
  ('cliente_premium','Cliente Premium','2 asistencias incluidas/mes, despacho prioritario y descuentos exclusivos.',29900,'MXN','monthly','cliente',2,NULL,2,'cliente_premium_monthly','cliente_premium',
    '["Todo lo de Basic","2 asistencias incluidas/mes","Despacho prioritario","Descuentos exclusivos"]'::jsonb, true),
  ('proveedor_pro','Proveedor Pro','Comisión 10%, mayor visibilidad y soporte prioritario.',49900,'MXN','monthly','proveedor',0,10.0,1,'proveedor_pro_monthly','proveedor_pro',
    '["Comisión reducida al 10%","Mayor visibilidad en el mapa","Soporte prioritario"]'::jsonb, true),
  ('proveedor_elite','Proveedor Elite','Comisión 8%, despacho prioritario, badge Elite y reportes avanzados.',99900,'MXN','monthly','proveedor',0,8.0,2,'proveedor_elite_monthly','proveedor_elite',
    '["Comisión 8%","Despacho prioritario","Badge Elite","Reportes avanzados"]'::jsonb, true)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_cents = EXCLUDED.price_cents,
  currency = EXCLUDED.currency,
  billing_cycle = EXCLUDED.billing_cycle,
  audience = EXCLUDED.audience,
  included_services_per_month = EXCLUDED.included_services_per_month,
  provider_commission_pct = EXCLUDED.provider_commission_pct,
  tier = EXCLUDED.tier,
  stripe_price_id = EXCLUDED.stripe_price_id,
  stripe_product_id = EXCLUDED.stripe_product_id,
  benefits = EXCLUDED.benefits,
  active = true,
  updated_at = now();
