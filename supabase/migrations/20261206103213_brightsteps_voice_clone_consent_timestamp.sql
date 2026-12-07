alter table public.brightsteps_voice_clones
  add column if not exists voice_owner_consent_at timestamptz not null default now();
