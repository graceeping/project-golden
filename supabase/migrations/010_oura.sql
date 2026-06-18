-- ─────────────────────────────────────────────
-- OURA CONNECTIONS
-- Tokens server-side only — never selected via anon key.
-- ─────────────────────────────────────────────
create table public.oura_connections (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references public.profiles(id) on delete cascade,
  oura_user_id   text not null unique,
  access_token   text not null,
  refresh_token  text not null,
  expires_at     timestamptz not null,
  connected_at   timestamptz not null default now(),
  last_synced_at timestamptz
);

create index oura_conn_user on public.oura_connections (user_id);

alter table public.oura_connections enable row level security;

create policy "oura_conn_select_own" on public.oura_connections
  for select using (auth.uid() = user_id);

create policy "oura_conn_insert_own" on public.oura_connections
  for insert with check (auth.uid() = user_id);

create policy "oura_conn_delete_own" on public.oura_connections
  for delete using (auth.uid() = user_id);

-- ─────────────────────────────────────────────
-- OURA DAILY
-- One row per user per calendar date.
-- ─────────────────────────────────────────────
create table public.oura_daily (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  date                 date not null,
  readiness_score      integer check (readiness_score between 0 and 100),
  sleep_score          integer check (sleep_score between 0 and 100),
  hrv_ms               numeric(7,3),   -- average HRV during sleep
  resting_hr           integer,        -- beats per minute
  total_sleep_sec      integer,        -- total sleep in seconds
  deep_sleep_sec       integer,
  rem_sleep_sec        integer,
  sleep_efficiency     integer check (sleep_efficiency between 0 and 100),
  synced_at            timestamptz not null default now(),

  constraint oura_unique_user_date unique (user_id, date)
);

create index oura_daily_user_date on public.oura_daily (user_id, date desc);

alter table public.oura_daily enable row level security;

create policy "oura_daily_select_own" on public.oura_daily
  for select using (auth.uid() = user_id);

create policy "oura_daily_select_mentor" on public.oura_daily
  for select using (
    exists (
      select 1
      from public.mentor_assignments ma
      join public.profiles p on p.id = oura_daily.user_id
      where ma.camper_id = oura_daily.user_id
        and ma.counselor_id = auth.uid()
        and p.share_recovery = true
    )
  );

create policy "oura_daily_select_admin" on public.oura_daily
  for select using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
