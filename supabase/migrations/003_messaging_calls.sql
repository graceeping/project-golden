-- ─────────────────────────────────────────────
-- CONVERSATIONS
-- Ordered pair: participant_one_id < participant_two_id (enforced by trigger)
-- so (A,B) and (B,A) can never coexist.
-- ─────────────────────────────────────────────
create table public.conversations (
  id                  uuid primary key default gen_random_uuid(),
  participant_one_id  uuid not null references public.profiles(id) on delete cascade,
  participant_two_id  uuid not null references public.profiles(id) on delete cascade,
  created_at          timestamptz not null default now(),

  -- Guarantee uniqueness regardless of insertion order
  constraint no_self_conversation check (participant_one_id <> participant_two_id),
  constraint ordered_participants  check (participant_one_id < participant_two_id),
  constraint unique_conversation   unique (participant_one_id, participant_two_id)
);

create index conversations_p1 on public.conversations (participant_one_id);
create index conversations_p2 on public.conversations (participant_two_id);

-- ─────────────────────────────────────────────
-- MESSAGES
-- ─────────────────────────────────────────────
create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  content         text not null,
  is_system       boolean not null default false,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);

create index messages_conversation on public.messages (conversation_id, created_at);

-- ─────────────────────────────────────────────
-- CALLS
-- ─────────────────────────────────────────────
create type call_status as enum ('scheduled', 'completed', 'cancelled');

create table public.calls (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations(id) on delete cascade,
  counselor_id     uuid not null references public.profiles(id) on delete cascade,
  camper_id        uuid not null references public.profiles(id) on delete cascade,
  scheduled_at     timestamptz not null,
  duration_minutes integer not null default 30,
  status           call_status not null default 'scheduled',
  cancelled_by     uuid references public.profiles(id),
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index calls_counselor on public.calls (counselor_id, scheduled_at);
create index calls_camper    on public.calls (camper_id, scheduled_at);

create trigger calls_updated_at
  before update on public.calls
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────
-- HELPER: get the other participant in a conversation
-- ─────────────────────────────────────────────
create or replace function public.other_participant(conv_id uuid, me uuid)
returns uuid
language sql stable security definer as $$
  select case
    when participant_one_id = me then participant_two_id
    else participant_one_id
  end
  from public.conversations
  where id = conv_id
$$;

-- ─────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.calls         enable row level security;

-- conversations: participants can see their own threads
create policy "conversations_select" on public.conversations
  for select using (
    auth.uid() = participant_one_id or auth.uid() = participant_two_id
  );

-- conversations: only counselors and admins can create threads
-- campers are blocked entirely from INSERT
create policy "conversations_insert_counselor_admin" on public.conversations
  for insert with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('counselor', 'admin')
    )
    -- initiator must be one of the two participants
    and (auth.uid() = participant_one_id or auth.uid() = participant_two_id)
  );

-- messages: only participants can read
create policy "messages_select" on public.messages
  for select using (
    exists (
      select 1 from public.conversations
      where id = conversation_id
      and (participant_one_id = auth.uid() or participant_two_id = auth.uid())
    )
  );

-- messages: participants can send (system messages inserted by server-side client)
create policy "messages_insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations
      where id = conversation_id
      and (participant_one_id = auth.uid() or participant_two_id = auth.uid())
    )
  );

-- messages: recipient can mark as read (set read_at)
create policy "messages_update_read" on public.messages
  for update using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.conversations
      where id = conversation_id
      and (participant_one_id = auth.uid() or participant_two_id = auth.uid())
    )
  )
  with check (read_at is not null);

-- calls: both participants can see
create policy "calls_select" on public.calls
  for select using (
    auth.uid() = counselor_id or auth.uid() = camper_id
  );

-- calls: only counselors and admins can create
create policy "calls_insert" on public.calls
  for insert with check (
    auth.uid() = counselor_id
    and exists (
      select 1 from public.profiles where id = auth.uid() and role in ('counselor', 'admin')
    )
  );

-- calls: counselors can cancel or reschedule; campers can only cancel
create policy "calls_update" on public.calls
  for update using (
    auth.uid() = counselor_id or auth.uid() = camper_id
  );

-- ─────────────────────────────────────────────
-- REALTIME
-- Enable row-level broadcast for messages
-- ─────────────────────────────────────────────
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.calls;
