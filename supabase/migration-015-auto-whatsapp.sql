-- Repeat reminders: automatic advance + WhatsApp messages, all inside Supabase.
-- Run after migration-014. Safe to run more than once.
--
-- WhatsApp goes through CallMeBot (https://www.callmebot.com/blog/free-api-whatsapp-messages/), a free
-- personal-use service: you message its bot once to get an API key, then Supabase calls its URL each morning.

alter table public.repeat_reminders add column if not exists auto_advance boolean not null default true;
alter table public.repeat_reminders add column if not exists last_notified date;

create table if not exists public.notify_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  whatsapp_phone text,
  whatsapp_apikey text,
  whatsapp_on boolean not null default false
);
alter table public.notify_settings enable row level security;
drop policy if exists "own notify settings" on public.notify_settings;
create policy "own notify settings" on public.notify_settings for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Sends one WhatsApp text. Internal only: nobody but the database owner can call it.
create or replace function public.wa_send(p_phone text, p_key text, p_text text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_get(
    url := 'https://api.callmebot.com/whatsapp.php',
    params := jsonb_build_object('phone', p_phone, 'text', p_text, 'apikey', p_key)
  );
end $$;
revoke all on function public.wa_send(text, text, text) from public, anon, authenticated;

-- Runs every morning: (1) moves auto-advance reminders past any due dates that have gone by,
-- counting each as done; (2) WhatsApps everyone whose reminder is due today or overdue.
create or replace function public.run_repeat_reminders()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  r record;
  d date := (now() at time zone 'Asia/Kolkata')::date;
  steps int;
  msg text;
begin
  for r in
    select * from public.repeat_reminders
    where auto_advance and next_date < d and (total is null or done_count < total)
  loop
    steps := ((d - 1 - r.next_date) / r.every_days) + 1;                -- due dates that have already passed
    if r.total is not null then steps := least(steps, r.total - r.done_count); end if;
    update public.repeat_reminders
       set done_count = done_count + steps,
           last_done = r.next_date + (steps - 1) * r.every_days,
           next_date = r.next_date + steps * r.every_days
     where id = r.id;
  end loop;

  for r in
    select rr.id, rr.label, rr.next_date, rr.done_count, rr.total, n.whatsapp_phone, n.whatsapp_apikey
    from public.repeat_reminders rr
    join public.notify_settings n on n.user_id = rr.user_id
    where n.whatsapp_on and coalesce(n.whatsapp_phone, '') <> '' and coalesce(n.whatsapp_apikey, '') <> ''
      and rr.next_date <= d
      and (rr.total is null or rr.done_count < rr.total)
      and (rr.last_notified is null or rr.last_notified < d)
  loop
    msg := 'Daily Arc reminder: ' || coalesce(nullif(r.label, ''), 'Reminder')
      || case when r.next_date = d then ' is due today' else ' was due ' || (d - r.next_date) || ' day(s) ago' end
      || case when r.total is not null then ' (' || (r.done_count + 1) || ' of ' || r.total || ')' else '' end
      || '.';
    perform public.wa_send(r.whatsapp_phone, r.whatsapp_apikey, msg);
    update public.repeat_reminders set last_notified = d where id = r.id;
  end loop;
end $$;
revoke all on function public.run_repeat_reminders() from public, anon, authenticated;

-- "Send a test message" button in Settings: only ever sends to the caller's own saved number.
create or replace function public.send_test_whatsapp()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare n record;
begin
  select * into n from public.notify_settings where user_id = auth.uid();
  if n.user_id is null or coalesce(n.whatsapp_phone, '') = '' or coalesce(n.whatsapp_apikey, '') = '' then
    raise exception 'Save your WhatsApp number and API key first';
  end if;
  perform public.wa_send(n.whatsapp_phone, n.whatsapp_apikey, 'Daily Arc: WhatsApp reminders are working.');
end $$;
revoke all on function public.send_test_whatsapp() from public, anon;
grant execute on function public.send_test_whatsapp() to authenticated;

-- 09:00 India time = 03:30 UTC, every day.
do $$ begin perform cron.unschedule('daily-arc-repeat-reminders'); exception when others then null; end $$;
select cron.schedule('daily-arc-repeat-reminders', '30 3 * * *', $$select public.run_repeat_reminders()$$);
