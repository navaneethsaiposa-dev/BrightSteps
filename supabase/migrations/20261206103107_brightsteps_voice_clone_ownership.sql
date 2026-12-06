create table if not exists public.brightsteps_voice_clones (
  voice_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  voice_name text not null check (char_length(voice_name) between 1 and 60),
  created_at timestamptz not null default now()
);

alter table public.brightsteps_voice_clones enable row level security;

revoke all on table public.brightsteps_voice_clones from anon;
revoke all on table public.brightsteps_voice_clones from authenticated;
grant select on table public.brightsteps_voice_clones to authenticated;

drop policy if exists "Users can read their own BrightSteps voice clones" on public.brightsteps_voice_clones;
create policy "Users can read their own BrightSteps voice clones"
  on public.brightsteps_voice_clones
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
