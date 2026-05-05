DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id FROM auth.users WHERE email = 'test@libra.app';

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id, 'authenticated', 'authenticated',
      'test@libra.app',
      crypt('Test1234!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test User","role":"admin"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), v_user_id, v_user_id::text, format('{"sub":"%s","email":"%s"}', v_user_id, 'test@libra.app')::jsonb, 'email', now(), now(), now());
  ELSE
    UPDATE auth.users SET encrypted_password = crypt('Test1234!', gen_salt('bf')), email_confirmed_at = COALESCE(email_confirmed_at, now()) WHERE id = v_user_id;
  END IF;

  INSERT INTO public.profiles (id, full_name, phone) VALUES (v_user_id, 'Test User', NULL)
    ON CONFLICT (id) DO UPDATE SET full_name = 'Test User';

  -- Grant all three roles so the user can simulate cliente/proveedor/admin
  INSERT INTO public.user_roles (user_id, role) VALUES (v_user_id, 'admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_user_id, 'cliente') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_user_id, 'proveedor') ON CONFLICT DO NOTHING;
END $$;

-- Ensure user_roles allows multiple roles per user (uniqueness on pair)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'user_roles_user_role_uniq') THEN
    CREATE UNIQUE INDEX user_roles_user_role_uniq ON public.user_roles (user_id, role);
  END IF;
END $$;