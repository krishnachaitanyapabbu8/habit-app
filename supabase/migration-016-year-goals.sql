-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Goals you write down. (The extra habit columns below are optional and unused by the Goals tab;
-- grow_to lets a growing habit goal stop at a ceiling.)
create table if not exists public.year_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  target_date date,
  category text,
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.year_goals enable row level security;
drop policy if exists "own year goals" on public.year_goals;
create policy "own year goals" on public.year_goals for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Growth columns come from migration 008; repeated here so this file works on its own.
alter table public.habits
  add column if not exists grow_pct numeric,
  add column if not exists grow_from date,
  add column if not exists grow_to numeric,
  add column if not exists goal_id uuid references public.year_goals(id) on delete set null;
