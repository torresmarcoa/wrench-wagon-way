
-- Conversation status enum
do $$ begin
  create type public.support_conv_status as enum ('open','closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.support_sender_role as enum ('client','agent','system');
exception when duplicate_object then null; end $$;

-- Conversations
create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null,
  subject text,
  status public.support_conv_status not null default 'open',
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_conv_client on public.support_conversations(client_id, status);
create index if not exists idx_support_conv_last_msg on public.support_conversations(last_message_at desc);

alter table public.support_conversations enable row level security;

drop policy if exists "Clients view own conversations" on public.support_conversations;
create policy "Clients view own conversations" on public.support_conversations
  for select to authenticated
  using (auth.uid() = client_id or public.has_role(auth.uid(),'admin'));

drop policy if exists "Clients create own conversations" on public.support_conversations;
create policy "Clients create own conversations" on public.support_conversations
  for insert to authenticated
  with check (auth.uid() = client_id);

drop policy if exists "Admins update conversations" on public.support_conversations;
create policy "Admins update conversations" on public.support_conversations
  for update to authenticated
  using (public.has_role(auth.uid(),'admin') or auth.uid() = client_id);

create trigger trg_support_conv_touch
  before update on public.support_conversations
  for each row execute function public.touch_updated_at();

-- Messages
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid,
  sender_role public.support_sender_role not null,
  body text not null,
  read_by_client_at timestamptz,
  read_by_agent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_msg_conv on public.support_messages(conversation_id, created_at);

alter table public.support_messages enable row level security;

drop policy if exists "View messages of accessible conversations" on public.support_messages;
create policy "View messages of accessible conversations" on public.support_messages
  for select to authenticated
  using (
    public.has_role(auth.uid(),'admin')
    or exists (
      select 1 from public.support_conversations c
      where c.id = support_messages.conversation_id
        and c.client_id = auth.uid()
    )
  );

drop policy if exists "Clients send own messages" on public.support_messages;
create policy "Clients send own messages" on public.support_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and (
      (sender_role = 'client' and exists (
        select 1 from public.support_conversations c
        where c.id = conversation_id and c.client_id = auth.uid()
      ))
      or (sender_role in ('agent','system') and public.has_role(auth.uid(),'admin'))
    )
  );

drop policy if exists "Update read receipts" on public.support_messages;
create policy "Update read receipts" on public.support_messages
  for update to authenticated
  using (
    public.has_role(auth.uid(),'admin')
    or exists (
      select 1 from public.support_conversations c
      where c.id = support_messages.conversation_id
        and c.client_id = auth.uid()
    )
  );

-- Bump conversation last_message_at on insert
create or replace function public.bump_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_conversations
    set last_message_at = now(), updated_at = now()
    where id = new.conversation_id;
  return new;
end $$;

drop trigger if exists trg_support_msg_bump on public.support_messages;
create trigger trg_support_msg_bump
  after insert on public.support_messages
  for each row execute function public.bump_support_conversation();

-- Realtime
alter table public.support_conversations replica identity full;
alter table public.support_messages replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.support_conversations;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.support_messages;
exception when duplicate_object then null; end $$;
