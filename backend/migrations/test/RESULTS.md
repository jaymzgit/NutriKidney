# Test of 004_indexes_rls.sql

Run on 2026-12-29 with `run.sh`: Postgres 17 with pgvector in Docker, a stub `auth` schema, 200 users, 60,000 meals, 120,000 meal items, 40,000 weights, 20,000 fluid days. Each query is one `EXPLAIN (ANALYZE, BUFFERS)` as a signed-in user, with warm caches, so differences of a millisecond or two are noise.

| Query | Before | After | Index used after |
|---|---|---|---|
| All meals with items (`fetchMeals`) | 18.1 ms | 20.2 ms | `idx_meal_logs_user_date`, `idx_meal_items_meal` |
| One day, one page (`GET /logs/meals`) | 0.29 ms | 0.48 ms | same two |
| Newest 60 weights (profile) | 0.77 ms | 1.13 ms | unique `(user_id, recorded_at)`, read backwards |
| One day of fluids | 0.06 ms | 0.07 ms | primary key |
| Count of meals, filtered by RLS only | 1.41 ms | 1.40 ms | `idx_meal_logs_user_date` |
| Insert 1,000 weights | 21.5 ms, 7,083 buffers | 23.1 ms, 5,064 buffers | one index fewer to update |

**This migration does not make the app faster.** Every query already had an index, which is why none is added. What it does:

- Drops three indexes nothing needs. Inserting weights touches 29% fewer buffers.
- Evaluates `auth.uid()` once per query instead of once per row (`InitPlan` in the plans). The stub `auth.uid()` is cheap and the queries already filter by user, so no gain shows here.
- States `WITH CHECK` on every policy and limits the policies to signed-in users.
- Fixes `search_path` on `handle_new_user`, which runs with the owner's rights.

`checks.sql` passed after running the migration twice: a user sees only their own rows, cannot insert for or hand a row to someone else, a signed-out request sees nothing, sign-up still creates the profile, deleting an account removes its rows, and `match_chunks` still answers. `schema.sql` refused to run on the seeded database.

Not tested: the live database, whose indexes and policies may differ from the files in this repo.
