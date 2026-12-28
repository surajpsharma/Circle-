alter table public.conversation_members
  add column last_delivered_at timestamptz,
  add column last_read_at timestamptz;
update public.conversation_members set last_delivered_at = now(), last_read_at = now();

-- The sender picks the id, so a message can be shown before the server answers.
grant insert (id) on public.messages to authenticated;

create function private.mark_delivered() returns void
language sql security definer set search_path = '' as $$
  update public.conversation_members cm set last_delivered_at = now()
  where cm.user_id = auth.uid() and exists (select 1 from public.messages m
    where m.conversation_id = cm.conversation_id and m.sender_id <> cm.user_id
      and m.created_at > coalesce(cm.last_delivered_at, cm.joined_at));
$$;
create function private.mark_read(conv uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_members set last_delivered_at = now(), last_read_at = now()
  where conversation_id = conv and user_id = auth.uid();
$$;
revoke execute on function private.mark_delivered(), private.mark_read(uuid) from public, anon;
grant execute on function private.mark_delivered(), private.mark_read(uuid) to authenticated;

create function public.mark_delivered() returns void
language sql set search_path = '' as $$ select private.mark_delivered(); $$;
create function public.mark_read(conv uuid) returns void
language sql set search_path = '' as $$ select private.mark_read(conv); $$;

create function public.chat_summaries()
returns table (conversation_id uuid, last_body text, last_sender uuid, unread bigint)
language sql stable set search_path = '' as $$
  select cm.conversation_id, l.body, l.sender_id,
    (select count(*) from public.messages m
      where m.conversation_id = cm.conversation_id and m.sender_id <> cm.user_id
        and m.created_at > coalesce(cm.last_read_at, cm.joined_at))
  from public.conversation_members cm
  left join lateral (
    select body, sender_id from public.messages
    where messages.conversation_id = cm.conversation_id order by created_at desc limit 1
  ) l on true
  where cm.user_id = auth.uid();
$$;
revoke execute on function public.mark_delivered(), public.mark_read(uuid), public.chat_summaries() from public, anon;
grant execute on function public.mark_delivered(), public.mark_read(uuid), public.chat_summaries() to authenticated;

alter publication supabase_realtime add table public.conversation_members;

-- Typing and online signals: only members may join a chat's private channel "room:<id>".
create policy "members receive room signals" on realtime.messages for select to authenticated
  using (case when (select realtime.topic()) ~ '^room:[0-9a-f-]{36}$'
    then private.is_member(split_part((select realtime.topic()), ':', 2)::uuid) else false end);
create policy "members send room signals" on realtime.messages for insert to authenticated
  with check (case when (select realtime.topic()) ~ '^room:[0-9a-f-]{36}$'
    then private.is_member(split_part((select realtime.topic()), ':', 2)::uuid) else false end);
