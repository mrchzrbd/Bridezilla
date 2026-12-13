-- Run once in Supabase: SQL editor > New query > paste > Run.
create table if not exists public.honeymoon_space (
  id text primary key,
  data jsonb not null,
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
-- Only the app's server (service role key) may read or write.
alter table public.honeymoon_space enable row level security;
