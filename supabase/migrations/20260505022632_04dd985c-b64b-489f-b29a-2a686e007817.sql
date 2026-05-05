
DROP POLICY IF EXISTS "system insert notifications" ON public.notifications;
CREATE POLICY "users insert own notifications" ON public.notifications
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
