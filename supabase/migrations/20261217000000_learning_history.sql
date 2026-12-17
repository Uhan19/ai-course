-- Each signed-in learner's saved progress, their flashcard rounds, and the lesson completions read from those rounds.
-- Row-level security lets a learner read and write only their own rows.

create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1048576),
  revision bigint not null default 1 check (revision > 0)
);

create table public.flashcard_rounds (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id text not null check (course_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  lesson_id text not null check (lesson_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  score integer not null check (score >= 0),
  total integer not null check (total between 1 and 1000),
  finished_at timestamptz not null,
  check (score <= total)
);

create index flashcard_rounds_by_learner on public.flashcard_rounds (user_id, finished_at desc);

-- A lesson is finished when its flashcards are first all marked, so its completion is its first round.
create view public.lesson_completions with (security_invoker = true) as
select distinct on (user_id, course_id, lesson_id)
  user_id,
  course_id,
  lesson_id,
  finished_at as completed_at,
  score,
  total
from public.flashcard_rounds
order by user_id, course_id, lesson_id, finished_at, id;

alter table public.progress enable row level security;
alter table public.flashcard_rounds enable row level security;

create policy "Learners read their own progress" on public.progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Learners save their own progress" on public.progress
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Learners update their own progress" on public.progress
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Learners read their own rounds" on public.flashcard_rounds
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Learners add their own rounds" on public.flashcard_rounds
  for insert to authenticated with check (user_id = (select auth.uid()));

revoke all on public.progress, public.flashcard_rounds, public.lesson_completions from anon, authenticated;
grant select, insert, update on public.progress to authenticated;
grant select, insert on public.flashcard_rounds to authenticated;
grant select on public.lesson_completions to authenticated;
