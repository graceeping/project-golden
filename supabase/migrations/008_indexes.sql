-- ── Performance indexes ───────────────────────────────────────────────────────

-- mentor_assignments: counselor dashboard loads by (counselor_id, camp_year)
CREATE INDEX IF NOT EXISTS idx_mentor_assignments_counselor_year
  ON mentor_assignments (counselor_id, camp_year);

-- mentor_assignments: camper dashboard loads by (camper_id, camp_year)
CREATE INDEX IF NOT EXISTS idx_mentor_assignments_camper_year
  ON mentor_assignments (camper_id, camp_year);

-- messages: conversation thread, ordered by time
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON messages (conversation_id, created_at DESC);

-- messages: unread count check (sender + read_at)
CREATE INDEX IF NOT EXISTS idx_messages_unread
  ON messages (conversation_id, sender_id, read_at)
  WHERE read_at IS NULL;

-- whoop_daily: counselor recovery map fetch
CREATE INDEX IF NOT EXISTS idx_whoop_daily_user_date
  ON whoop_daily (user_id, date DESC);

-- shared_events: calendar window query
CREATE INDEX IF NOT EXISTS idx_shared_events_starts_at
  ON shared_events (starts_at);

-- personal_races: user calendar + post-race prompt
CREATE INDEX IF NOT EXISTS idx_personal_races_user_date
  ON personal_races (user_id, race_date DESC);

-- calls: user calendar fetch (both participants)
CREATE INDEX IF NOT EXISTS idx_calls_counselor_scheduled
  ON calls (counselor_id, scheduled_at) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_calls_camper_scheduled
  ON calls (camper_id, scheduled_at) WHERE status = 'scheduled';

-- activities: feed + shared items
CREATE INDEX IF NOT EXISTS idx_activities_user_date
  ON activities (user_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_shared
  ON activities (user_id, shared_at DESC)
  WHERE shared_at IS NOT NULL;


-- ── Webhook error log ─────────────────────────────────────────────────────────
-- Used by strava-webhook and whoop-sync Edge Functions to record failures
-- without crashing the webhook response. Never interrupts delivery.
CREATE TABLE webhook_errors (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  source     text        NOT NULL CHECK (source IN ('strava', 'whoop')),
  payload    jsonb,
  error      text        NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Only service role can read/write — never exposed via anon key
ALTER TABLE webhook_errors ENABLE ROW LEVEL SECURITY;
-- No SELECT/INSERT policies needed for anon/authenticated roles.
-- Edge Functions use the service_role key and bypass RLS entirely.
