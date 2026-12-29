-- Admin, blocking, support chat and reports.
create table private.admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table private.blocked (user_id uuid primary key references public.profiles (id) on delete cascade, reason text not null default '', created_at timestamptz not null default now());
create table private.admin_log (id bigint generated always as identity primary key, admin_id uuid not null, action text not null, target text not null default '', created_at timestamptz not null default now());
alter table private.admins enable row level security;
alter table private.blocked enable row level security;
alter table private.admin_log enable row level security;
-- The only admin. Run after this account exists and has confirmed its email.
insert into private.admins (user_id) select id from auth.users where lower(email) = 'admin@example.com' -- change to your admin's email and email_confirmed_at is not null;

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = auth.uid()); $$;
create function private.is_active() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from private.blocked where user_id = auth.uid()); $$;
create function private.require_admin() returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
end $$;
create function private.log(action text, target text) returns void language sql security definer set search_path = '' as $$
  insert into private.admin_log (admin_id, action, target) values (auth.uid(), action, coalesce(target, '')); $$;
revoke execute on function private.is_admin(), private.is_active(), private.require_admin(), private.log(text, text) from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_active() to authenticated;

-- A blocked account can do nothing except write to Support.
create policy "active only" on public.posts as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.likes as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.comments as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.follows as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.saves as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.circle_members as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active only" on public.capsules as restrictive for all to authenticated using (private.is_active()) with check (private.is_active());
create policy "active or own" on public.profiles as restrictive for select to authenticated using (private.is_active() or id = (select auth.uid()));
create policy "active only edits" on public.profiles as restrictive for update to authenticated using (private.is_active()) with check (private.is_active());

create or replace function private.is_member(conv uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_active() and exists (select 1 from public.conversation_members where conversation_id = conv and user_id = (select auth.uid())); $$;

-- A blocked person's posts are hidden from everyone.
create or replace function private.can_see(author uuid, audience text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from private.blocked b where b.user_id = author) and (audience = 'all' or author = auth.uid() or exists (
    select 1 from public.circle_members m where m.owner_id = author and m.kind = audience and m.member_id = auth.uid())); $$;

-- Starting chats and groups goes through functions, which skip the rules above.
create function private.stop_blocked() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then raise exception 'Your account is blocked' using errcode = '42501'; end if;
  return new;
end $$;
revoke execute on function private.stop_blocked() from public, anon, authenticated;
create trigger active_only before insert on public.conversations for each row execute function private.stop_blocked();
create trigger active_only before insert on public.conversation_members for each row execute function private.stop_blocked();

-- One support chat per person, answered by the admin.
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  from_admin boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index support_thread_idx on public.support_messages (user_id, created_at);
alter table public.support_messages enable row level security;
revoke all on public.support_messages from anon, authenticated;
grant select on public.support_messages to authenticated;
grant insert (user_id, from_admin, body) on public.support_messages to authenticated;
create policy "read own thread or admin" on public.support_messages for select to authenticated using (user_id = (select auth.uid()) or private.is_admin());
create policy "write own thread or admin reply" on public.support_messages for insert to authenticated
  with check ((user_id = (select auth.uid()) and not from_admin) or (private.is_admin() and from_admin));
alter publication supabase_realtime add table public.support_messages;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_user uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete set null,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_target_idx on public.reports (target_user);
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_post_idx on public.reports (post_id);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (target_user, post_id, reason) on public.reports to authenticated;
create policy "send reports" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and target_user <> reporter_id and private.is_active());

create function public.my_status() returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('admin', private.is_admin(), 'blocked', not private.is_active(),
    'reason', (select reason from private.blocked where user_id = auth.uid())); $$;

create function public.admin_stats() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return json_build_object(
    'users', (select count(*) from public.profiles),
    'new_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'blocked', (select count(*) from private.blocked),
    'posts', (select count(*) from public.posts),
    'messages', (select count(*) from public.messages),
    'reports', (select count(*) from public.reports where status = 'open'),
    'support', (select count(*) from (select distinct on (user_id) from_admin from public.support_messages order by user_id, created_at desc) t where not from_admin));
end $$;

create function public.admin_users(search text default '') returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t), '[]') from (
    select p.id, p.username, p.full_name, u.email, p.created_at, u.last_sign_in_at,
      b.user_id is not null as blocked, b.reason,
      exists (select 1 from private.admins a where a.user_id = p.id) as admin,
      (select count(*) from public.posts x where x.author_id = p.id) as posts
    from public.profiles p join auth.users u on u.id = p.id left join private.blocked b on b.user_id = p.id
    where search = '' or strpos(lower(p.username || ' ' || p.full_name || ' ' || u.email), lower(search)) > 0
    order by p.created_at desc limit 100) t);
end $$;

create function public.admin_set_block(target uuid, block boolean, why text default '') returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if exists (select 1 from private.admins where user_id = target) then raise exception 'An admin cannot be blocked'; end if;
  if block then
    insert into private.blocked (user_id, reason) values (target, left(why, 300)) on conflict (user_id) do update set reason = excluded.reason;
  else
    delete from private.blocked where user_id = target;
  end if;
  perform private.log(case when block then 'blocked' else 'unblocked' end, (select username from public.profiles where id = target));
end $$;

create function public.admin_delete_user(target uuid) returns void language plpgsql security definer set search_path = '' as $$
declare name text;
begin
  perform private.require_admin();
  if exists (select 1 from private.admins where user_id = target) then raise exception 'An admin cannot be deleted'; end if;
  select username into name from public.profiles where id = target;
  if name is null then raise exception 'No such account'; end if;
  -- Groups this person started stay alive for the others.
  update public.conversations c set created_by = (select m.user_id from public.conversation_members m where m.conversation_id = c.id and m.user_id <> target limit 1)
    where c.is_group and c.created_by = target
      and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id <> target);
  delete from public.conversations c where not c.is_group and exists
    (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = target);
  delete from auth.users where id = target;
  perform private.log('deleted account', name);
end $$;

create function public.admin_posts() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t), '[]') from (
    select p.id, p.image_url, p.media_type, p.caption, p.audience, p.opens_at, p.created_at, a.username,
      (select coalesce(json_agg(json_build_object('id', c.id, 'body', c.body, 'username', w.username) order by c.created_at), '[]')
        from public.comments c join public.profiles w on w.id = c.user_id where c.post_id = p.id) as comments
    from public.posts p join public.profiles a on a.id = p.author_id order by p.created_at desc limit 60) t);
end $$;

-- Returns the file to erase only when it is the author's own and nothing else uses it.
create function public.admin_delete_post(target uuid) returns text language plpgsql security definer set search_path = '' as $$
declare url text; owner uuid; name text;
begin
  perform private.require_admin();
  delete from public.posts where id = target returning image_url, author_id into url, owner;
  if not found then raise exception 'No such post'; end if;
  select username into name from public.profiles where id = owner;
  perform private.log('deleted post', name);
  if strpos(url, '/circle/' || owner::text || '/') = 0
    or exists (select 1 from public.posts where image_url = url)
    or exists (select 1 from public.profiles where avatar_url = url) then return ''; end if;
  return url;
end $$;

create function public.admin_delete_comment(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.comments where id = target;
  perform private.log('deleted reply', target::text);
end $$;

create function public.admin_chats() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t), '[]') from (
    select c.id, c.is_group, c.name, c.last_message_at,
      (select string_agg('@' || p.username, ', ' order by p.username) from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = c.id) as members,
      (select count(*) from public.messages x where x.conversation_id = c.id) as messages
    from public.conversations c order by c.last_message_at desc limit 100) t);
end $$;

-- Opening someone's chat is always written to the log.
create function public.admin_messages(conv uuid) returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform private.log('opened chat', (select string_agg('@' || p.username, ', ' order by p.username) from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = conv));
  return (select coalesce(json_agg(t order by t.created_at), '[]') from (
    select x.id, x.body, x.created_at, p.username from public.messages x join public.profiles p on p.id = x.sender_id
    where x.conversation_id = conv order by x.created_at desc limit 200) t);
end $$;

create function public.admin_delete_message(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.messages where id = target;
  perform private.log('deleted message', target::text);
end $$;

create function public.admin_support() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t order by t.created_at desc), '[]') from (
    select distinct on (s.user_id) s.user_id, p.username, s.body, s.from_admin, s.created_at
    from public.support_messages s join public.profiles p on p.id = s.user_id order by s.user_id, s.created_at desc) t);
end $$;

create function public.admin_reports() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t), '[]') from (
    select r.id, r.reason, r.status, r.created_at, r.post_id, r.target_user, a.username as reporter, b.username as target
    from public.reports r join public.profiles a on a.id = r.reporter_id join public.profiles b on b.id = r.target_user
    order by (r.status = 'open') desc, r.created_at desc limit 100) t);
end $$;

create function public.admin_close_report(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.reports set status = 'done' where id = target;
  perform private.log('closed report', target::text);
end $$;

create function public.admin_history() returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(json_agg(t), '[]') from (select id, action, target, created_at from private.admin_log order by id desc limit 100) t);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'admin\_%' or p.proname = 'my_status') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
