CREATE TABLE public.vehicles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER,
  plates TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own vehicles" ON public.vehicles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own vehicles" ON public.vehicles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own vehicles" ON public.vehicles FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own vehicles" ON public.vehicles FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER vehicles_updated_at BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Ensure only one primary vehicle per user
CREATE OR REPLACE FUNCTION public.ensure_single_primary_vehicle()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.is_primary THEN
    UPDATE public.vehicles SET is_primary = false WHERE user_id = NEW.user_id AND id <> NEW.id AND is_primary = true;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER vehicles_single_primary AFTER INSERT OR UPDATE OF is_primary ON public.vehicles
FOR EACH ROW WHEN (NEW.is_primary = true) EXECUTE FUNCTION public.ensure_single_primary_vehicle();