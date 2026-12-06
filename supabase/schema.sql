-- BrightSteps (Project ID: 25SCP06)
-- Interactive Computer-Based Learning Tool for Students with Intellectual Disabilities
-- Supabase PostgreSQL Schema & Row Level Security (RLS)

create extension if not exists "pgcrypto";

-- 1. USERS
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text unique not null,
  password_hash text, -- Managed by Supabase Auth; optional metadata hash placeholder
  role text not null check (role in ('student', 'teacher', 'parent', 'admin')),
  consent_accepted boolean not null default false,
  consent_updated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. STUDENTS
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  login_email text default '',
  name text not null,
  avatar text not null default 'owl',
  age_group text not null check (age_group in ('5-7', '8-10', '11-13', '14-17', '18+')),
  learning_level text not null default 'beginner' check (learning_level in ('beginner', 'intermediate', 'advanced')),
  support_notes text default '',
  preferred_activities text[] not null default array['alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life'],
  assigned_modules text[] not null default array['alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life'],
  adaptive_enabled boolean not null default true,
  consecutive_correct integer not null default 0,
  consecutive_incorrect integer not null default 0,
  streak_days integer not null default 1,
  teacher_id uuid references public.users(id) on delete set null,
  parent_id uuid references public.users(id) on delete set null,
  caregiver_contact text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. LESSONS
create table if not exists public.lessons (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  category text not null check (category in ('alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life')),
  sub_category text default '',
  description text not null,
  difficulty_level text not null default 'beginner' check (difficulty_level in ('beginner', 'intermediate', 'advanced')),
  lesson_content jsonb not null default '{}'::jsonb,
  audio_reference text not null default '',
  image_reference text not null default '',
  is_enabled boolean not null default true,
  order_index integer not null default 0,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. ACTIVITIES
create table if not exists public.activities (
  id text primary key default gen_random_uuid()::text,
  lesson_id text not null,
  activity_type text not null check (activity_type in ('multiple_choice', 'matching', 'identify_object', 'counting', 'sequence')),
  question text not null,
  options jsonb not null default '[]'::jsonb,
  correct_answer jsonb not null,
  hint_text text not null default 'Take your time! Look closely at the picture.',
  difficulty_level text not null default 'beginner' check (difficulty_level in ('beginner', 'intermediate', 'advanced')),
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. LEARNING RECORDS
create table if not exists public.learning_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  lesson_id text not null,
  activity_id text,
  category text not null check (category in ('alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life')),
  activity_name text not null,
  score integer not null check (score >= 0 and score <= 100),
  attempts integer not null default 1 check (attempts >= 1),
  correct_count integer not null default 0,
  incorrect_count integer not null default 0,
  time_taken integer not null default 0, -- seconds
  completion_status text not null default 'completed' check (completion_status in ('in_progress', 'completed', 'needs_practice')),
  difficulty_at_attempt text not null default 'beginner',
  completed_at timestamptz not null default now()
);

-- 6. REWARDS
create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  reward_type text not null check (reward_type in ('star', 'badge', 'milestone', 'streak')),
  reward_name text not null,
  description text not null default '',
  icon_name text not null default 'star',
  earned_at timestamptz not null default now()
);

-- INDEXES
create index if not exists idx_students_teacher on public.students(teacher_id);
create index if not exists idx_students_parent on public.students(parent_id);
create index if not exists idx_lessons_category on public.lessons(category);
create index if not exists idx_activities_lesson on public.activities(lesson_id);
create index if not exists idx_records_student on public.learning_records(student_id);
create index if not exists idx_records_completed_at on public.learning_records(completed_at desc);
create index if not exists idx_rewards_student on public.rewards(student_id);

-- ROW LEVEL SECURITY (RLS)
alter table public.users enable row level security;
alter table public.students enable row level security;
alter table public.lessons enable row level security;
alter table public.activities enable row level security;
alter table public.learning_records enable row level security;
alter table public.rewards enable row level security;

-- Create a trusted public profile as part of Auth signup.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  assigned_role text;
  display_name text;
begin
  if lower(coalesce(new.email, '')) = 'navaneethsaiposa@gmail.com' then
    assigned_role := 'admin';
  else
    assigned_role := case
      when new.raw_user_meta_data ->> 'role' in ('teacher', 'student', 'parent')
        then new.raw_user_meta_data ->> 'role'
      else 'parent'
    end;
  end if;
  display_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
  insert into public.users (id, name, email, role, consent_accepted, consent_updated_at)
  values (new.id, display_name, lower(new.email), assigned_role,
    coalesce((new.raw_user_meta_data ->> 'consent_accepted')::boolean, false),
    nullif(new.raw_user_meta_data ->> 'consent_updated_at', '')::timestamptz)
  on conflict (id) do update set name = excluded.name, email = excluded.email;
  if assigned_role = 'student' then
    insert into public.students (user_id, login_email, name, age_group, learning_level)
    values (new.id, lower(new.email), display_name, '8-10', 'beginner')
    on conflict do nothing;
  end if;
  return new;
end;
$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

-- Helper function for current user role
create or replace function public.current_user_role()
returns text
language sql
stable
security invoker
set search_path = ''
as $
  select role from public.users where id = (select auth.uid());
$$;

-- Users policies: users can view/update their own profile only
create policy "users_select_own" on public.users
  for select to authenticated using (id = (select auth.uid()) or public.current_user_role() = 'admin');

create policy "users_update_own" on public.users
  for update using (id = auth.uid());

-- Students policies:
-- Teachers see only their assigned students
-- Parents see only their linked children
-- Students see only their own student record
create policy "students_select_scoped" on public.students
  for select to authenticated using (
    public.current_user_role() = 'admin'
    or teacher_id = (select auth.uid())
    or parent_id = (select auth.uid())
    or user_id = (select auth.uid())
  );

create policy "students_insert_teacher_or_admin" on public.students
  for insert to authenticated with check (
    public.current_user_role() = 'admin'
    or (public.current_user_role() = 'teacher' and teacher_id = (select auth.uid()))
  );

create policy "students_update_teacher_or_admin" on public.students
  for update to authenticated using (
    public.current_user_role() = 'admin' or teacher_id = (select auth.uid())
  ) with check (
    public.current_user_role() = 'admin' or teacher_id = (select auth.uid())
  );

create policy "students_delete_teacher_or_admin" on public.students
  for delete to authenticated using (
    public.current_user_role() = 'admin' or teacher_id = (select auth.uid())
  );

-- Lessons & Activities policies: authenticated users can read enabled lessons; teachers can create/edit
create policy "lessons_select_authenticated" on public.lessons
  for select using (auth.role() = 'authenticated');

create policy "lessons_manage_teacher_or_admin" on public.lessons
  for all to authenticated using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));

create policy "activities_select_authenticated" on public.activities
  for select using (auth.role() = 'authenticated');

create policy "activities_manage_teacher_or_admin" on public.activities
  for all to authenticated using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));

-- Learning records policies: scoped strictly via student relationship
create policy "records_select_scoped" on public.learning_records
  for select to authenticated using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.students s
      where s.id = learning_records.student_id
        and (s.teacher_id = (select auth.uid()) or s.parent_id = (select auth.uid()) or s.user_id = (select auth.uid()))
    )
  );

create policy "records_insert_scoped" on public.learning_records
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = learning_records.student_id
        and (s.teacher_id = auth.uid() or s.user_id = auth.uid())
    )
  );

-- Rewards policies: scoped strictly via student relationship
create policy "rewards_select_scoped" on public.rewards
  for select to authenticated using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.students s
      where s.id = rewards.student_id
        and (s.teacher_id = (select auth.uid()) or s.parent_id = (select auth.uid()) or s.user_id = (select auth.uid()))
    )
  );

create policy "rewards_insert_scoped" on public.rewards
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = rewards.student_id
        and (s.teacher_id = auth.uid() or s.user_id = auth.uid())
    )
  );

-- Storage bucket for lesson media (images & audio)
insert into storage.buckets (id, name, public)
values ('lesson-media', 'lesson-media', false)
on conflict (id) do nothing;

create policy "lesson_media_read_auth" on storage.objects
  for select using (bucket_id = 'lesson-media' and auth.role() = 'authenticated');

create policy "lesson_media_write_teacher" on storage.objects
  for insert with check (bucket_id = 'lesson-media' and public.current_user_role() = 'teacher');
