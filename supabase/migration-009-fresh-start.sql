-- Fresh start: streaks only count days from this date on. History is kept.
alter table public.settings add column if not exists streak_from date;
