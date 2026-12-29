-- 200 users, 300 meals each (3 a day for 100 days), 2 items per meal, 200 weights each.
insert into auth.users
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, '{"full_name":"Test","age":"60"}' from generate_series(1, 200) n;
insert into meal_logs (user_id, method, logged_at)
  select u.id, 'manual', now() - g * interval '8 hours' from auth.users u, generate_series(1, 300) g;
insert into meal_items (meal_id, food_name, sodium_mg) select m.id, 'Satay', 100 from meal_logs m, generate_series(1, 2);
insert into weight_history (user_id, weight_kg, recorded_at)
  select u.id, 60, current_date - g from auth.users u, generate_series(1, 200) g;
insert into medications (user_id, name) select id, 'x' from auth.users;
insert into user_fluids (user_id, day) select u.id, current_date - g from auth.users u, generate_series(1, 100) g;
insert into kb_chunks (content, source, embedding)
  select 'chunk ' || n, 'a.md', (select array_agg(random())::vector(384) from generate_series(1, 384) where n > 0)
  from generate_series(1, 500) n;
analyze;
