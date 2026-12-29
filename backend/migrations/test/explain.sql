-- The app's queries as one signed-in user (RLS on).
\pset footer off
\pset tuples_only on
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';
\set u '''00000000-0000-0000-0000-000000000007'''
\echo '## fetchMeals (lib/mealsRepo.ts): all meals with items'
explain (analyze, buffers, costs off) select m.id, m.logged_at, i.items from meal_logs m
  left join lateral (select json_agg(x) items from meal_items x where x.meal_id = m.id) i on true
  where m.user_id = :u order by m.logged_at desc;
\echo '## GET /logs/meals (backend/routers/logs.py): one day, one page'
explain (analyze, buffers, costs off) select m.id, m.logged_at, i.items from meal_logs m
  left join lateral (select json_agg(x) items from meal_items x where x.meal_id = m.id) i on true
  where m.user_id = :u and m.logged_at >= now() - interval '2 days' and m.logged_at < now() - interval '1 day'
  order by m.logged_at desc, m.id limit 200;
\echo '## fetchWeightHistory (app/(tabs)/profile.tsx): newest 60'
explain (analyze, buffers, costs off) select id, weight_kg, recorded_at from weight_history
  where user_id = :u order by recorded_at desc limit 60;
\echo '## pullFluids (lib/cloudSync.ts)'
explain (analyze, buffers, costs off) select entries from user_fluids where user_id = :u and day = current_date - 1;
\echo '## count without a user filter: RLS alone decides'
explain (analyze, buffers, costs off) select count(*) from meal_logs;
reset role;
\echo '## insert 1000 weights (index upkeep)'
begin;
explain (analyze, buffers, costs off) insert into weight_history (user_id, weight_kg, recorded_at)
  select '00000000-0000-0000-0000-000000000007', 60, current_date + g from generate_series(1, 1000) g;
rollback;
