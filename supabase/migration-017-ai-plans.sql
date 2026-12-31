-- Run once in Supabase: SQL Editor > New query > paste > Run. Needs migration 016 first.
-- AI-written plans for yearly goals: the plan is stored on the goal so it is generated once, not on every visit,
-- plus a daily limit per person so the AI key (which you pay for) can't be run up.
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
