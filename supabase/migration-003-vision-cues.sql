-- Run once in Supabase: SQL Editor > New query > paste > Run.
alter table public.habits add column if not exists cue text;
alter table public.settings
  add column if not exists vision text not null default '',
  add column if not exists identity text not null default '',
  add column if not exists goals jsonb not null default '[]'::jsonb;
