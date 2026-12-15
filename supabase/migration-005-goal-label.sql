-- Run once in Supabase: SQL Editor > New query > paste > Run.
alter table public.settings add column if not exists goal_label text;
