-- ─────────────────────────────────────────────────────────────
-- Indexes, RLS policies and function search_path.
-- Run once in the Supabase SQL editor, after schema.sql,
-- migrations/002_user_fluids_settings.sql and rag/schema.sql.
--
-- Idempotent. Changes no rows and drops no table or column.
-- Take a backup first anyway. Tested with migrations/test/run.sh, which also
-- records the EXPLAIN ANALYZE before and after (migrations/test/RESULTS.md).
--
-- No index is added: every query in lib/*.ts, app/ and backend/ is already
-- covered by one of these, which stay:
--   idx_meal_logs_user_date (user_id, logged_at desc)
--       lib/mealsRepo.ts fetchMeals(), backend/routers/logs.py get_meals()
--   idx_meal_items_meal (meal_id)
--       the meal_items embed in both queries, delete by meal_id, the FK cascade
--   weight_history unique (user_id, recorded_at)
--       app/(tabs)/profile.tsx: newest 60 weights, and the upsert conflict target
--   user_fluids / user_settings primary keys
--       lib/cloudSync.ts
--   kb_chunks_embedding_idx (hnsw)
--       match_chunks()
--   idx_lab_results_user_date, idx_appointments_user_date
--       no screen reads these tables now, but user_id leads the index, so
--       deleting an account (on delete cascade) doesn't scan them
-- ─────────────────────────────────────────────────────────────

begin;
set local lock_timeout = '5s';  -- give up instead of queueing behind live traffic

-- ── 1. Redundant indexes (each one slows every insert) ──────

-- Same columns as the unique constraint, which Postgres can read backwards.
drop index if exists public.idx_weight_history_user_date;

-- Partial (ended_at is null): no query filters on it, and the cascade can't use
-- a partial index. Replaced by a plain one so account deletion is covered.
drop index if exists public.idx_medications_user_active;
do $$ begin
  if to_regclass('public.medications') is not null then
    create index if not exists idx_medications_user on public.medications (user_id);
  end if;
end $$;

-- Nothing filters on doc_id (rag/store.py deletes by source).
drop index if exists public.kb_chunks_doc_id_idx;

-- ── 2. RLS: (select auth.uid()) runs once per query, not once per row;
--      WITH CHECK is spelled out; anonymous requests are not considered ──

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('profiles',       'Users own their profile',        'id'),
      ('lab_results',    'Users own their lab results',    'user_id'),
      ('weight_history', 'Users own their weight history', 'user_id'),
      ('medications',    'Users own their medications',    'user_id'),
      ('appointments',   'Users own their appointments',   'user_id'),
      ('meal_logs',      'Users own their meal logs',      'user_id'),
      ('user_fluids',    'Users own their fluids',         'user_id'),
      ('user_settings',  'Users own their settings',       'user_id')
    ) as v(tbl, policy, col)
  loop
    if to_regclass('public.' || t.tbl) is null then
      raise notice 'skipping %: table does not exist', t.tbl;
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t.tbl);
    execute format('drop policy if exists %I on public.%I', t.policy, t.tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)',
      t.policy, t.tbl, t.col, t.col);
  end loop;
end $$;

alter table public.meal_items enable row level security;
drop policy if exists "Users own their meal items" on public.meal_items;
create policy "Users own their meal items" on public.meal_items for all to authenticated
  using (exists (
    select 1 from public.meal_logs m
    where m.id = meal_items.meal_id and m.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.meal_logs m
    where m.id = meal_items.meal_id and m.user_id = (select auth.uid())));

-- ── 3. search_path: a security definer function must not look names up in a
--      schema another role can write to. Both bodies only use public.* or
--      built-in names. ──

alter function public.handle_new_user() set search_path = '';
alter function public.handle_updated_at() set search_path = '';

commit;
