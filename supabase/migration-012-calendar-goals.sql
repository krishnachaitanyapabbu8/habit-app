-- Multiple calendar goals instead of one shared range: each goal gets its own from/to dates and its
-- own struck-off days. Safe to run whether or not migration-011 was applied first.

alter table public.settings add column if not exists calendar_from date;
alter table public.settings add column if not exists calendar_to date;
alter table public.settings add column if not exists calendar_label text;

create table if not exists public.calendar_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null default '',
  from_date date not null,
  to_date date not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.calendar_goals enable row level security;
drop policy if exists "own calendar goals" on public.calendar_goals;
create policy "own calendar goals" on public.calendar_goals for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Carry over anyone's existing single range (migration-011) as their first goal.
insert into public.calendar_goals (user_id, label, from_date, to_date, position)
select user_id, coalesce(calendar_label, ''), calendar_from, calendar_to, 0
from public.settings
where calendar_from is not null and calendar_to is not null;

-- calendar_strikes moves from one row per date to one row per (goal, date).
alter table public.calendar_strikes add column if not exists goal_id uuid references public.calendar_goals on delete cascade;

update public.calendar_strikes cs
set goal_id = cg.id
from public.calendar_goals cg
where cs.goal_id is null and cg.user_id = cs.user_id and cg.position = 0;

-- A strike with nowhere to belong (no range was ever set) can't be shown anywhere; drop it.
delete from public.calendar_strikes where goal_id is null;

alter table public.calendar_strikes alter column goal_id set not null;
alter table public.calendar_strikes drop constraint if exists calendar_strikes_pkey;
alter table public.calendar_strikes add primary key (user_id, goal_id, log_date);

-- The old single-range columns on settings are no longer read; left in place rather than dropped.
