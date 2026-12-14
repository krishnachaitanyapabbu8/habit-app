-- Already ran schema.sql earlier? Run just this once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.day_notes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null,
  note text not null default '',
  mood int check (mood between 1 and 5),
  primary key (user_id, log_date)
);
alter table public.day_notes enable row level security;
drop policy if exists "own notes" on public.day_notes;
create policy "own notes" on public.day_notes for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
