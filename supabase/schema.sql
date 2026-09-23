-- Movie Matchmaker schema
-- Run this in the Supabase SQL editor (or via `supabase db push`) for a new project.

create extension if not exists "pgcrypto";

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default gen_random_uuid(),
  status text not null default 'waiting_for_b',
  round int not null default 1,
  matched_tmdb_id int,
  matched_media_type text,
  matched_at timestamptz,
  proposed_tmdb_id int,
  proposed_media_type text,
  proposed_by text,
  finalists jsonb,
  last_brief jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sessions_couple_id on sessions (couple_id);

create table if not exists participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  role text not null check (role in ('A', 'B')),
  preferences jsonb,
  submitted_at timestamptz,
  finished_round int not null default 0,
  joined_at timestamptz not null default now(),
  unique (session_id, role)
);

create table if not exists title_pool (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  round int not null,
  tmdb_id int not null,
  media_type text not null,
  data jsonb not null,
  order_a int not null,
  order_b int not null,
  created_at timestamptz not null default now(),
  unique (session_id, round, tmdb_id, media_type)
);

create table if not exists swipes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  round int not null,
  role text not null check (role in ('A', 'B')),
  tmdb_id int not null,
  media_type text not null,
  direction text not null check (direction in ('like', 'pass')),
  created_at timestamptz not null default now(),
  unique (session_id, round, role, tmdb_id, media_type)
);

create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  tmdb_id int not null,
  media_type text not null,
  rating int not null check (rating between 1 and 5),
  notes text,
  created_at timestamptz not null default now()
);

-- Cache of enriched title data (IMDb rating + India streaming options) keyed by TMDB id.
-- Shared across all sessions/couples to cut down on RapidAPI calls.
create table if not exists title_cache (
  tmdb_id int not null,
  media_type text not null,
  data jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (tmdb_id, media_type)
);

-- Keep updated_at fresh on sessions.
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_sessions_updated_at on sessions;
create trigger trg_sessions_updated_at
  before update on sessions
  for each row execute function set_updated_at();

-- Row Level Security.
-- Model: a session id (uuid) is an unguessable capability token, like a share link.
-- Anyone holding it can read session state (needed for both partners' clients and
-- Supabase Realtime). All writes happen server-side via the service role key from
-- Next.js route handlers, which bypasses RLS entirely, so no public write policies
-- are defined here.
alter table sessions enable row level security;
alter table participants enable row level security;
alter table title_pool enable row level security;
alter table swipes enable row level security;
alter table ratings enable row level security;
alter table title_cache enable row level security;

drop policy if exists "public read sessions" on sessions;
create policy "public read sessions" on sessions for select using (true);

drop policy if exists "public read participants" on participants;
create policy "public read participants" on participants for select using (true);

drop policy if exists "public read title_pool" on title_pool;
create policy "public read title_pool" on title_pool for select using (true);

drop policy if exists "public read swipes" on swipes;
create policy "public read swipes" on swipes for select using (true);

drop policy if exists "public read title_cache" on title_cache;
create policy "public read title_cache" on title_cache for select using (true);

-- Enable Realtime for the tables the UI subscribes to (idempotent).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'sessions'
  ) then
    alter publication supabase_realtime add table sessions;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table participants;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'swipes'
  ) then
    alter publication supabase_realtime add table swipes;
  end if;
end $$;
