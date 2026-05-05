CREATE OR REPLACE FUNCTION public.ensure_single_primary_vehicle()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NEW.is_primary THEN
    UPDATE public.vehicles SET is_primary = false WHERE user_id = NEW.user_id AND id <> NEW.id AND is_primary = true;
  END IF;
  RETURN NEW;
END $$;