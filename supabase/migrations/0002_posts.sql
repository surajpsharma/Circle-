create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  image_url text not null check (image_url like 'https://res.cloudinary.com/%'),
  caption text not null default '' check (char_length(caption) <= 2200),
  created_at timestamptz not null default now()
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_id);

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index likes_user_idx on public.likes (user_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id);
create index comments_user_idx on public.comments (user_id);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;

revoke all on public.posts, public.likes, public.comments, public.follows from anon, authenticated;
grant select, insert, delete on public.posts, public.likes, public.comments, public.follows to authenticated;

create policy "read posts" on public.posts for select to authenticated using (true);
create policy "add own posts" on public.posts for insert to authenticated with check ((select auth.uid()) = author_id);
create policy "delete own posts" on public.posts for delete to authenticated using ((select auth.uid()) = author_id);

create policy "read likes" on public.likes for select to authenticated using (true);
create policy "add own likes" on public.likes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "delete own likes" on public.likes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "read comments" on public.comments for select to authenticated using (true);
create policy "add own comments" on public.comments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "delete own comments" on public.comments for delete to authenticated using ((select auth.uid()) = user_id);

create policy "read follows" on public.follows for select to authenticated using (true);
create policy "add own follows" on public.follows for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "delete own follows" on public.follows for delete to authenticated using ((select auth.uid()) = follower_id);
