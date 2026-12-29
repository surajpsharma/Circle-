-- Photos, videos, voice messages, replies, reactions and unsend.
alter table public.messages
  add column media_url text,
  add column media_type text check (media_type in ('image', 'video', 'audio')),
  add column reply_to uuid references public.messages (id) on delete set null,
  -- A file must be one the sender uploaded to their own folder.
  add constraint messages_media check ((media_url is null and media_type is null) or (media_type is not null
    and media_url like 'https://res.cloudinary.com/%' and strpos(media_url, '/circle/' || sender_id::text || '/') > 0));
create index messages_reply_idx on public.messages (reply_to);
grant insert (media_url, media_type, reply_to) on public.messages to authenticated;

create function private.same_chat(reply uuid, conv uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.messages where id = reply and conversation_id = conv); $$;
revoke execute on function private.same_chat(uuid, uuid) from public, anon;
grant execute on function private.same_chat(uuid, uuid) to authenticated;
alter policy "members send messages" on public.messages with check (
  sender_id = (select auth.uid()) and private.is_member(conversation_id)
  and (reply_to is null or private.same_chat(reply_to, conversation_id)));

grant delete on public.messages to authenticated;
create policy "unsend own messages" on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()) and private.is_member(conversation_id));

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 8),
  primary key (message_id, user_id)
);
create index reactions_user_idx on public.message_reactions (user_id);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select, insert, delete on public.message_reactions to authenticated;
grant update (emoji) on public.message_reactions to authenticated;
-- Visible and allowed only where you can see the message (its own rules apply inside the check).
create policy "read reactions" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id));
create policy "react" on public.message_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id));
create policy "change own reaction" on public.message_reactions for update to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id))
  with check (user_id = (select auth.uid()));
create policy "remove own reaction" on public.message_reactions for delete to authenticated using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.message_reactions;

create or replace function public.admin_messages(conv uuid) returns json language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform private.log('opened chat', (select string_agg('@' || p.username, ', ' order by p.username) from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = conv));
  return (select coalesce(json_agg(t order by t.created_at), '[]') from (
    select x.id, x.body, x.media_url, x.media_type, x.created_at, p.username from public.messages x join public.profiles p on p.id = x.sender_id
    where x.conversation_id = conv order by x.created_at desc limit 200) t);
end $$;
