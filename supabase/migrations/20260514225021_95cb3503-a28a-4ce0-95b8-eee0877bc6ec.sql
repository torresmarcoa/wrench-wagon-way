-- Storage bucket for provider verification docs (private)
insert into storage.buckets (id, name, public)
values ('provider-docs', 'provider-docs', false)
on conflict (id) do nothing;

-- Provider can manage own folder {auth.uid()}/...
create policy "Provider read own docs"
  on storage.objects for select to authenticated
  using (bucket_id = 'provider-docs' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Provider upload own docs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'provider-docs' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Provider update own docs"
  on storage.objects for update to authenticated
  using (bucket_id = 'provider-docs' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Provider delete own docs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'provider-docs' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Admins read all provider docs"
  on storage.objects for select to authenticated
  using (bucket_id = 'provider-docs' and public.has_role(auth.uid(), 'admin'));

-- Trigger: notify provider on status change (approved / suspended)
create or replace function public.notify_provider_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' then
      insert into public.notifications (user_id, type, title, body)
      values (new.user_id, 'provider_approved', '¡Cuenta aprobada!',
              'Tu cuenta de proveedor fue aprobada. Ya puedes conectarte y recibir solicitudes.');
    elsif new.status = 'suspended' then
      insert into public.notifications (user_id, type, title, body)
      values (new.user_id, 'provider_suspended', 'Cuenta suspendida',
              'Tu cuenta de proveedor fue suspendida. Contacta a soporte para más información.');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_provider_status_notify on public.providers;
create trigger trg_provider_status_notify
  after update of status on public.providers
  for each row execute function public.notify_provider_status_change();