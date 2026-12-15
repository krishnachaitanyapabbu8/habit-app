-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Gives every user a profile (email + display name) so you can tell whose rows are whose.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fill in everyone who signed up before this existed.
insert into public.profiles (id, email)
select id, email from auth.users on conflict (id) do nothing;

-- Handy for you in the SQL Editor (this runs with admin rights; the app itself can never see other people):
--   select p.email, p.display_name, n.log_date, n.mood, n.note
--   from public.day_notes n join public.profiles p on p.id = n.user_id order by n.log_date desc;
