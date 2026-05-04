
-- Roles enum and table
CREATE TYPE public.app_role AS ENUM ('cliente', 'proveedor', 'admin');
CREATE TYPE public.provider_type AS ENUM ('librador', 'grua', 'ambulancia', 'mecanico', 'taller');
CREATE TYPE public.provider_status AS ENUM ('pending', 'approved', 'suspended', 'rejected');
CREATE TYPE public.request_status AS ENUM ('pending', 'matched', 'accepted', 'enroute', 'arrived', 'in_progress', 'completed', 'cancelled');
CREATE TYPE public.payment_method AS ENUM ('card', 'mutualidad');
CREATE TYPE public.cert_status AS ENUM ('active', 'suspended', 'cancelled');

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- User roles (separate table to avoid privilege escalation)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

-- Mutualidades (B2B)
CREATE TABLE public.mutualidades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_email TEXT,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Certificates (user belongs to a mutualidad with coverage status)
CREATE TABLE public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mutualidad_id UUID NOT NULL REFERENCES public.mutualidades(id) ON DELETE CASCADE,
  certificate_number TEXT NOT NULL,
  status cert_status NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, mutualidad_id)
);

-- Providers
CREATE TABLE public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  type provider_type NOT NULL,
  status provider_status NOT NULL DEFAULT 'pending',
  rating NUMERIC(3,2) DEFAULT 5.0,
  total_jobs INTEGER NOT NULL DEFAULT 0,
  base_fee NUMERIC(10,2) DEFAULT 0,
  per_km_fee NUMERIC(10,2) DEFAULT 0,
  current_lat DOUBLE PRECISION,
  current_lng DOUBLE PRECISION,
  is_online BOOLEAN NOT NULL DEFAULT false,
  license_url TEXT,
  ine_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Service requests
CREATE TABLE public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES public.providers(id) ON DELETE SET NULL,
  service_type provider_type NOT NULL,
  status request_status NOT NULL DEFAULT 'pending',
  origin_lat DOUBLE PRECISION NOT NULL,
  origin_lng DOUBLE PRECISION NOT NULL,
  origin_address TEXT,
  destination_lat DOUBLE PRECISION,
  destination_lng DOUBLE PRECISION,
  destination_address TEXT,
  estimated_distance_km NUMERIC(10,2),
  quoted_price NUMERIC(10,2),
  final_price NUMERIC(10,2),
  payment_method payment_method NOT NULL DEFAULT 'card',
  certificate_id UUID REFERENCES public.certificates(id),
  notes TEXT,
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancelled_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_requests_status ON public.service_requests(status);
CREATE INDEX idx_requests_client ON public.service_requests(client_id);
CREATE INDEX idx_requests_provider ON public.service_requests(provider_id);

-- Ratings
CREATE TABLE public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES public.service_requests(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mutualidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- user_roles policies
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users self-assign cliente or proveedor on signup" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND role IN ('cliente','proveedor'));

-- Mutualidades: readable by all authenticated, manageable by admin
CREATE POLICY "Auth read mutualidades" ON public.mutualidades FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin manage mutualidades" ON public.mutualidades FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Certificates
CREATE POLICY "Users view own certs" ON public.certificates FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own certs" ON public.certificates FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admin manage certs" ON public.certificates FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Providers
CREATE POLICY "Auth read approved providers" ON public.providers FOR SELECT TO authenticated USING (status = 'approved' OR auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Provider insert own" ON public.providers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Provider update own" ON public.providers FOR UPDATE TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin manage providers" ON public.providers FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Service requests
CREATE POLICY "Client view own requests" ON public.service_requests FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.has_role(auth.uid(),'admin')
    OR EXISTS (SELECT 1 FROM public.providers p WHERE p.id = service_requests.provider_id AND p.user_id = auth.uid())
    OR (status = 'pending' AND public.has_role(auth.uid(),'proveedor')));
CREATE POLICY "Client create requests" ON public.service_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = client_id);
CREATE POLICY "Client cancel own" ON public.service_requests FOR UPDATE TO authenticated USING (auth.uid() = client_id);
CREATE POLICY "Provider update assigned" ON public.service_requests FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = service_requests.provider_id AND p.user_id = auth.uid())
    OR (status = 'pending' AND public.has_role(auth.uid(),'proveedor')));
CREATE POLICY "Admin manage requests" ON public.service_requests FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Ratings
CREATE POLICY "Client create rating" ON public.ratings FOR INSERT TO authenticated WITH CHECK (auth.uid() = client_id);
CREATE POLICY "Auth read ratings" ON public.ratings FOR SELECT TO authenticated USING (true);

-- Trigger: auto-create profile + default role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'phone');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'cliente'));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at triggers
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_providers_updated BEFORE UPDATE ON public.providers FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_requests_updated BEFORE UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.providers;

-- Seed mutualidades
INSERT INTO public.mutualidades (name, contact_email, billing_cycle) VALUES
  ('Mutualidad del Centro', 'contacto@mutcentro.mx', 'monthly'),
  ('Asociación Vial Norte', 'admin@avnorte.mx', 'biweekly'),
  ('Cobertura Total MX', 'soporte@cobertotal.mx', 'weekly');
