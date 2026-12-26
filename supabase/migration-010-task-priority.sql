-- Optional urgency flag on tasks: null (none), 'low', 'med', or 'high'.
alter table public.tasks add column if not exists priority text check (priority in ('low', 'med', 'high'));
