-- Run after the migrations. Everything is rolled back; an error means a test failed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001','a@test.invalid','{"username":"zz_test_a"}'),
 ('aaaaaaaa-0000-0000-0000-000000000002','b@test.invalid','{"username":"zz_test_b"}'),
 ('aaaaaaaa-0000-0000-0000-000000000003','c@test.invalid','{"username":"zz_test_c"}');
set local role authenticated;

-- A adds B to Family, then posts to Family.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
insert into public.circle_members (member_id, kind) values ('aaaaaaaa-0000-0000-0000-000000000002', 'family');
insert into public.posts (image_url, media_type, caption, audience)
  values ('https://res.cloudinary.com/x/1.jpg','image','zz family','family');
insert into public.posts (image_url, media_type, caption, audience, opens_at)
  values ('https://res.cloudinary.com/x/2.jpg','image','zz sealed','family', now() + interval '1 day');
select set_config('test.post', (select id::text from public.posts where caption = 'zz family'), true);

-- B is family.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ declare pid uuid := current_setting('test.post')::uuid; begin
  assert (select count(*) from public.posts where id = pid) = 1, 'family cannot see family post';
  assert (select count(*) from public.capsules where author_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 1, 'family cannot see countdown';
  assert (select count(*) from public.circle_members) = 0, 'member can read the list';
  insert into public.likes (post_id) values (pid);
  insert into public.comments (post_id, body) values (pid, 'private reply');
end $$;

-- C is not.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
do $$ declare pid uuid := current_setting('test.post')::uuid; begin
  assert (select count(*) from public.posts where id = pid) = 0, 'family post leaked';
  assert (select count(*) from public.likes where post_id = pid) = 0, 'sparks leaked';
  assert (select count(*) from public.comments where post_id = pid) = 0, 'replies leaked';
  assert (select count(*) from public.capsules where author_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'countdown leaked';
  begin
    insert into public.comments (post_id, body) values (pid, 'x');
    raise exception 'outsider replied';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.circle_members (owner_id, member_id, kind)
      values ('aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 'family');
    raise exception 'outsider added himself';
  exception when insufficient_privilege then null; end;
end $$;

-- Removing B takes the access away.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
delete from public.circle_members where member_id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ begin
  assert (select count(*) from public.posts where id = current_setting('test.post')::uuid) = 0, 'removed member still sees post';
end $$;
select 'all passed' as result;
rollback;
