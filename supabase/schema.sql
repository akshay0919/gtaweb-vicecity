-- Grand Tech AI — Vice City Heist (Supabase PostgreSQL Schema)
-- Safe to run multiple times (idempotent). Run in Supabase Dashboard -> SQL Editor.
-- Also enable Anonymous Sign-Ins under Authentication -> Providers -> Anonymous Sign-Ins.

create table if not exists public.teams (
  id uuid primary key,
  name text not null,
  progress numeric not null default 0,
  missions_completed integer not null default 0,
  submitted boolean not null default false,
  created_at bigint not null,
  submitted_at bigint,
  manual_score integer not null default 0,
  missions jsonb not null default '{}'::jsonb
);

create table if not exists public.event_config (
  id text primary key,
  status text not null default 'waiting',
  started_at bigint,
  duration_ms bigint not null default 3600000,
  paused_remaining_ms bigint
);

insert into public.event_config (id, status, started_at, duration_ms, paused_remaining_ms)
values ('config', 'waiting', null, 3600000, null)
on conflict (id) do nothing;

-- Grant table privileges to Supabase API roles (required alongside RLS policies)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.teams to anon, authenticated;
grant select, insert, update, delete on table public.event_config to anon, authenticated;

-- Enable Row Level Security
alter table public.teams enable row level security;
alter table public.event_config enable row level security;

-- Teams policies:
-- Anyone with app access can read the live leaderboard
drop policy if exists "Authenticated read teams" on public.teams;
drop policy if exists "Read teams" on public.teams;
create policy "Read teams"
  on public.teams for select
  to anon, authenticated
  using (true);

-- Crews can insert their own row matching auth.uid()
drop policy if exists "Crews insert own team" on public.teams;
create policy "Crews insert own team"
  on public.teams for insert
  to authenticated
  with check (auth.uid() = id);

-- Crews can update their own row; non-anonymous Admin users (or Passcode Admin) can update any row
drop policy if exists "Crews or Admin update team" on public.teams;
create policy "Crews or Admin update team"
  on public.teams for update
  to anon, authenticated
  using (
    auth.uid() = id
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    auth.uid() = id
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

-- Non-anonymous Admin users (or Passcode Admin) can delete teams
drop policy if exists "Admin delete teams" on public.teams;
create policy "Admin delete teams"
  on public.teams for delete
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- Event Config policies:
-- Everyone can read event status/countdown
drop policy if exists "Authenticated read event_config" on public.event_config;
drop policy if exists "Read event_config" on public.event_config;
create policy "Read event_config"
  on public.event_config for select
  to anon, authenticated
  using (true);

-- Non-anonymous Admin users (or Passcode Admin) can control event_config (Start / Pause / End / Reset)
drop policy if exists "Admin write event_config" on public.event_config;
drop policy if exists "Admin insert event_config" on public.event_config;
drop policy if exists "Admin update event_config" on public.event_config;
create policy "Admin insert event_config"
  on public.event_config for insert
  to anon, authenticated
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

create policy "Admin update event_config"
  on public.event_config for update
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- Enable Realtime broadcasts for teams and event_config (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'teams'
  ) then
    alter publication supabase_realtime add table public.teams;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'event_config'
  ) then
    alter publication supabase_realtime add table public.event_config;
  end if;
end $$;
