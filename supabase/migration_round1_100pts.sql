-- Set default points to 100 and update all existing Round 1 quiz questions to 100 points.
-- Safe & idempotent. Run in Supabase Dashboard -> SQL Editor.

alter table public.quiz_questions
  alter column points set default 100;

update public.quiz_questions
set points = 100
where points <> 100;
