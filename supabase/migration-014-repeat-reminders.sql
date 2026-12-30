-- Repeating reminders, e.g. "change the aligner every 15 days". Marking one done reschedules the next
-- date from the day you actually did it. Optional total stops it after N times (e.g. 24 aligners).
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
