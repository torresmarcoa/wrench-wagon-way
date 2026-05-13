
alter table public.support_messages
  add column if not exists attachment_url text,
  add column if not exists attachment_type text;

-- Allow body to be empty when an attachment is present
alter table public.support_messages
  alter column body drop not null;

-- Private bucket for chat photos
insert into storage.buckets (id, name, public)
values ('support-attachments', 'support-attachments', false)
on conflict (id) do nothing;

-- Object paths: {user_id}/{conversation_id}/{filename}
drop policy if exists "Support: client read own files" on storage.objects;
create policy "Support: client read own files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'support-attachments'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.has_role(auth.uid(),'admin'))
  );

drop policy if exists "Support: client upload own files" on storage.objects;
create policy "Support: client upload own files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'support-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Support: client delete own files" on storage.objects;
create policy "Support: client delete own files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'support-attachments'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.has_role(auth.uid(),'admin'))
  );
