alter table public.profiles
  add column avatar_url text check (avatar_url like 'https://res.cloudinary.com/%'),
  add column link text not null default '' check (link = '' or (link ~ '^https://' and char_length(link) <= 100));
grant update (avatar_url, link) on public.profiles to authenticated;

create table public.saves (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index saves_user_idx on public.saves (user_id, created_at desc);
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, delete on public.saves to authenticated;
create policy "read own saves" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own saves" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "delete own saves" on public.saves for delete to authenticated using ((select auth.uid()) = user_id);

create function public.activity()
returns table (kind text, actor text, actor_avatar text, post_id uuid, detail text, created_at timestamptz)
language sql stable set search_path = '' as $$
  select e.kind, pr.username, pr.avatar_url, e.post_id, e.detail, e.created_at from (
    select 'spark' as kind, l.user_id as actor_id, l.post_id, null::text as detail, l.created_at
      from public.likes l join public.posts p on p.id = l.post_id where p.author_id = auth.uid()
    union all
    select 'comment', c.user_id, c.post_id, c.body, c.created_at
      from public.comments c join public.posts p on p.id = c.post_id where p.author_id = auth.uid()
    union all
    select 'follow', f.follower_id, null::uuid, null::text, f.created_at
      from public.follows f where f.following_id = auth.uid()
  ) e join public.profiles pr on pr.id = e.actor_id
  where e.actor_id <> auth.uid()
  order by e.created_at desc limit 50;
$$;
revoke execute on function public.activity() from public, anon;
grant execute on function public.activity() to authenticated;
