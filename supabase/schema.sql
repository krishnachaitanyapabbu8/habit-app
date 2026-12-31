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
  health_key text,
  grow_pct numeric,
  grow_from date,
  goal_dir text check (goal_dir in ('min', 'max')),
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
  priority text check (priority in ('low', 'med', 'high')),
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
  goals jsonb not null default '[]'::jsonb,
  sync_token text,
  goal_label text,
  streak_from date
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

-- A day-tracker calendar: any number of goals, each with its own from/to range, each day strikeable.
create table public.calendar_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null default '',
  from_date date not null,
  to_date date not null,
  auto_strike boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.calendar_goals enable row level security;
create policy "own calendar goals" on public.calendar_goals for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.calendar_strikes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.calendar_goals on delete cascade,
  log_date date not null,
  primary key (user_id, goal_id, log_date)
);
alter table public.calendar_strikes enable row level security;
create policy "own calendar strikes" on public.calendar_strikes for all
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

-- Called by the iPhone Shortcut. The secret token identifies the user; it only ever writes numbers
-- into that user's habits whose health_key matches a metric name.
create or replace function public.sync_health(p_token text, p_date date, p_metrics jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  n int := 0;
  k text;
  v text;
  hid uuid;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'invalid token'; end if;
  select user_id into uid from public.settings where sync_token = p_token;
  if uid is null then raise exception 'invalid token'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 30 then
    raise exception 'date out of range';
  end if;
  for k, v in select key, value from jsonb_each_text(p_metrics) loop
    if v !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
    for hid in select id from public.habits where user_id = uid and health_key = k loop
      insert into public.habit_logs (user_id, habit_id, log_date, value)
      values (uid, hid, p_date, to_jsonb(v::numeric))
      on conflict (habit_id, log_date) do update set value = excluded.value;
      n := n + 1;
    end loop;
  end loop;
  return n;
end;
$$;

revoke all on function public.sync_health(text, date, jsonb) from public;
grant execute on function public.sync_health(text, date, jsonb) to anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fill in everyone who signed up before this existed.
insert into public.profiles (id, email)
select id, email from auth.users on conflict (id) do nothing;


-- migration-014: repeating reminders
create table if not exists public.repeat_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null default '',
  next_date date not null,
  every_days int not null default 15 check (every_days > 0),
  total int check (total is null or total > 0),
  done_count int not null default 0,
  last_done date,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.repeat_reminders enable row level security;
drop policy if exists "own repeat reminders" on public.repeat_reminders;
create policy "own repeat reminders" on public.repeat_reminders for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- migration-015: auto-advance + WhatsApp. See supabase/migration-015-auto-whatsapp.sql for the functions and the cron job.
alter table public.repeat_reminders add column if not exists auto_advance boolean not null default true;
alter table public.repeat_reminders add column if not exists last_notified date;
create table if not exists public.notify_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  whatsapp_phone text,
  whatsapp_apikey text,
  whatsapp_on boolean not null default false
);
alter table public.notify_settings enable row level security;
drop policy if exists "own notify settings" on public.notify_settings;
create policy "own notify settings" on public.notify_settings for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));


-- migration-016: yearly goals + Atomic Habits plans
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
alter table public.habits
  add column if not exists grow_pct numeric,
  add column if not exists grow_from date,
  add column if not exists grow_to numeric,
  add column if not exists goal_id uuid references public.year_goals(id) on delete set null;


-- migration-017: AI plans (see supabase/migration-017-ai-plans.sql)
alter table public.year_goals
  add column if not exists ai_plan jsonb,
  add column if not exists ai_notes text;

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
-- No policies on purpose: people can't read or edit their own count; only use_ai_quota() below touches it.

-- Counts one AI plan for the signed-in user today (India time). Returns false once they hit the daily limit (15).
-- The limit is fixed in here, not passed in, so it can't be raised from the browser.
create or replace function public.use_ai_quota() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  d date := (now() at time zone 'Asia/Kolkata')::date;
  c int;
begin
  if uid is null then return false; end if;
  insert into public.ai_usage (user_id, day, n) values (uid, d, 1)
  on conflict (user_id, day) do update set n = public.ai_usage.n + 1 where public.ai_usage.n < 15
  returning n into c;
  return c is not null;
end $$;
revoke all on function public.use_ai_quota() from public, anon;
grant execute on function public.use_ai_quota() to authenticated;

-- Gives one plan back when the AI call failed, so an error doesn't cost the person a try.
create or replace function public.refund_ai_quota() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.ai_usage set n = greatest(n - 1, 0)
  where user_id = auth.uid() and day = (now() at time zone 'Asia/Kolkata')::date;
end $$;
revoke all on function public.refund_ai_quota() from public, anon;
grant execute on function public.refund_ai_quota() to authenticated;
