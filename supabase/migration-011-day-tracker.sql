-- A general countdown calendar: pick a from/to date range, then strike off each day as it passes.
alter table public.settings add column if not exists calendar_from date;
alter table public.settings add column if not exists calendar_to date;
alter table public.settings add column if not exists calendar_label text;

create table if not exists public.calendar_strikes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null,
  primary key (user_id, log_date)
);
alter table public.calendar_strikes enable row level security;
drop policy if exists "own calendar strikes" on public.calendar_strikes;
create policy "own calendar strikes" on public.calendar_strikes for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
