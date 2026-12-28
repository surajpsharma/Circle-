create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text check (char_length(btrim(name)) between 1 and 50),
  created_by uuid not null references public.profiles (id) on delete cascade,
  direct_key text unique, -- the two user ids, so a pair has only one direct chat
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id);
create index conversations_creator_idx on public.conversations (created_by);

-- Helpers live in a schema the API does not expose.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_member(conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members
    where conversation_id = conv and user_id = (select auth.uid()));
$$;

create function private.start_direct(other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); conv uuid; pair text;
begin
  if me is null or other = me then raise exception 'Choose another person'; end if;
  pair := least(me, other)::text || ':' || greatest(me, other)::text;
  insert into public.conversations (created_by, direct_key) values (me, pair)
    on conflict (direct_key) do nothing;
  select id into conv from public.conversations where direct_key = pair;
  insert into public.conversation_members (conversation_id, user_id) values (conv, me), (conv, other)
    on conflict do nothing;
  return conv;
end; $$;

create function private.create_group(group_name text, member_ids uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); conv uuid;
begin
  if me is null then raise exception 'Please log in'; end if;
  if coalesce(cardinality(member_ids), 0) not between 1 and 49 then
    raise exception 'Choose between 1 and 49 people';
  end if;
  insert into public.conversations (is_group, name, created_by) values (true, btrim(group_name), me)
    returning id into conv;
  insert into public.conversation_members (conversation_id, user_id)
    select conv, u from unnest(member_ids || me) as u on conflict do nothing;
  return conv;
end; $$;

create function private.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end; $$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_member(uuid), private.start_direct(uuid), private.create_group(text, uuid[]) to authenticated;

create trigger on_message_sent after insert on public.messages
  for each row execute function private.touch_conversation();

create function public.start_direct(other uuid) returns uuid
language sql set search_path = '' as $$ select private.start_direct(other); $$;
create function public.create_group(group_name text, member_ids uuid[]) returns uuid
language sql set search_path = '' as $$ select private.create_group(group_name, member_ids); $$;
revoke execute on function public.start_direct(uuid), public.create_group(text, uuid[]) from public, anon;
grant execute on function public.start_direct(uuid), public.create_group(text, uuid[]) to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

revoke all on public.conversations, public.conversation_members, public.messages from anon, authenticated;
grant select on public.conversations, public.conversation_members, public.messages to authenticated;
grant insert (conversation_id, body) on public.messages to authenticated;
grant delete on public.conversation_members to authenticated;

create policy "members read conversations" on public.conversations for select to authenticated
  using (private.is_member(id));
create policy "members read members" on public.conversation_members for select to authenticated
  using (private.is_member(conversation_id));
create policy "leave a group" on public.conversation_members for delete to authenticated
  using (user_id = (select auth.uid()) and exists
    (select 1 from public.conversations c where c.id = conversation_id and c.is_group));
create policy "members read messages" on public.messages for select to authenticated
  using (private.is_member(conversation_id));
create policy "members send messages" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.is_member(conversation_id));

alter publication supabase_realtime add table public.messages;
