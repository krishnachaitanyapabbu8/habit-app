-- Run once in Supabase: SQL Editor > New query > paste > Run. Needs migration 016 first.
-- Goals get a status, and milestones with subtasks underneath them.
alter table public.year_goals
  add column if not exists status text not null default 'todo' check (status in ('todo', 'doing', 'done', 'hold'));
update public.year_goals set status = 'done' where done and status = 'todo';

-- One table for both levels: a milestone has no parent, a subtask points at its milestone.
create table if not exists public.goal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.year_goals(id) on delete cascade,
  parent_id uuid references public.goal_items(id) on delete cascade,
  title text not null,
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists goal_items_goal_idx on public.goal_items (goal_id);
alter table public.goal_items enable row level security;
drop policy if exists "own goal items" on public.goal_items;
create policy "own goal items" on public.goal_items for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
