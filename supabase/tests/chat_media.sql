-- Run after the migrations. Everything is rolled back; an error means a test failed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001','a@test.invalid','{"username":"zz_test_a"}'),
 ('aaaaaaaa-0000-0000-0000-000000000002','b@test.invalid','{"username":"zz_test_b"}'),
 ('aaaaaaaa-0000-0000-0000-000000000003','c@test.invalid','{"username":"zz_test_c"}');
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select set_config('test.conv', public.start_direct('aaaaaaaa-0000-0000-0000-000000000002')::text, true);
insert into public.messages (id, conversation_id, body, media_url, media_type) values ('cccccccc-0000-0000-0000-000000000001', current_setting('test.conv')::uuid, 'Photo', 'https://res.cloudinary.com/x/image/upload/v1/circle/aaaaaaaa-0000-0000-0000-000000000001/a.png', 'image');
do $$ begin
  begin
    insert into public.messages (conversation_id, body, media_url, media_type) values (current_setting('test.conv')::uuid, 'x', 'https://res.cloudinary.com/x/image/upload/v1/circle/aaaaaaaa-0000-0000-0000-000000000002/a.png', 'image');
    raise exception 'sent another person''s file';
  exception when check_violation then null; end;
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
insert into public.messages (conversation_id, body, reply_to) values (current_setting('test.conv')::uuid, 'nice', 'cccccccc-0000-0000-0000-000000000001');
insert into public.message_reactions (message_id, emoji) values ('cccccccc-0000-0000-0000-000000000001', 'ok');
do $$ declare n int; begin
  delete from public.messages where id = 'cccccccc-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 0, 'deleted someone else''s message';
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.message_reactions) = 0, 'outsider sees reactions';
  begin
    insert into public.message_reactions (message_id, emoji) values ('cccccccc-0000-0000-0000-000000000001', 'x');
    raise exception 'outsider reacted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('test.other', public.start_direct('aaaaaaaa-0000-0000-0000-000000000002')::text, true);
do $$ begin
  begin
    insert into public.messages (conversation_id, body, reply_to) values (current_setting('test.other')::uuid, 'x', 'cccccccc-0000-0000-0000-000000000001');
    raise exception 'replied across chats';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
do $$ declare n int; begin
  delete from public.messages where id = 'cccccccc-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 1, 'could not unsend';
  assert (select count(*) from public.message_reactions) = 0, 'reactions stayed';
  assert (select count(*) from public.messages where conversation_id = current_setting('test.conv')::uuid and reply_to is null) = 1, 'reply lost';
end $$;
select 'all passed' as result;
rollback;
