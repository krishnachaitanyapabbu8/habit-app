-- Run once in Supabase: SQL Editor > New query > paste > Run.
alter table public.habits add column if not exists plan jsonb;
