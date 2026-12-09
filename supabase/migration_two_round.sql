-- Grand Tech AI — Two-Round Extension Migration (Additive & Idempotent)
-- Preserves existing Round 2 tables (`teams`, `event_config`) without modification.
-- Run this in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Round 1 Quiz Questions
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  order_index integer not null default 0,
  question text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  correct_option text not null check (correct_option in ('A', 'B', 'C', 'D')),
  points integer not null default 100,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- 2. Round 1 Quiz Attempts (one attempt per team)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  team_name text not null,
  score integer not null default 0,
  manual_adjustment integer not null default 0,
  total_questions integer not null default 30,
  started_at bigint not null,
  submitted_at bigint,
  time_taken_sec integer not null default 0,
  completed boolean not null default false,
  answers_snapshot jsonb not null default '{}'::jsonb
);

-- 3. Round 1 Quiz Answers (normalized per-question autosave)
create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  selected_option text not null check (selected_option in ('A', 'B', 'C', 'D')),
  is_correct boolean not null default false,
  updated_at bigint not null,
  unique (attempt_id, question_id)
);

-- 4. Round Settings (configurable durations & descriptions)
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
  ('round1', 'Round 1 – Quiz', '30 rapid-fire AI, coding, and tech MCQs with live auto-save.', 30, 30),
  ('round2', 'Round 2 – Vice City Heist', '8 non-linear Leonida district missions before the clock runs out.', 60, 8)
on conflict (id) do nothing;

-- 5. Global Event State (independent Locked / Unlocked / Active / Ended per round)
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

-- Grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.quiz_questions to anon, authenticated;
grant select, insert, update, delete on table public.quiz_attempts to anon, authenticated;
grant select, insert, update, delete on table public.quiz_answers to anon, authenticated;
grant select, insert, update, delete on table public.round_settings to anon, authenticated;
grant select, insert, update, delete on table public.event_state to anon, authenticated;

-- Enable RLS
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.round_settings enable row level security;
alter table public.event_state enable row level security;

-- quiz_questions policies
drop policy if exists "Read quiz_questions" on public.quiz_questions;
create policy "Read quiz_questions"
  on public.quiz_questions for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin manage quiz_questions" on public.quiz_questions;
create policy "Admin manage quiz_questions"
  on public.quiz_questions for all
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- quiz_attempts policies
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

-- quiz_answers policies
drop policy if exists "Read quiz_answers" on public.quiz_answers;
create policy "Read quiz_answers"
  on public.quiz_answers for select
  to anon, authenticated
  using (true);

drop policy if exists "Crews insert own quiz_answers" on public.quiz_answers;
create policy "Crews insert own quiz_answers"
  on public.quiz_answers for insert
  to authenticated
  with check (auth.uid() = team_id);

drop policy if exists "Crews or Admin update quiz_answers" on public.quiz_answers;
create policy "Crews or Admin update quiz_answers"
  on public.quiz_answers for update
  to anon, authenticated
  using (
    auth.uid() = team_id
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    auth.uid() = team_id
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

drop policy if exists "Admin delete quiz_answers" on public.quiz_answers;
create policy "Admin delete quiz_answers"
  on public.quiz_answers for delete
  to anon, authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- round_settings policies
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

-- event_state policies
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

-- Enable Realtime on all 5 new tables (static & idempotent)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_questions'
  ) then
    alter publication supabase_realtime add table public.quiz_questions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_attempts'
  ) then
    alter publication supabase_realtime add table public.quiz_attempts;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_answers'
  ) then
    alter publication supabase_realtime add table public.quiz_answers;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round_settings'
  ) then
    alter publication supabase_realtime add table public.round_settings;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_state'
  ) then
    alter publication supabase_realtime add table public.event_state;
  end if;
end $$;

-- Seed 30 default Round 1 questions only when quiz_questions is empty
do $$
begin
  if not exists (select 1 from public.quiz_questions limit 1) then
    insert into public.quiz_questions (order_index, question, option_a, option_b, option_c, option_d, correct_option, points)
    values
      (1, 'Which data structure operates strictly on a Last-In, First-Out (LIFO) principle?', 'Queue', 'Stack', 'Linked List', 'Binary Heap', 'B', 100),
      (2, 'What is the worst-case time complexity of Binary Search on a sorted array of n elements?', 'O(n)', 'O(n log n)', 'O(log n)', 'O(1)', 'C', 100),
      (3, 'In HTTP, which status code indicates that a new resource has been successfully created?', '200 OK', '201 Created', '204 No Content', '301 Moved Permanently', 'B', 100),
      (4, 'Which SQL clause is used to filter grouped rows after an aggregate function like COUNT()?', 'WHERE', 'ORDER BY', 'HAVING', 'DISTINCT', 'C', 100),
      (5, 'In Python, what is the output of: len({1, 2, 2, 3, 3, 3})?', '6', '4', '3', 'Error', 'C', 100),
      (6, 'What does "LLM" stand for in modern Generative AI?', 'Linear Logic Machine', 'Large Language Model', 'Layered Learning Matrix', 'Local Latent Memory', 'B', 100),
      (7, 'Which protocol is responsible for translating human-readable domain names into IP addresses?', 'DHCP', 'FTP', 'DNS', 'SMTP', 'C', 100),
      (8, 'In Git, which command creates a new branch and immediately switches to it?', 'git checkout -b feature', 'git branch -d feature', 'git merge feature', 'git clone feature', 'A', 100),
      (9, 'What is the decimal value of the 8-bit binary number 00101010?', '38', '42', '44', '52', 'B', 100),
      (10, 'Which neural network architecture introduced the Self-Attention mechanism in 2017?', 'CNN', 'LSTM', 'Transformer', 'GAN', 'C', 100),
      (11, 'In JavaScript, what does typeof null evaluate to?', '"null"', '"undefined"', '"object"', '"number"', 'C', 100),
      (12, 'Which sorting algorithm has an average-case time complexity of O(n log n) and uses divide-and-conquer?', 'Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Selection Sort', 'C', 100),
      (13, 'What does ACID stand for in relational database transactions?', 'Atomicity, Consistency, Isolation, Durability', 'Access, Control, Integrity, Data', 'Async, Cache, Index, Distribution', 'Auth, Commit, Insert, Delete', 'A', 100),
      (14, 'In React, which hook is primarily used to synchronize a component with an external system or subscription?', 'useMemo', 'useEffect', 'useRef', 'useReducer', 'B', 100),
      (15, 'Which AI technique connects an LLM to an external vector database to ground answers in factual documents?', 'Dropout', 'Retrieval-Augmented Generation (RAG)', 'Backpropagation', 'Batch Normalization', 'B', 100),
      (16, 'How many bits are in an IPv4 address?', '16 bits', '32 bits', '64 bits', '128 bits', 'B', 100),
      (17, 'In C programming, what operator returns the memory address of a variable?', '*', '->', '&', '%', 'C', 100),
      (18, 'Which graph traversal algorithm uses a Queue to explore neighbors level by level?', 'Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Topological Sort', 'Kruskal''s Algorithm', 'B', 100),
      (19, 'What is "Prompt Injection" in AI security?', 'Speeding up GPU inference with quantization', 'Crafting adversarial inputs that override system instructions', 'Compressing token embeddings for storage', 'Fine-tuning a model on synthetic data', 'B', 100),
      (20, 'Which CSS layout module is specifically designed for two-dimensional rows and columns?', 'Flexbox', 'CSS Grid', 'Float', 'Position Sticky', 'B', 100),
      (21, 'What is the output of console.log(2 + "2" - 1) in JavaScript?', '"221"', '21', '3', 'NaN', 'B', 100),
      (22, 'Which port number does HTTPS use by default?', '22', '80', '443', '8080', 'C', 100),
      (23, 'In Object-Oriented Programming, hiding internal state and exposing public methods is called:', 'Polymorphism', 'Inheritance', 'Encapsulation', 'Recursion', 'C', 100),
      (24, 'In supervised machine learning, what problem occurs when a model memorizes training noise and fails on new data?', 'Underfitting', 'Overfitting', 'Tokenization', 'Gradient Clipping', 'B', 100),
      (25, 'Which Linux command displays currently running processes in real time?', 'chmod', 'grep', 'top', 'mkdir', 'C', 100),
      (26, 'What is the average-case lookup time complexity of a well-distributed Hash Table?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'A', 100),
      (27, 'Which HTTP method is idempotent and typically used to replace an entire existing resource?', 'POST', 'PUT', 'CONNECT', 'TRACE', 'B', 100),
      (28, 'What does a JWT (JSON Web Token) consist of?', 'Header, Payload, Signature', 'Username, Salt, Hash', 'Public Key, Private Key, Nonce', 'Method, Path, Body', 'A', 100),
      (29, 'In AI temperature sampling, setting temperature close to 0 makes model outputs:', 'More random and chaotic', 'More deterministic and focused', 'Twice as long', 'Encrypted', 'B', 100),
      (30, 'Which SQL keyword prevents duplicate rows from appearing in a SELECT result set?', 'UNIQUE', 'GROUP', 'DISTINCT', 'LIMIT', 'C', 100);
  end if;
end $$;
