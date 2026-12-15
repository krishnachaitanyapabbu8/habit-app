-- Run once in Supabase: SQL Editor > New query > paste > Run.
alter table public.habits add column if not exists health_key text;
alter table public.settings add column if not exists sync_token text;

-- Called by the iPhone Shortcut. The secret token identifies the user; it only ever writes numbers
-- into that user's habits whose health_key matches a metric name.
create or replace function public.sync_health(p_token text, p_date date, p_metrics jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  n int := 0;
  k text;
  v text;
  hid uuid;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'invalid token'; end if;
  select user_id into uid from public.settings where sync_token = p_token;
  if uid is null then raise exception 'invalid token'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 30 then
    raise exception 'date out of range';
  end if;
  for k, v in select key, value from jsonb_each_text(p_metrics) loop
    if v !~ '^-?[0-9]+(\.[0-9]+)?$' then continue; end if;
    for hid in select id from public.habits where user_id = uid and health_key = k loop
      insert into public.habit_logs (user_id, habit_id, log_date, value)
      values (uid, hid, p_date, to_jsonb(v::numeric))
      on conflict (habit_id, log_date) do update set value = excluded.value;
      n := n + 1;
    end loop;
  end loop;
  return n;
end;
$$;

revoke all on function public.sync_health(text, date, jsonb) from public;
grant execute on function public.sync_health(text, date, jsonb) to anon, authenticated;
