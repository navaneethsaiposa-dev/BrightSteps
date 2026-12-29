-- BrightSteps (Project ID: 25SCP06)
-- Interactive Computer-Based Learning Tool for Students with Intellectual Disabilities
-- Supabase PostgreSQL Schema & Row Level Security (RLS)

create extension if not exists "pgcrypto";

-- Run this once in a NEW Supabase project (SQL Editor > New query > Run).
-- Then make yourself admin: see supabase/SETUP.md, step 6.

-- 1. USERS (passwords live only in Supabase Auth, never here)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text unique not null,
  phone text,
  role text not null check (role in ('student', 'teacher', 'parent', 'admin')),
  approved boolean not null default false, -- teachers wait for an admin
  onboarded boolean not null default false,
  age_group text check (age_group in ('5-7', '8-10', '11-13', '14-17', '18+')),
  guardian_name text,
  guardian_email text,
  guardian_phone text,
  guardian_relation text,
  guardian_verified_at timestamptz, -- set only by confirm_guardian()
  consent_accepted boolean not null default false,
  consent_updated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. STUDENTS
create table if not exists public.students (
  id text primary key default gen_random_uuid()::text,
  user_id uuid unique references public.users(id) on delete set null,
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
  is_demo boolean not null default false,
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
  assigned_to text[],
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. ACTIVITIES
create table if not exists public.activities (
  id text primary key default gen_random_uuid()::text,
  lesson_id text not null, -- may be a lesson built into the app
  category text not null,
  activity_type text not null check (activity_type in ('multiple_choice', 'matching', 'identify_object', 'counting', 'sequence')),
  question text not null,
  audio_prompt text not null default '',
  options jsonb not null default '[]'::jsonb,
  correct_answer jsonb not null,
  hint_text text not null default 'Take your time! Look closely at the picture.',
  difficulty_level text not null default 'beginner' check (difficulty_level in ('beginner', 'intermediate', 'advanced')),
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. LEARNING RECORDS
create table if not exists public.learning_records (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
  lesson_id text not null, -- may be a lesson built into the app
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
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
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

-- Role of the signed-in user. Null until the account is fully verified/approved,
-- so an unapproved teacher or unconfirmed student has no role anywhere below.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users
  where id = auth.uid()
    and approved
    and (role <> 'student' or guardian_verified_at is not null);
$$;

-- ---------------------------------------------------------------------------
-- REGISTRATION & VERIFICATION
-- ---------------------------------------------------------------------------

-- Every new login gets a profile. Nobody can register as admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role text := case when m->>'role' in ('student', 'teacher', 'parent') then m->>'role' else 'parent' end;
begin
  insert into public.users (
    id, name, email, phone, role, approved, age_group,
    guardian_name, guardian_email, guardian_phone, guardian_relation,
    consent_accepted, consent_updated_at
  ) values (
    new.id,
    coalesce(nullif(trim(m->>'name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    m->>'phone',
    v_role,
    v_role <> 'teacher',
    case when m->>'age_group' in ('5-7', '8-10', '11-13', '14-17', '18+') then m->>'age_group' end,
    m->>'guardian_name', lower(m->>'guardian_email'), m->>'guardian_phone', m->>'guardian_relation',
    true, now()
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Called once, right after the email code is accepted, with the details the owner typed.
create or replace function public.complete_registration(
  p_name text, p_phone text, p_role text, p_age_group text,
  p_guardian_name text, p_guardian_email text, p_guardian_phone text, p_guardian_relation text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_role is null or p_role not in ('student', 'teacher', 'parent') then
    raise exception 'Invalid role';
  end if;
  if p_role = 'student' and (
    coalesce(trim(p_guardian_email), '') = ''
    or lower(p_guardian_email) = (select email from public.users where id = auth.uid())
  ) then
    raise exception 'A parent email different from the student email is required';
  end if;
  update public.users set
    name = coalesce(nullif(trim(p_name), ''), name),
    phone = p_phone,
    role = p_role,
    approved = (p_role <> 'teacher'),
    age_group = p_age_group,
    guardian_name = p_guardian_name,
    guardian_email = lower(p_guardian_email),
    guardian_phone = p_guardian_phone,
    guardian_relation = p_guardian_relation,
    onboarded = true
  where id = auth.uid() and not onboarded and role <> 'admin';
end;
$$;

-- A student may correct the parent's details until the parent has confirmed.
create or replace function public.update_guardian(
  p_name text, p_email text, p_phone text, p_relation text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users set
    guardian_name = p_name,
    guardian_email = lower(p_email),
    guardian_phone = p_phone,
    guardian_relation = p_relation
  where id = auth.uid()
    and role = 'student'
    and guardian_verified_at is null
    and coalesce(trim(p_email), '') <> ''
    and lower(p_email) <> email;
  if not found then
    raise exception 'Parent details can no longer be changed';
  end if;
end;
$$;

-- Called while signed in AS THE PARENT (they entered the code sent to their email).
-- Only the email address the student named can confirm that student.
create or replace function public.confirm_guardian(p_student uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student public.users;
  v_guardian public.users;
begin
  select * into v_guardian from public.users where id = auth.uid();
  if v_guardian.id is null or v_guardian.role = 'student' then
    raise exception 'Please use the parent''s own email';
  end if;

  select u.* into v_student
  from public.users u
  join auth.users a on a.id = u.id
  where u.id = p_student
    and u.role = 'student'
    and u.guardian_email = v_guardian.email
    and u.guardian_verified_at is null
    and a.email_confirmed_at is not null
  for update of u;
  if v_student.id is null then
    raise exception 'There is no student waiting for this parent';
  end if;

  update public.users set guardian_verified_at = now(), onboarded = true where id = v_student.id;
  update public.users set onboarded = true where id = v_guardian.id;

  -- Link the profile a teacher prepared for this email, or create a new one
  perform set_config('brightsteps.trusted', 'on', true);
  update public.students set
    user_id = v_student.id,
    parent_id = v_guardian.id,
    caregiver_contact = v_guardian.email
  where id = (
    select id from public.students
    where user_id is null and login_email = v_student.email
    order by created_at limit 1
  );
  if not found then
    insert into public.students (id, user_id, login_email, name, age_group, parent_id, caregiver_contact)
    values (
      'stu-' || gen_random_uuid(), v_student.id, v_student.email, v_student.name,
      coalesce(v_student.age_group, '8-10'), v_guardian.id, v_guardian.email
    );
  end if;
  perform set_config('brightsteps.trusted', 'off', true);
end;
$$;

create or replace function public.admin_set_approved(p_user uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Only an admin can do this';
  end if;
  update public.users set approved = p_approved where id = p_user and role = 'teacher';
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.complete_registration(text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.update_guardian(text, text, text, text) from public, anon;
revoke execute on function public.confirm_guardian(uuid) from public, anon;
revoke execute on function public.admin_set_approved(uuid, boolean) from public, anon;
grant execute on function public.complete_registration(text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.update_guardian(text, text, text, text) to authenticated;
grant execute on function public.confirm_guardian(uuid) to authenticated;
grant execute on function public.admin_set_approved(uuid, boolean) to authenticated;

-- Users policies: read your own profile; admins read all.
-- There is no insert/update policy on purpose: otherwise a user could change their own role.
create policy "users_select_own_or_admin" on public.users
  for select using (id = auth.uid() or public.current_user_role() = 'admin');

-- Row policies choose WHICH student rows can change; this trigger limits WHICH COLUMNS.
create or replace function public.guard_student_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.current_user_role();
  v_old public.students;
begin
  if auth.uid() is null
     or coalesce(current_setting('brightsteps.trusted', true), 'off') = 'on' then
    return new;
  end if;

  if tg_op = 'UPDATE' and v_role is distinct from 'admin' and not (
    v_role = 'teacher' and old.teacher_id = auth.uid()
  ) then
    -- Students and parents only move learning progress forward
    v_old := old;
    v_old.learning_level := new.learning_level;
    v_old.consecutive_correct := new.consecutive_correct;
    v_old.consecutive_incorrect := new.consecutive_incorrect;
    v_old.streak_days := new.streak_days;
    v_old.updated_at := now();
    return v_old;
  end if;

  new.login_email := lower(trim(coalesce(new.login_email, '')));
  new.caregiver_contact := lower(trim(coalesce(new.caregiver_contact, '')));
  new.updated_at := now();

  if tg_op = 'INSERT' then
    new.user_id := null; -- a login is linked only through confirm_guardian()
  else
    new.user_id := old.user_id;
    if v_role = 'teacher' then
      new.teacher_id := old.teacher_id;
    end if;
    if old.user_id is not null then
      -- The parent confirmed this link by email, so it cannot be edited by hand
      new.login_email := old.login_email;
      new.caregiver_contact := old.caregiver_contact;
      new.parent_id := old.parent_id;
      return new;
    end if;
  end if;

  new.parent_id := (
    select u.id from public.users u
    join auth.users a on a.id = u.id
    where u.role = 'parent' and u.email = new.caregiver_contact and a.email_confirmed_at is not null
  );
  return new;
end;
$$;

revoke execute on function public.guard_student_changes() from public, anon, authenticated;

drop trigger if exists guard_student_changes on public.students;
create trigger guard_student_changes
  before insert or update on public.students
  for each row execute function public.guard_student_changes();

-- Students policies: teachers see assigned students, parents their children,
-- students themselves, admins everyone
create policy "students_select_scoped" on public.students
  for select using (
    (teacher_id = auth.uid() and public.current_user_role() = 'teacher')
    or parent_id = auth.uid()
    or user_id = auth.uid()
    or public.current_user_role() = 'admin'
  );

create policy "students_insert_staff" on public.students
  for insert with check (
    (public.current_user_role() = 'teacher' and teacher_id = auth.uid())
    or public.current_user_role() = 'admin'
  );

create policy "students_update_scoped" on public.students
  for update using (
    (teacher_id = auth.uid() and public.current_user_role() = 'teacher')
    or parent_id = auth.uid()
    or user_id = auth.uid()
    or public.current_user_role() = 'admin'
  );

-- A teacher can remove a profile they made, but not a student who has their own account
create policy "students_delete_staff" on public.students
  for delete using (
    (teacher_id = auth.uid() and public.current_user_role() = 'teacher' and user_id is null)
    or public.current_user_role() = 'admin'
  );

-- Lessons & Activities policies: authenticated users can read enabled lessons; teachers can create/edit
create policy "lessons_select_authenticated" on public.lessons
  for select using (auth.role() = 'authenticated');

create policy "lessons_manage_teacher" on public.lessons
  for all using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));

create policy "activities_select_authenticated" on public.activities
  for select using (auth.role() = 'authenticated');

create policy "activities_manage_teacher" on public.activities
  for all using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));

-- Learning records policies: the subquery obeys the students policies above, so a
-- record is visible exactly when its student is
create policy "records_select_scoped" on public.learning_records
  for select using (
    exists (
      select 1 from public.students s
      where s.id = learning_records.student_id
    )
  );

create policy "records_insert_scoped" on public.learning_records
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = learning_records.student_id
    )
  );

-- Rewards policies: scoped strictly via student relationship
create policy "rewards_select_scoped" on public.rewards
  for select using (
    exists (
      select 1 from public.students s
      where s.id = rewards.student_id
    )
  );

create policy "rewards_insert_scoped" on public.rewards
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = rewards.student_id
    )
  );

-- 7. NOTES between a student's teacher and parent
create table if not exists public.student_messages (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null default auth.uid(),
  author_name text not null default '',
  author_role text not null default '',
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_student on public.student_messages(student_id, created_at desc);
alter table public.student_messages enable row level security;

-- The sender's identity always comes from their account, never from the browser
create or replace function public.stamp_message_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  select u.name, u.role into new.author_name, new.author_role from public.users u where u.id = auth.uid();
  return new;
end;
$$;
revoke execute on function public.stamp_message_author() from public, anon, authenticated;

drop trigger if exists stamp_message_author on public.student_messages;
create trigger stamp_message_author
  before insert on public.student_messages
  for each row execute function public.stamp_message_author();

-- The inner query obeys the students policies; a student cannot read notes about themselves
create policy "messages_select_adults" on public.student_messages
  for select using (
    public.current_user_role() in ('teacher', 'parent', 'admin')
    and exists (select 1 from public.students s where s.id = student_messages.student_id)
  );
create policy "messages_insert_adults" on public.student_messages
  for insert with check (
    author_id = auth.uid()
    and public.current_user_role() in ('teacher', 'parent', 'admin')
    and exists (select 1 from public.students s where s.id = student_messages.student_id)
  );

-- Storage bucket for lesson media (images & audio)
insert into storage.buckets (id, name, public)
values ('lesson-media', 'lesson-media', false)
on conflict (id) do nothing;

create policy "lesson_media_read_auth" on storage.objects
  for select using (bucket_id = 'lesson-media' and auth.role() = 'authenticated');

create policy "lesson_media_write_teacher" on storage.objects
  for insert with check (bucket_id = 'lesson-media' and public.current_user_role() in ('teacher', 'admin'));
