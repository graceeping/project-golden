-- ─────────────────────────────────────────────
-- MENTOR ASSIGNMENTS
-- camp_year allows the same table to serve multiple cohorts cleanly.
-- last_contact_at is maintained by triggers on messages, calls, and activities.
-- ─────────────────────────────────────────────
create table public.mentor_assignments (
  id            uuid primary key default gen_random_uuid(),
  counselor_id  uuid not null references public.profiles(id) on delete cascade,
  camper_id     uuid not null references public.profiles(id) on delete cascade,
  camp_year     integer not null,
  assigned_at   timestamptz not null default now(),
  last_contact_at timestamptz,

  constraint no_self_assignment check (counselor_id <> camper_id),
  -- One camper can only have one counselor per camp year
  constraint unique_camper_per_year unique (camper_id, camp_year)
);

create index mentor_assignments_counselor on public.mentor_assignments (counselor_id, camp_year);
create index mentor_assignments_camper    on public.mentor_assignments (camper_id, camp_year);

-- ─────────────────────────────────────────────
-- HELPER: touch last_contact_at whenever any interaction happens
-- between a counselor and their assigned camper.
-- Called by three separate triggers below.
-- ─────────────────────────────────────────────
create or replace function public.touch_last_contact(p_counselor_id uuid, p_camper_id uuid)
returns void language plpgsql security definer as $$
begin
  update public.mentor_assignments
  set last_contact_at = now()
  where counselor_id = p_counselor_id
    and camper_id    = p_camper_id;
end;
$$;

-- Trigger: message sent in a conversation → touch if participants are mentor/camper pair
create or replace function public.trg_message_touch_contact()
returns trigger language plpgsql security definer as $$
declare
  v_p1 uuid; v_p2 uuid;
begin
  select participant_one_id, participant_two_id
  into v_p1, v_p2
  from public.conversations
  where id = new.conversation_id;

  -- Check both orderings (counselor may be p1 or p2)
  if exists (
    select 1 from public.mentor_assignments
    where (counselor_id = v_p1 and camper_id = v_p2)
       or (counselor_id = v_p2 and camper_id = v_p1)
  ) then
    -- Touch for the counselor side of the pair
    update public.mentor_assignments
    set last_contact_at = now()
    where (counselor_id = v_p1 and camper_id = v_p2)
       or (counselor_id = v_p2 and camper_id = v_p1);
  end if;
  return new;
end;
$$;

create trigger on_message_touch_contact
  after insert on public.messages
  for each row
  when (new.is_system = false)
  execute function public.trg_message_touch_contact();

-- Trigger: call scheduled → touch
create or replace function public.trg_call_touch_contact()
returns trigger language plpgsql security definer as $$
begin
  perform public.touch_last_contact(new.counselor_id, new.camper_id);
  return new;
end;
$$;

create trigger on_call_touch_contact
  after insert on public.calls
  for each row execute function public.trg_call_touch_contact();

-- ─────────────────────────────────────────────
-- TRAINING — lightweight, three tables only
-- ─────────────────────────────────────────────

create type activity_type as enum ('easy_run', 'workout', 'long_run', 'race', 'cross_train', 'rest');

create table public.activities (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  type         activity_type not null,
  title        text,
  distance_mi  numeric(6,2),
  duration_sec integer,                -- stored in seconds, formatted on display
  notes        text,
  activity_date date not null default current_date,
  shared_at    timestamptz,            -- non-null = shared with mentor
  created_at   timestamptz not null default now()
);

create index activities_user on public.activities (user_id, activity_date desc);

create table public.races (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  event        text not null,          -- "5K", "Mile", etc.
  finish_time  text not null,          -- stored as formatted string "19:42" / "4:23.10"
  race_date    date not null,
  meet_name    text,
  notes        text,
  shared_at    timestamptz,
  created_at   timestamptz not null default now()
);

create index races_user on public.races (user_id, race_date desc);

create table public.personal_records (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  event      text not null,
  time       text not null,
  set_on     date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint unique_pr_per_event unique (user_id, event)
);

create trigger personal_records_updated_at
  before update on public.personal_records
  for each row execute function public.set_updated_at();

-- Trigger: activity or race shared with mentor → touch last_contact_at
create or replace function public.trg_shared_activity_touch_contact()
returns trigger language plpgsql security definer as $$
begin
  -- Only fires when shared_at is newly set (wasn't set before)
  if new.shared_at is not null and (TG_OP = 'INSERT' or old.shared_at is null) then
    update public.mentor_assignments
    set last_contact_at = now()
    where camper_id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger on_activity_shared
  after insert or update of shared_at on public.activities
  for each row execute function public.trg_shared_activity_touch_contact();

create trigger on_race_shared
  after insert or update of shared_at on public.races
  for each row execute function public.trg_shared_activity_touch_contact();

-- ─────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────
alter table public.mentor_assignments enable row level security;
alter table public.activities          enable row level security;
alter table public.races               enable row level security;
alter table public.personal_records    enable row level security;

-- mentor_assignments: both parties + admins can read; only admins can write
create policy "ma_select" on public.mentor_assignments for select using (
  auth.uid() = counselor_id or auth.uid() = camper_id
  or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "ma_insert_admin" on public.mentor_assignments for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "ma_update_admin" on public.mentor_assignments for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- activities/races: owner + assigned counselor + admins can read
create policy "activities_select" on public.activities for select using (
  auth.uid() = user_id
  or exists (
    select 1 from public.mentor_assignments
    where camper_id = activities.user_id and counselor_id = auth.uid()
  )
  or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "activities_insert" on public.activities for insert with check (auth.uid() = user_id);
create policy "activities_update" on public.activities for update using (auth.uid() = user_id);
create policy "activities_delete" on public.activities for delete using (auth.uid() = user_id);

create policy "races_select" on public.races for select using (
  auth.uid() = user_id
  or exists (
    select 1 from public.mentor_assignments
    where camper_id = races.user_id and counselor_id = auth.uid()
  )
  or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "races_insert" on public.races for insert with check (auth.uid() = user_id);
create policy "races_update" on public.races for update using (auth.uid() = user_id);

create policy "prs_select" on public.personal_records for select using (
  auth.uid() = user_id
  or exists (
    select 1 from public.mentor_assignments
    where camper_id = personal_records.user_id and counselor_id = auth.uid()
  )
);
create policy "prs_insert" on public.personal_records for insert with check (auth.uid() = user_id);
create policy "prs_update" on public.personal_records for update using (auth.uid() = user_id);

-- Enable realtime for activities so shared events surface in the feed instantly
alter publication supabase_realtime add table public.activities;
alter publication supabase_realtime add table public.races;
alter publication supabase_realtime add table public.mentor_assignments;
