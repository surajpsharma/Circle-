-- Run after the migrations. Everything is rolled back; an error means a test failed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001','a@test.invalid','{"username":"zz_test_a"}'),
 ('aaaaaaaa-0000-0000-0000-000000000002','b@test.invalid','{"username":"zz_test_b"}');
set local role authenticated;

-- A seals a capsule.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
insert into public.posts (image_url, media_type, caption, opens_at)
  values ('https://res.cloudinary.com/x/image/upload/v1/circle/a/secret.jpg','image','zz secret', now() + interval '1 day');
do $$ begin
  assert (select count(*) from public.posts where caption = 'zz secret') = 1, 'author must see own capsule';
  begin
    insert into public.posts (image_url, media_type, opens_at) values ('https://res.cloudinary.com/x/p.jpg','image', now() - interval '1 day');
    raise exception 'past date was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.posts (image_url, media_type, created_at) values ('https://res.cloudinary.com/x/p.jpg','image', now() - interval '9 days');
    raise exception 'created_at could be set';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.capsules select gen_random_uuid(), auth.uid(), now();
    raise exception 'capsules could be written directly';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('test.post', (select id::text from public.posts where caption = 'zz secret'), true);

-- B sees the countdown, but nothing inside.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ declare pid uuid := current_setting('test.post')::uuid; begin
  assert (select count(*) from public.posts where id = pid) = 0, 'locked post leaked';
  assert (select count(*) from public.capsules where post_id = pid) = 1, 'countdown missing';
  begin
    insert into public.likes (post_id) values (pid);
    raise exception 'spark on locked capsule';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.comments (post_id, body) values (pid, 'x');
    raise exception 'reply on locked capsule';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.saves (post_id) values (pid);
    raise exception 'keep on locked capsule';
  exception when insufficient_privilege then null; end;
end $$;

-- Time passes: it opens for everyone.
reset role;
update public.posts set created_at = now() - interval '2 days', opens_at = now() - interval '1 minute'
  where id = current_setting('test.post')::uuid;
set local role authenticated;
do $$ declare pid uuid := current_setting('test.post')::uuid; begin
  assert (select count(*) from public.posts where id = pid and published_at = opens_at) = 1, 'capsule did not open';
  insert into public.likes (post_id) values (pid);
  insert into public.comments (post_id, body) values (pid, 'x');
  insert into public.saves (post_id) values (pid);
end $$;
select 'all passed' as result;
rollback;
