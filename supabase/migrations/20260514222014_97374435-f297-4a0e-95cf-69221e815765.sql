-- provider_services: services each provider offers
CREATE TABLE IF NOT EXISTS public.provider_services (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id uuid NOT NULL,
  service_type text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, service_type)
);

ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth read provider services"
  ON public.provider_services FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Provider insert own services"
  ON public.provider_services FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_services.provider_id AND p.user_id = auth.uid()
  ));

CREATE POLICY "Provider update own services"
  ON public.provider_services FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_services.provider_id AND p.user_id = auth.uid()
  ));

CREATE POLICY "Provider delete own services"
  ON public.provider_services FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_services.provider_id AND p.user_id = auth.uid()
  ));

CREATE POLICY "Admin manage provider services"
  ON public.provider_services FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER provider_services_touch
  BEFORE UPDATE ON public.provider_services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- providers: extra operational fields
ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS coverage_radius_km numeric NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS operational_state text NOT NULL DEFAULT 'offline',
  ADD COLUMN IF NOT EXISTS last_location_at timestamptz;