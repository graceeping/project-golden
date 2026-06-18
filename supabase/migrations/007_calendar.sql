-- ── Shared events (admin-managed, read-only for all members) ─────────────────
CREATE TABLE shared_events (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text        NOT NULL,
  description text,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz,
  event_type  text        NOT NULL
                CHECK (event_type IN ('camp','community','season_marker','meetup','other')),
  location    text,
  created_by  uuid        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE shared_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated members can view shared events"
  ON shared_events FOR SELECT TO authenticated USING (true);

-- Admins can INSERT, UPDATE, DELETE — one policy covers all write operations
CREATE POLICY "Admins can manage shared events"
  ON shared_events FOR ALL TO authenticated
  USING   (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));


-- ── Personal races (planned races each athlete tracks for themselves) ──────────
CREATE TABLE personal_races (
  id                 uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid    NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_name         text    NOT NULL,
  distance           text    NOT NULL,
  distance_unit      text    NOT NULL DEFAULT 'miles'
                       CHECK (distance_unit IN ('miles','kilometers','meters')),
  race_date          date    NOT NULL,
  location           text,
  goal_time_seconds  int,
  is_goal_race       boolean NOT NULL DEFAULT false,
  result_logged      boolean NOT NULL DEFAULT false,
  created_at         timestamptz DEFAULT now()
);

ALTER TABLE personal_races ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their personal races"
  ON personal_races FOR ALL TO authenticated
  USING   (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());


-- ── Seed: camp week already pinned ───────────────────────────────────────────
-- created_by is NULL (system seed); the admin can edit it after the fact.
INSERT INTO shared_events (title, description, starts_at, ends_at, event_type, location)
VALUES (
  'Project Gold Running Camp',
  'Annual summer training camp in Flagstaff, AZ. Elevation 7,000 ft — prepare accordingly.',
  '2026-07-11 08:00:00-07',
  '2026-07-17 17:00:00-07',
  'camp',
  'Flagstaff, AZ'
);

-- XC season markers
INSERT INTO shared_events (title, starts_at, ends_at, event_type)
VALUES
  ('XC Season Opens',  '2026-08-15 00:00:00+00', '2026-08-15 00:00:00+00', 'season_marker'),
  ('XC State Season',  '2026-11-01 00:00:00+00', '2026-11-15 00:00:00+00', 'season_marker'),
  ('Indoor Track Opens','2026-12-01 00:00:00+00', '2026-12-01 00:00:00+00', 'season_marker'),
  ('Outdoor Track Opens','2027-03-01 00:00:00+00','2027-03-01 00:00:00+00', 'season_marker');
