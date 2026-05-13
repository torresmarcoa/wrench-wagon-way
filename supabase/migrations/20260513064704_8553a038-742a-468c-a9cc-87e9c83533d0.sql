CREATE TABLE public.evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid REFERENCES public.service_requests(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('photo','video','audio')),
  storage_path text NOT NULL,
  mime_type text,
  duration_seconds numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own evidence" ON public.evidence
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own evidence" ON public.evidence
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own evidence" ON public.evidence
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own evidence" ON public.evidence
  FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admin manage evidence" ON public.evidence
  FOR ALL USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Providers view assigned evidence" ON public.evidence
  FOR SELECT USING (
    request_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.providers p ON p.id = sr.provider_id
      WHERE sr.id = evidence.request_id AND p.user_id = auth.uid()
    )
  );

CREATE INDEX idx_evidence_user ON public.evidence(user_id, created_at DESC);
CREATE INDEX idx_evidence_request ON public.evidence(request_id);

-- Storage policies for support-attachments so users can read their own evidence/{user_id}/* paths
CREATE POLICY "Users read own evidence files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'support-attachments' AND (storage.foldername(name))[1] = 'evidence' AND (storage.foldername(name))[2] = auth.uid()::text);
CREATE POLICY "Users upload own evidence files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'support-attachments' AND (storage.foldername(name))[1] = 'evidence' AND (storage.foldername(name))[2] = auth.uid()::text);
CREATE POLICY "Users delete own evidence files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'support-attachments' AND (storage.foldername(name))[1] = 'evidence' AND (storage.foldername(name))[2] = auth.uid()::text);