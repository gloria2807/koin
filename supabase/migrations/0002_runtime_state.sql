-- Runtime state for the single-dealership Koin deployment.
-- These tables are accessed only by the API using the Supabase service-role key.
create table if not exists public.koin_state (
  id text primary key check (id = 'default'),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.koin_conversations (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists koin_conversations_updated_at_idx
  on public.koin_conversations(updated_at desc);
alter table public.koin_state enable row level security;
alter table public.koin_conversations enable row level security;
-- Intentionally no anon/authenticated policies. Server-side service-role access only.
