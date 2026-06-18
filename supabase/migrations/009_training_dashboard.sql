-- Add heart rate and elevation to activities (Strava provides these)
alter table public.activities
  add column if not exists avg_heart_rate  integer,
  add column if not exists max_heart_rate  integer,
  add column if not exists elevation_gain_ft numeric(8,1);
