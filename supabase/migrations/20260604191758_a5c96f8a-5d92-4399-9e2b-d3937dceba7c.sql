
CREATE TABLE public.policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  policy_number text NOT NULL UNIQUE,
  plan_type text NOT NULL CHECK (plan_type IN ('semestral','anual')),
  vehicle_type text NOT NULL,
  holder_name text NOT NULL,
  holder_email text NOT NULL,
  holder_phone text,
  holder_address text,
  ine_front_path text,
  ine_back_path text,
  circulation_card_path text,
  amount_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','cancelled')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.policies TO authenticated;
GRANT ALL ON public.policies TO service_role;

ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own policies" ON public.policies
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users insert own policies" ON public.policies
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own policies" ON public.policies
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins manage policies" ON public.policies
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

CREATE INDEX policies_user_id_idx ON public.policies(user_id);

-- Storage policies for policy-docs bucket: files keyed by `${user_id}/...`
CREATE POLICY "Users upload own policy docs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'policy-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users read own policy docs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'policy-docs' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR private.has_role(auth.uid(), 'admin'::public.app_role)
  ));

CREATE POLICY "Users update own policy docs"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'policy-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users delete own policy docs"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'policy-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
