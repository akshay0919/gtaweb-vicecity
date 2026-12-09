-- Grand Tech AI — Server-Driven Round Timers Migration (Idempotent & Additive)
-- Preserves all existing tables (`teams`, `event_config`, `quiz_questions`, `quiz_attempts`, `quiz_answers`, `round_settings`, `event_state`).
-- Run in Supabase Dashboard -> SQL Editor.

create table if not exists public.round_timers (
  round_name text primary key check (round_name in ('round1', 'round2')),
  configured_duration integer not null, -- seconds (e.g. 1800 = 30m, 3600 = 60m)
  remaining_time integer not null,      -- remaining seconds at start/pause/reset
  started_at bigint,                    -- epoch ms when running segment started
  paused_at bigint,                     -- epoch ms when paused
  ended_at bigint,                      -- epoch ms when ended
  status text not null default 'idle' check (status in ('idle', 'running', 'paused', 'ended')),
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

insert into public.round_timers (round_name, configured_duration, remaining_time, started_at, paused_at, ended_at, status)
values
  ('round1', 1800, 1800, null, null, null, 'idle'),
  ('round2', 3600, 3600, null, null, null, 'idle')
on conflict (round_name) do nothing;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.round_timers to anon, authenticated;

alter table public.round_timers enable row level security;

drop policy if exists "Read round_timers" on public.round_timers;
create policy "Read round_timers"
  on public.round_timers for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin manage round_timers" on public.round_timers;
create policy "Admin manage round_timers"
  on public.round_timers for all
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'round_timers'
  ) then
    alter publication supabase_realtime add table public.round_timers;
  end if;
end $$;
