
-- ratings: add direction
ALTER TABLE public.ratings ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'client_to_provider';
ALTER TABLE public.ratings ADD CONSTRAINT ratings_direction_check CHECK (direction IN ('client_to_provider','provider_to_client'));
CREATE UNIQUE INDEX IF NOT EXISTS ratings_request_direction_uidx ON public.ratings(request_id, direction);

-- allow provider to rate the client
CREATE POLICY "Provider create rating"
ON public.ratings FOR INSERT TO authenticated
WITH CHECK (
  direction = 'provider_to_client'
  AND EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.user_id = auth.uid())
);

-- trigger: refresh provider's avg rating
CREATE OR REPLACE FUNCTION public.refresh_provider_rating()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.direction = 'client_to_provider' THEN
    UPDATE public.providers SET
      rating = COALESCE((SELECT AVG(stars)::numeric(3,2) FROM public.ratings WHERE provider_id = NEW.provider_id AND direction='client_to_provider'), 5.0)
    WHERE id = NEW.provider_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_refresh_provider_rating ON public.ratings;
CREATE TRIGGER trg_refresh_provider_rating
AFTER INSERT ON public.ratings
FOR EACH ROW EXECUTE FUNCTION public.refresh_provider_rating();

-- push subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own push subs" ON public.push_subscriptions
FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- notifications (in-app inbox)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own notifications" ON public.notifications
FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "users update own notifications" ON public.notifications
FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "system insert notifications" ON public.notifications
FOR INSERT TO authenticated WITH CHECK (true);

-- realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
