-- ─────────────────────────────────────────────
-- WHOOP CONNECTIONS
-- Same token-security model as strava_connections.
-- Tokens only touched server-side (Edge Function service role + route handlers).
-- ─────────────────────────────────────────────
create table public.whoop_connections (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.profiles(id) on delete cascade,
  whoop_user_id   text not null unique,
  access_token    text not null,
  refresh_token   text not null,
  expires_at      timestamptz not null,
  connected_at    timestamptz not null default now(),
  last_synced_at  timestamptz
);

create index whoop_conn_user on public.whoop_connections (user_id);

alter table public.whoop_connections enable row level security;

-- Campers may read their own row (safe columns only — application code must
-- never select access_token / refresh_token via the anon key).
create policy "whoop_conn_select_own" on public.whoop_connections
  for select using (auth.uid() = user_id);

create policy "whoop_conn_insert_own" on public.whoop_connections
  for insert with check (auth.uid() = user_id);

create policy "whoop_conn_delete_own" on public.whoop_connections
  for delete using (auth.uid() = user_id);

-- ─────────────────────────────────────────────
-- WHOOP DAILY
-- One row per user per calendar date. Upserted each sync cycle.
-- Dates follow WHOOP's physiological day (start of cycle).
-- ─────────────────────────────────────────────
create table public.whoop_daily (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  date                 date not null,
  recovery_score       integer check (recovery_score between 0 and 100),
  hrv_ms               numeric(7,3),        -- RMSSD in milliseconds
  resting_hr           integer,             -- beats per minute
  sleep_performance    integer check (sleep_performance between 0 and 100),
  strain_score         numeric(5,2),        -- WHOOP strain 0–21
  synced_at            timestamptz not null default now(),

  constraint unique_user_date unique (user_id, date)
);

create index whoop_daily_user_date on public.whoop_daily (user_id, date desc);

alter table public.whoop_daily enable row level security;

-- Campers read their own data
create policy "whoop_daily_select_own" on public.whoop_daily
  for select using (auth.uid() = user_id);

-- Assigned counselors can read a camper's data only if share_recovery = true
create policy "whoop_daily_select_mentor" on public.whoop_daily
  for select using (
    exists (
      select 1
      from public.mentor_assignments ma
      join public.profiles p on p.id = whoop_daily.user_id
      where ma.camper_id = whoop_daily.user_id
        and ma.counselor_id = auth.uid()
        and p.share_recovery = true
    )
  );

-- Admins can read all recovery data
create policy "whoop_daily_select_admin" on public.whoop_daily
  for select using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Only service role can insert/update (Edge Function uses service key)

-- ─────────────────────────────────────────────
-- RECOVERY SHARING TOGGLE
-- Defaults to true. Camper can disable in Settings.
-- Checked by both RLS policy (whoop_daily) and application code.
-- ─────────────────────────────────────────────
alter table public.profiles
  add column if not exists share_recovery boolean not null default true;

-- Allow users to update their own share_recovery flag
create policy "profiles_update_share_recovery" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);
