alter table public.posts
  add column media_type text not null default 'image' check (media_type in ('image', 'video'));
create index posts_media_created_idx on public.posts (media_type, created_at desc);
