-- Administrator permissions for learner and learning-content management.
-- Teachers remain scoped to students assigned to their own account.
drop policy if exists students_insert_teacher on public.students;
drop policy if exists students_update_teacher on public.students;
drop policy if exists students_delete_teacher on public.students;
create policy students_insert_teacher_or_admin on public.students
  for insert to authenticated
  with check (
    public.current_user_role() = 'admin'
    or (public.current_user_role() = 'teacher' and teacher_id = (select auth.uid()))
  );
create policy students_update_teacher_or_admin on public.students
  for update to authenticated
  using (public.current_user_role() = 'admin' or teacher_id = (select auth.uid()))
  with check (public.current_user_role() = 'admin' or teacher_id = (select auth.uid()));
create policy students_delete_teacher_or_admin on public.students
  for delete to authenticated
  using (public.current_user_role() = 'admin' or teacher_id = (select auth.uid()));

drop policy if exists lessons_insert_teacher on public.lessons;
drop policy if exists lessons_update_teacher on public.lessons;
drop policy if exists lessons_delete_teacher on public.lessons;
drop policy if exists lessons_manage_teacher on public.lessons;
create policy lessons_manage_teacher_or_admin on public.lessons
  for all to authenticated
  using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));

drop policy if exists activities_insert_teacher on public.activities;
drop policy if exists activities_update_teacher on public.activities;
drop policy if exists activities_delete_teacher on public.activities;
drop policy if exists activities_manage_teacher on public.activities;
create policy activities_manage_teacher_or_admin on public.activities
  for all to authenticated
  using (public.current_user_role() in ('teacher', 'admin'))
  with check (public.current_user_role() in ('teacher', 'admin'));
