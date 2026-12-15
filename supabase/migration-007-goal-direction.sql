-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- "min" = reach at least the goal (steps); "max" = stay at or below it (weight).
alter table public.habits add column if not exists goal_dir text check (goal_dir in ('min', 'max'));
