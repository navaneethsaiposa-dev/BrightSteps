-- Admin-only account totals and approximate online-user monitoring.
-- Presence is refreshed by each signed-in client once per minute.
alter table public.users
  add column if not exists last_seen_at timestamptz;

create or replace function public.record_user_presence()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.users
  set last_seen_at = now()
  where id = auth.uid();
end;
$$;

revoke all on function public.record_user_presence() from public, anon;
grant execute on function public.record_user_presence() to authenticated;

create or replace function public.get_admin_account_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  stats jsonb;
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'registered_accounts', (select count(*) from auth.users),
    'online_accounts', (select count(*) from public.users where last_seen_at >= now() - interval '5 minutes'),
    'students', (select count(*) from public.users where role = 'student'),
    'parents', (select count(*) from public.users where role = 'parent'),
    'teachers', (select count(*) from public.users where role = 'teacher'),
    'admins', (select count(*) from public.users where role = 'admin'),
    'online_students', (select count(*) from public.users where role = 'student' and last_seen_at >= now() - interval '5 minutes'),
    'online_parents', (select count(*) from public.users where role = 'parent' and last_seen_at >= now() - interval '5 minutes'),
    'online_teachers', (select count(*) from public.users where role = 'teacher' and last_seen_at >= now() - interval '5 minutes'),
    'as_of', now()
  ) into stats;

  return stats;
end;
$$;

revoke all on function public.get_admin_account_stats() from public, anon;
grant execute on function public.get_admin_account_stats() to authenticated;
