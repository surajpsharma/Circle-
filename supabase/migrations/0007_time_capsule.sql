-- Time Capsule: a post that only its author can see until opens_at.
alter table public.posts add column opens_at timestamptz
  check (opens_at is null or (opens_at > created_at and opens_at <= created_at + interval '366 days'));
alter table public.posts add column published_at timestamptz
  generated always as (coalesce(opens_at, created_at)) stored;
create index posts_published_idx on public.posts (published_at desc);

-- People may only set these columns; dates such as created_at come from the database.
revoke insert on public.posts from authenticated;
grant insert (image_url, media_type, caption, opens_at) on public.posts to authenticated;

alter policy "read posts" on public.posts
  using (opens_at is null or opens_at <= now() or (select auth.uid()) = author_id);

-- No sparks, replies or keeps on a capsule you cannot see yet (the subquery obeys the policy above).
alter policy "add own likes" on public.likes
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
alter policy "add own comments" on public.comments
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
alter policy "add own saves" on public.saves
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));

-- What everyone may know about a locked capsule: who and when. No photo, video or caption.
create table public.capsules (
  post_id uuid primary key references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  opens_at timestamptz not null
);
create index capsules_opens_idx on public.capsules (opens_at);
alter table public.capsules enable row level security;
revoke all on public.capsules from anon, authenticated;
grant select on public.capsules to authenticated;
create policy "read capsules" on public.capsules for select to authenticated using (true);

create function public.add_capsule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.capsules (post_id, author_id, opens_at) values (new.id, new.author_id, new.opens_at);
  return new;
end;
$$;
revoke execute on function public.add_capsule() from public, anon, authenticated;
create trigger on_capsule_post after insert on public.posts
  for each row when (new.opens_at is not null) execute function public.add_capsule();
