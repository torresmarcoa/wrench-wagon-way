
-- ============== loyalty_accounts ==============
CREATE TABLE public.loyalty_accounts (
  user_id uuid PRIMARY KEY,
  points_balance integer NOT NULL DEFAULT 0,
  lifetime_points integer NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'bronce',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.loyalty_accounts TO authenticated;
GRANT ALL ON public.loyalty_accounts TO service_role;
ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own loyalty account" ON public.loyalty_accounts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins manage loyalty accounts" ON public.loyalty_accounts
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER loyalty_accounts_touch BEFORE UPDATE ON public.loyalty_accounts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============== loyalty_rewards ==============
CREATE TABLE public.loyalty_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  cost_points integer NOT NULL,
  icon text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.loyalty_rewards TO authenticated;
GRANT ALL ON public.loyalty_rewards TO service_role;
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth read rewards" ON public.loyalty_rewards
  FOR SELECT TO authenticated USING (active = true OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage rewards" ON public.loyalty_rewards
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER loyalty_rewards_touch BEFORE UPDATE ON public.loyalty_rewards
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============== loyalty_transactions ==============
CREATE TABLE public.loyalty_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  delta integer NOT NULL,
  kind text NOT NULL CHECK (kind IN ('earned','redeemed','adjustment')),
  source text,
  request_id uuid,
  reward_id uuid,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX loyalty_transactions_user_idx ON public.loyalty_transactions(user_id, created_at DESC);
GRANT SELECT ON public.loyalty_transactions TO authenticated;
GRANT ALL ON public.loyalty_transactions TO service_role;
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own transactions" ON public.loyalty_transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins manage transactions" ON public.loyalty_transactions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

-- ============== loyalty_redemptions ==============
CREATE TABLE public.loyalty_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reward_id uuid NOT NULL,
  points_spent integer NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','fulfilled','cancelled')),
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.loyalty_redemptions TO authenticated;
GRANT ALL ON public.loyalty_redemptions TO service_role;
ALTER TABLE public.loyalty_redemptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own redemptions" ON public.loyalty_redemptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins manage redemptions" ON public.loyalty_redemptions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER loyalty_redemptions_touch BEFORE UPDATE ON public.loyalty_redemptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============== helpers ==============
CREATE OR REPLACE FUNCTION public.compute_loyalty_tier(_points integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _points >= 1500 THEN 'oro'
    WHEN _points >= 500 THEN 'plata'
    ELSE 'bronce'
  END;
$$;

-- Trigger: after a loyalty transaction inserts, update the account.
CREATE OR REPLACE FUNCTION public.apply_loyalty_transaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_balance integer;
  new_lifetime integer;
BEGIN
  INSERT INTO public.loyalty_accounts(user_id) VALUES (NEW.user_id)
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.loyalty_accounts
    SET points_balance = points_balance + NEW.delta,
        lifetime_points = lifetime_points + GREATEST(NEW.delta, 0),
        updated_at = now()
    WHERE user_id = NEW.user_id
    RETURNING points_balance, lifetime_points INTO new_balance, new_lifetime;

  UPDATE public.loyalty_accounts
    SET tier = public.compute_loyalty_tier(new_lifetime)
    WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER loyalty_tx_apply AFTER INSERT ON public.loyalty_transactions
  FOR EACH ROW EXECUTE FUNCTION public.apply_loyalty_transaction();

-- Trigger on service_requests: award points on completion
CREATE OR REPLACE FUNCTION public.award_points_on_completion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  base_pts integer;
  user_tier text;
  multiplier numeric;
  final_pts integer;
BEGIN
  IF NEW.status = 'completed'::request_status
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
     AND NEW.final_price IS NOT NULL AND NEW.final_price > 0 THEN

    base_pts := floor(NEW.final_price / 10);
    IF base_pts <= 0 THEN
      RETURN NEW;
    END IF;

    SELECT tier INTO user_tier FROM public.loyalty_accounts WHERE user_id = NEW.client_id;
    multiplier := CASE user_tier
      WHEN 'oro' THEN 2.0
      WHEN 'plata' THEN 1.5
      ELSE 1.0
    END;
    final_pts := floor(base_pts * multiplier);

    INSERT INTO public.loyalty_transactions(user_id, delta, kind, source, request_id, description)
    VALUES (NEW.client_id, final_pts, 'earned', NEW.service_type::text, NEW.id,
            'Puntos por servicio completado');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER service_requests_award_points
  AFTER INSERT OR UPDATE OF status ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.award_points_on_completion();

-- ============== seed rewards ==============
INSERT INTO public.loyalty_rewards (key, title, description, cost_points, icon) VALUES
  ('battery_gift', 'Batería de Regalo', 'Batería nueva instalada gratis', 1500, 'battery'),
  ('discount_50',  'Descuento',        '50% en tu próximo servicio',     800,  'percent'),
  ('free_tow',     'Servicio de Grúa Gratis', '1 servicio de grúa sin costo', 1200, 'truck')
ON CONFLICT (key) DO NOTHING;
