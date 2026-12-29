-- Circles: share a post with everyone, or only your Friends, Family or College.
create table public.circle_members (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('friends', 'family', 'college')),
  created_at timestamptz not null default now(),
  primary key (owner_id, kind, member_id),
  check (owner_id <> member_id)
);
alter table public.circle_members enable row level security;
revoke all on public.circle_members from anon, authenticated;
grant select, insert, delete on public.circle_members to authenticated;
-- Only you know who is in your circles.
create policy "read own circles" on public.circle_members for select to authenticated using ((select auth.uid()) = owner_id);
create policy "add to own circles" on public.circle_members for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "remove from own circles" on public.circle_members for delete to authenticated using ((select auth.uid()) = owner_id);

-- Lets the rules below check membership without showing anyone the list. Not reachable through the API.
create schema if not exists private;
grant usage on schema private to authenticated;
create function private.can_see(author uuid, audience text)
returns boolean language sql stable security definer set search_path = '' as $$
  select audience = 'all' or author = auth.uid() or exists (
    select 1 from public.circle_members m where m.owner_id = author and m.kind = audience and m.member_id = auth.uid()
  );
$$;
revoke execute on function private.can_see(uuid, text) from public, anon;
grant execute on function private.can_see(uuid, text) to authenticated;

alter table public.posts add column audience text not null default 'all' check (audience in ('all', 'friends', 'family', 'college'));
grant insert (audience) on public.posts to authenticated;
alter policy "read posts" on public.posts using (
  (opens_at is null or opens_at <= now() or (select auth.uid()) = author_id)
  and private.can_see(author_id, audience)
);

-- Sparks and replies are only as visible as their post.
alter policy "read likes" on public.likes using (exists (select 1 from public.posts p where p.id = post_id));
alter policy "read comments" on public.comments using (exists (select 1 from public.posts p where p.id = post_id));

alter table public.capsules add column audience text not null default 'all';
alter policy "read capsules" on public.capsules using (private.can_see(author_id, audience));
create or replace function public.add_capsule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.capsules (post_id, author_id, opens_at, audience) values (new.id, new.author_id, new.opens_at, new.audience);
  return new;
end;
$$;
