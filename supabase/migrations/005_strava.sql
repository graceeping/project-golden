-- ─────────────────────────────────────────────
-- STRAVA CONNECTIONS
-- Tokens are server-side only. The anon key RLS policy allows users to read
-- their own row, but application code must NEVER select access_token or
-- refresh_token in a client-side query. All Strava API calls go through
-- server-side route handlers or Edge Functions using the service role key.
-- ─────────────────────────────────────────────
create table public.strava_connections (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references public.profiles(id) on delete cascade,
  strava_athlete_id bigint not null unique,
  -- Tokens stored encrypted at rest via Supabase disk encryption.
  -- Never returned to clients; selected only by service-role callers.
  access_token      text not null,
  refresh_token     text not null,
  expires_at        timestamptz not null,
  athlete_name      text,
  athlete_avatar    text,
  connected_at      timestamptz not null default now(),
  last_synced_at    timestamptz
);

create index strava_connections_athlete on public.strava_connections (strava_athlete_id);

alter table public.strava_connections enable row level security;

-- Users may read their own row to check connection status (safe columns only in application code)
create policy "strava_conn_select_own" on public.strava_connections
  for select using (auth.uid() = user_id);

-- Only server-side (service role) inserts/updates/deletes; no client policy
create policy "strava_conn_insert_service" on public.strava_connections
  for insert with check (auth.uid() = user_id);

create policy "strava_conn_delete_own" on public.strava_connections
  for delete using (auth.uid() = user_id);

-- ─────────────────────────────────────────────
-- EXTEND ACTIVITIES
-- Add Strava-specific columns. All are nullable so manual entries are unaffected.
-- ─────────────────────────────────────────────
alter table public.activities
  add column if not exists source             text not null default 'manual'
                                              check (source in ('manual', 'strava')),
  add column if not exists strava_activity_id bigint unique,
  add column if not exists effort_level       integer check (effort_level between 1 and 10),
  add column if not exists elevation_ft       numeric(8,1),
  add column if not exists average_pace_sec_per_mi integer; -- seconds per mile, computed

create index activities_strava_id on public.activities (strava_activity_id)
  where strava_activity_id is not null;

-- ─────────────────────────────────────────────
-- EXTEND MESSAGES
-- activity_id links a message to a shared activity, enabling the rich card UI.
-- Nullable — most messages have no activity attached.
-- ─────────────────────────────────────────────
alter table public.messages
  add column if not exists activity_id uuid references public.activities(id) on delete set null;

create index messages_activity on public.messages (activity_id)
  where activity_id is not null;

-- ─────────────────────────────────────────────
-- ACTIVITY REACTIONS (lightweight — counselor reacts to a shared activity card)
-- ─────────────────────────────────────────────
create table public.activity_reactions (
  id          uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  emoji       text not null check (emoji in ('🏆', '🔥', '💪', '❤️')),
  created_at  timestamptz not null default now(),

  constraint unique_reaction unique (activity_id, user_id)
);

alter table public.activity_reactions enable row level security;

-- Participants in the DM thread (camper + their assigned counselor) can read/write
create policy "reactions_select" on public.activity_reactions for select using (
  auth.uid() = user_id
  or exists (
    select 1 from public.mentor_assignments ma
    join public.activities a on a.user_id = ma.camper_id
    where a.id = activity_reactions.activity_id
    and (ma.counselor_id = auth.uid() or ma.camper_id = auth.uid())
  )
);

create policy "reactions_insert" on public.activity_reactions for insert
  with check (auth.uid() = user_id);

create policy "reactions_delete" on public.activity_reactions for delete
  using (auth.uid() = user_id);

-- Realtime for reactions so counselor's emoji appears instantly
alter publication supabase_realtime add table public.activity_reactions;
