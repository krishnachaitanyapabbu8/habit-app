-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  type text not null default 'check' check (type in ('check', '369', 'levels', 'number')),
  levels int,
  unit text,
  target numeric,
  cue text,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.habit_logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null references public.habits on delete cascade,
  log_date date not null,
  value jsonb not null,
  primary key (habit_id, log_date)
);
create index habit_logs_user_date on public.habit_logs (user_id, log_date);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index tasks_user_pos on public.tasks (user_id, position);

create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  challenge_start date not null default '2026-12-14',
  wedding_date date not null default '2027-02-24',
  vision text not null default '',
  identity text not null default '',
  goals jsonb not null default '[]'::jsonb
);

alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.tasks enable row level security;
alter table public.settings enable row level security;

create policy "own habits" on public.habits for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own logs" on public.habit_logs for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks" on public.tasks for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own settings" on public.settings for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Daily journal: one note and mood (1-5) per day.
create table public.day_notes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null,
  note text not null default '',
  mood int check (mood between 1 and 5),
  primary key (user_id, log_date)
);
alter table public.day_notes enable row level security;
create policy "own notes" on public.day_notes for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
