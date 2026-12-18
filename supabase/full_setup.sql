-- ============================================================================
-- Grand Tech AI — Vice City Heist (Complete Unified Supabase Schema Setup)
-- Safe & idempotent for a brand-new Supabase project (Rounds 1, 2, and 3).
-- Run once in Supabase Dashboard -> SQL Editor.
-- Also enable Anonymous Sign-Ins under Authentication -> Providers -> Anonymous Sign-Ins.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Teams (Round 2 missions, Round 1 category lock, Round 3 qualification)
create table if not exists public.teams (
  id uuid primary key,
  name text not null,
  progress numeric not null default 0,
  missions_completed integer not null default 0,
  submitted boolean not null default false,
  created_at bigint not null,
  submitted_at bigint,
  manual_score integer not null default 0,
  quiz_category text check (quiz_category in ('first_year', 'second_year')),
  round3_qualified boolean not null default false,
  missions jsonb not null default '{}'::jsonb
);

alter table public.teams
  add column if not exists quiz_category text check (quiz_category in ('first_year', 'second_year'));

alter table public.teams
  add column if not exists round3_qualified boolean not null default false;

-- 2. Legacy Event Config (mirrored with event_state)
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

-- 3. Global Event State (Round 1 & Round 2 independent controls)
create table if not exists public.event_state (
  id text primary key,
  round1_status text not null default 'locked' check (round1_status in ('locked', 'unlocked', 'active', 'ended')),
  round1_started_at bigint,
  round1_duration_ms bigint not null default 1800000,
  round2_status text not null default 'locked' check (round2_status in ('locked', 'unlocked', 'active', 'ended')),
  round2_started_at bigint,
  round2_duration_ms bigint not null default 3600000,
  round2_paused_remaining_ms bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

insert into public.event_state (
  id, round1_status, round1_started_at, round1_duration_ms,
  round2_status, round2_started_at, round2_duration_ms, round2_paused_remaining_ms
)
values ('global', 'locked', null, 1800000, 'locked', null, 3600000, null)
on conflict (id) do nothing;

-- 4. Round Settings (Round 1 & 2 metadata, per-question timer, R1 category locks, Round 3 config)
create table if not exists public.round_settings (
  id text primary key,
  title text not null,
  description text not null,
  duration_minutes integer not null default 30,
  total_questions integer not null default 30,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

insert into public.round_settings (id, title, description, duration_minutes, total_questions)
values
  ('round1', 'Round 1 – Quiz', '30 rapid-fire AI, coding, and tech MCQs with per-question timer & auto-save.', 30, 30),
  ('round2', 'Round 2 – Vice City Heist', '8 non-linear Leonida district missions before the clock runs out.', 60, 8),
  ('round1_q_timer', 'Round 1 Per-Question Timer (sec)', 'Stores Round 1 per-question timer duration in seconds inside duration_minutes.', 60, 30),
  ('round1_cat_first_year', 'Round 1 First Year Status', 'unlocked', 60, 30),
  ('round1_cat_second_year', 'Round 1 Second Year Status', 'unlocked', 60, 30),
  ('round3_config', 'Round 3 – Final Challenge', 'unlocked', 202601, 15)
on conflict (id) do nothing;

-- 5. Server-Driven Round Timers
create table if not exists public.round_timers (
  round_name text primary key check (round_name in ('round1', 'round2')),
  configured_duration integer not null,
  remaining_time integer not null,
  started_at bigint,
  paused_at bigint,
  ended_at bigint,
  status text not null default 'idle' check (status in ('idle', 'running', 'paused', 'ended')),
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

insert into public.round_timers (round_name, configured_duration, remaining_time, started_at, paused_at, ended_at, status)
values
  ('round1', 1800, 1800, null, null, null, 'idle'),
  ('round2', 3600, 3600, null, null, null, 'idle')
on conflict (round_name) do nothing;

-- 6. Round 1 Quiz Attempts (stores results & snapshots; questions live in frontend code)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  team_name text not null,
  category text not null default 'first_year' check (category in ('first_year', 'second_year')),
  score integer not null default 0,
  manual_adjustment integer not null default 0,
  total_questions integer not null default 30,
  started_at bigint not null,
  submitted_at bigint,
  time_taken_sec integer not null default 0,
  completed boolean not null default false,
  answers_snapshot jsonb not null default '{}'::jsonb
);

alter table public.quiz_attempts
  add column if not exists category text not null default 'first_year'
  check (category in ('first_year', 'second_year'));

create index if not exists idx_quiz_attempts_category on public.quiz_attempts (category, score desc);

-- 7. Round 3 Card & Problem ID Assignments (stores ONLY team, card #, problem ID, timestamp)
create table if not exists public.round3_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  team_name text not null,
  selected_card_number integer not null unique,
  assigned_problem_number integer not null unique,
  assigned_problem_id text unique,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

alter table public.round3_assignments
  add column if not exists assigned_problem_id text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'round3_assignments_assigned_problem_id_key'
  ) then
    alter table public.round3_assignments
      add constraint round3_assignments_assigned_problem_id_key unique (assigned_problem_id);
  end if;
end $$;

-- 8. API Role Privileges
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.teams to anon, authenticated;
grant select, insert, update, delete on table public.event_config to anon, authenticated;
grant select, insert, update, delete on table public.event_state to anon, authenticated;
grant select, insert, update, delete on table public.round_settings to anon, authenticated;
grant select, insert, update, delete on table public.round_timers to anon, authenticated;
grant select, insert, update, delete on table public.quiz_attempts to anon, authenticated;
grant select, insert, delete on table public.round3_assignments to anon, authenticated;

-- 9. Enable Row Level Security
alter table public.teams enable row level security;
alter table public.event_config enable row level security;
alter table public.event_state enable row level security;
alter table public.round_settings enable row level security;
alter table public.round_timers enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.round3_assignments enable row level security;

-- 10. RLS Policies

-- teams
drop policy if exists "Read teams" on public.teams;
create policy "Read teams"
  on public.teams for select
  to anon, authenticated
  using (true);

drop policy if exists "Crews insert own team" on public.teams;
create policy "Crews insert own team"
  on public.teams for insert
  to authenticated
  with check (auth.uid() = id);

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

drop policy if exists "Admin delete teams" on public.teams;
create policy "Admin delete teams"
  on public.teams for delete
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- event_config
drop policy if exists "Read event_config" on public.event_config;
create policy "Read event_config"
  on public.event_config for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin insert event_config" on public.event_config;
create policy "Admin insert event_config"
  on public.event_config for insert
  to anon, authenticated
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

drop policy if exists "Admin update event_config" on public.event_config;
create policy "Admin update event_config"
  on public.event_config for update
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- event_state
drop policy if exists "Read event_state" on public.event_state;
create policy "Read event_state"
  on public.event_state for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin manage event_state" on public.event_state;
create policy "Admin manage event_state"
  on public.event_state for all
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- round_settings
drop policy if exists "Read round_settings" on public.round_settings;
create policy "Read round_settings"
  on public.round_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin manage round_settings" on public.round_settings;
create policy "Admin manage round_settings"
  on public.round_settings for all
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- round_timers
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

-- quiz_attempts
drop policy if exists "Read quiz_attempts" on public.quiz_attempts;
create policy "Read quiz_attempts"
  on public.quiz_attempts for select
  to anon, authenticated
  using (true);

drop policy if exists "Crews insert own quiz_attempt" on public.quiz_attempts;
create policy "Crews insert own quiz_attempt"
  on public.quiz_attempts for insert
  to authenticated
  with check (auth.uid() = team_id);

drop policy if exists "Crews or Admin update quiz_attempt" on public.quiz_attempts;
create policy "Crews or Admin update quiz_attempt"
  on public.quiz_attempts for update
  to anon, authenticated
  using (
    (auth.uid() = team_id and completed = false)
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    auth.uid() = team_id
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

drop policy if exists "Admin delete quiz_attempts" on public.quiz_attempts;
create policy "Admin delete quiz_attempts"
  on public.quiz_attempts for delete
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- round3_assignments
drop policy if exists "Read round3_assignments" on public.round3_assignments;
create policy "Read round3_assignments"
  on public.round3_assignments for select
  to anon, authenticated
  using (true);

drop policy if exists "Qualified crews insert own round3_assignment" on public.round3_assignments;
create policy "Qualified crews insert own round3_assignment"
  on public.round3_assignments for insert
  to authenticated
  with check (
    auth.uid() = team_id
    and exists (
      select 1 from public.teams t
      where t.id = team_id and t.round3_qualified = true
    )
  );

drop policy if exists "Admin delete round3_assignments" on public.round3_assignments;
create policy "Admin delete round3_assignments"
  on public.round3_assignments for delete
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- 11. Enable Realtime Broadcasts
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'teams'
  ) then
    alter publication supabase_realtime add table public.teams;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_config'
  ) then
    alter publication supabase_realtime add table public.event_config;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_state'
  ) then
    alter publication supabase_realtime add table public.event_state;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round_settings'
  ) then
    alter publication supabase_realtime add table public.round_settings;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round_timers'
  ) then
    alter publication supabase_realtime add table public.round_timers;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_attempts'
  ) then
    alter publication supabase_realtime add table public.quiz_attempts;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round3_assignments'
  ) then
    alter publication supabase_realtime add table public.round3_assignments;
  end if;
end $$;
