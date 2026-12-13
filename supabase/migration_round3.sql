-- Grand Tech AI — Round 3 Extension (Idempotent & Additive)
-- Preserves all existing Round 1 & Round 2 tables and data.
-- Run in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Qualification flag on teams (Admin marks qualified teams)
alter table public.teams
  add column if not exists round3_qualified boolean not null default false;

-- 2. Round 3 Card & Problem Number Assignments (stores ONLY card/problem numbers, not full statements)
create table if not exists public.round3_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  team_name text not null,
  selected_card_number integer not null unique,
  assigned_problem_number integer not null unique,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

grant usage on schema public to anon, authenticated;
grant select, insert, delete on table public.round3_assignments to anon, authenticated;

alter table public.round3_assignments enable row level security;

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

-- Enable Realtime on round3_assignments
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'round3_assignments'
  ) then
    alter publication supabase_realtime add table public.round3_assignments;
  end if;
end $$;

-- 3. Round 3 state & configurable card count stored cleanly in round_settings
-- description = 'locked' | 'unlocked' | 'active'
-- duration_minutes = random permutation seed
-- total_questions = configurable number of cards (default 16)
insert into public.round_settings (id, title, description, duration_minutes, total_questions)
values ('round3_config', 'Round 3 – Final Challenge', 'locked', 202601, 16)
on conflict (id) do nothing;
