-- Learning goals. Run after schema.sql (SQL Editor > New query > Run). Safe to run again.

create table if not exists public.learning_goals (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
  -- A subject goal counts finished lessons. A goal without a subject is in the teacher's own words.
  category text check (category in ('alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life')),
  target integer,
  title text not null default '',
  due_date date not null,
  achieved_at timestamptz, -- own-words goals only; subject goals are worked out from the results
  created_at timestamptz not null default now(),
  constraint learning_goals_kind check (
    (category is not null and target is not null and target between 1 and 200 and title = '' and achieved_at is null)
    or (category is null and target is null and char_length(trim(title)) between 1 and 200)
  )
);
create index if not exists idx_goals_student on public.learning_goals(student_id);

alter table public.learning_goals enable row level security;
revoke all on public.learning_goals from anon;
grant select, insert, update, delete on public.learning_goals to authenticated;

-- The inner query obeys the students policies, so a goal is visible only with its student.
-- A child sees their subject goals, never the teacher's own-words ones.
drop policy if exists "goals_select_scoped" on public.learning_goals;
create policy "goals_select_scoped" on public.learning_goals
  for select to authenticated using (
    (category is not null or public.current_user_role() in ('teacher', 'parent', 'admin'))
    and exists (select 1 from public.students s where s.id = learning_goals.student_id)
  );

drop policy if exists "goals_manage_staff" on public.learning_goals;
create policy "goals_manage_staff" on public.learning_goals
  for all to authenticated using (
    public.current_user_role() in ('teacher', 'admin')
    and exists (select 1 from public.students s where s.id = learning_goals.student_id)
  ) with check (
    public.current_user_role() in ('teacher', 'admin')
    and exists (select 1 from public.students s where s.id = learning_goals.student_id)
  );
