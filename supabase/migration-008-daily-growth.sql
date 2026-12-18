-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Lets a Number habit grow its daily goal by a percentage each day (the "1% better" plan).
alter table public.habits
  add column if not exists grow_pct numeric,
  add column if not exists grow_from date;
