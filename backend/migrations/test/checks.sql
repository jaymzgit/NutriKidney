-- Fails (exit code) when a rule is broken after the migration.
do $$
declare n int; plan text := ''; line text;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000007', true);
  select count(*) into n from meal_logs;  assert n = 300, 'own meals only';
  select count(*) into n from meal_items; assert n = 600, 'own items only';
  select count(*) into n from profiles;   assert n = 1, 'own profile only';
  select count(*) into n from kb_chunks;  assert n = 0, 'kb is backend only';
  insert into meal_logs (user_id, method) values ('00000000-0000-0000-0000-000000000007', 'manual');
  begin
    insert into meal_logs (user_id, method) values ('00000000-0000-0000-0000-000000000008', 'manual');
    assert false, 'insert for another user must fail';
  exception when insufficient_privilege then null; end;
  begin
    update meal_logs set user_id = '00000000-0000-0000-0000-000000000008' where user_id = '00000000-0000-0000-0000-000000000007';
    assert false, 'giving a meal to another user must fail';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub', '', true);
  select count(*) into n from meal_logs;  assert n = 0, 'signed out sees nothing';
  reset role;

  -- Sign-up trigger still works with the empty search_path.
  insert into auth.users values ('00000000-0000-0000-0000-000000009999', '{"full_name":"New","age":"61"}');
  assert (select age from profiles where full_name = 'New') = 61, 'sign-up creates the profile';
  assert (select count(*) from pg_proc where proname = 'handle_new_user' and proconfig = '{"search_path=\"\""}') = 1, 'search_path set';

  -- Deleting an account uses an index on every table that references it.
  set local enable_seqscan = off;
  for line in explain delete from medications where user_id = '00000000-0000-0000-0000-000000000007' loop plan := plan || line; end loop;
  assert plan like '%idx_medications_user%', 'medications cascade index';
  set local enable_seqscan = on;
  delete from auth.users where id = '00000000-0000-0000-0000-000000000007';
  assert (select count(*) from meal_logs where user_id = '00000000-0000-0000-0000-000000000007') = 0, 'cascade';
  assert (select count(*) from match_chunks((select embedding from kb_chunks limit 1), 5, 0.0)) = 5, 'match_chunks';
  raise notice 'all checks passed';
end $$;
