-- Optional per-goal setting: automatically strike off a day once it's in the past, no tapping needed.
alter table public.calendar_goals add column if not exists auto_strike boolean not null default false;
