-- Run after the migrations. Everything is rolled back; an error means a test failed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001','boss@test.invalid','{"username":"zz_test_boss"}'),
 ('aaaaaaaa-0000-0000-0000-000000000002','b@test.invalid','{"username":"zz_test_b"}'),
 ('aaaaaaaa-0000-0000-0000-000000000003','c@test.invalid','{"username":"zz_test_c"}');
insert into private.admins values ('aaaaaaaa-0000-0000-0000-000000000001');
set local role authenticated;

-- B posts, starts a group and asks for help.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
insert into public.posts (image_url, media_type, caption) values ('https://res.cloudinary.com/x/1.jpg','image','zz post');
select set_config('test.conv', public.create_group('zz group', array['aaaaaaaa-0000-0000-0000-000000000003']::uuid[])::text, true);
insert into public.messages (conversation_id, body) values (current_setting('test.conv')::uuid, 'hello');
insert into public.support_messages (body) values ('help me');
do $$ declare f text; begin
  foreach f in array array['select public.admin_stats()', 'select public.admin_users()', 'select public.admin_chats()',
    'select public.admin_messages(gen_random_uuid())', 'select public.admin_history()',
    'select public.admin_delete_user(''aaaaaaaa-0000-0000-0000-000000000003'')',
    'select public.admin_set_block(''aaaaaaaa-0000-0000-0000-000000000003'', true)',
    'insert into public.support_messages (user_id, from_admin, body) values (''aaaaaaaa-0000-0000-0000-000000000003'', true, ''fake'')',
    'select * from public.reports', 'select * from private.admins', 'insert into private.admins values (auth.uid())'] loop
    begin
      execute f;
      raise exception 'allowed for a normal user: %', f;
    exception when insufficient_privilege then null; end;
  end loop;
end $$;

-- C reports B and cannot read B's support chat.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
insert into public.reports (target_user, reason) values ('aaaaaaaa-0000-0000-0000-000000000002', 'spam spam');
do $$ begin assert (select count(*) from public.support_messages) = 0, 'support chat leaked'; end $$;

-- The admin reads, replies and blocks B.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
insert into public.support_messages (user_id, from_admin, body) values ('aaaaaaaa-0000-0000-0000-000000000002', true, 'on it');
do $$ begin
  assert json_array_length(public.admin_messages(current_setting('test.conv')::uuid)) = 1, 'admin cannot read chat';
  assert public.admin_history()->0->>'action' = 'opened chat', 'chat view not logged';
  assert json_array_length(public.admin_users('b@test.invalid')) = 1, 'search failed';
  begin
    perform public.admin_set_block(auth.uid(), true);
    raise exception 'admin was blockable';
  exception when raise_exception then if sqlerrm <> 'An admin cannot be blocked' then raise; end if; end;
  perform public.admin_set_block('aaaaaaaa-0000-0000-0000-000000000002', true, 'spam');
end $$;

-- B is shut out, except for support.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ begin
  assert (public.my_status()->>'blocked')::boolean, 'status';
  assert (select count(*) from public.posts) = 0, 'blocked user reads posts';
  assert (select count(*) from public.messages) = 0, 'blocked user reads chat';
  begin
    insert into public.posts (image_url, media_type) values ('https://res.cloudinary.com/x/2.jpg','image');
    raise exception 'blocked user posted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.messages (conversation_id, body) values (current_setting('test.conv')::uuid, 'x');
    raise exception 'blocked user messaged';
  exception when insufficient_privilege then null; end;
  begin
    perform public.start_direct('aaaaaaaa-0000-0000-0000-000000000003');
    raise exception 'blocked user started a chat';
  exception when insufficient_privilege then null; end;
  insert into public.support_messages (body) values ('why?');
end $$;

-- Others no longer see B's post. Deleting B keeps the group for C.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
do $$ begin assert (select count(*) from public.posts where caption = 'zz post') = 0, 'blocked post visible'; end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select public.admin_delete_user('aaaaaaaa-0000-0000-0000-000000000002');
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'account not deleted';
  assert exists (select 1 from public.conversations where id = current_setting('test.conv')::uuid), 'group was lost';
end $$;
select 'all passed' as result, (select count(*) from private.admins where user_id <> 'aaaaaaaa-0000-0000-0000-000000000001') as real_admins;
rollback;
