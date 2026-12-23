-- ─────────────────────────────────────────────────────────────
-- PLAN.md 8.15 — fluids, meal plan and imported recipes in Supabase.
-- Run once in the Supabase SQL editor. Idempotent. The app keeps working
-- (phone-only) until this is run.
-- ─────────────────────────────────────────────────────────────

create table if not exists user_fluids (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  entries    jsonb not null default '[]'::jsonb,   -- mL per drink, in order
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table user_fluids enable row level security;
drop policy if exists "Users own their fluids" on user_fluids;
create policy "Users own their fluids" on user_fluids for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists user_settings (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  fluid_goal_ml    int,
  meal_plan        jsonb,   -- {breakfast, lunch, dinner, snack} recipe ids
  imported_recipes jsonb,   -- ImportedRecipe[]
  updated_at       timestamptz not null default now()
);
alter table user_settings enable row level security;
drop policy if exists "Users own their settings" on user_settings;
create policy "Users own their settings" on user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
