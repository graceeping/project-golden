-- Extend profiles for onboarding data

alter table public.profiles
  -- shared
  add column if not exists state text,
  add column if not exists onboarding_complete boolean not null default false,

  -- camper-specific
  add column if not exists high_school text,
  add column if not exists camp_years integer[],
  add column if not exists event_specialty text[],
  add column if not exists prs jsonb default '{}'::jsonb,

  -- counselor-specific
  add column if not exists college_team text,
  add column if not exists hometown text,
  add column if not exists bio text,
  add column if not exists specialty_areas text[],
  add column if not exists availability jsonb default '{}'::jsonb;

-- Constraint: bio max 300 chars
alter table public.profiles
  add constraint bio_max_length check (char_length(bio) <= 300);

-- Supabase Storage: avatars bucket (run once in dashboard or here)
-- insert into storage.buckets (id, name, public)
-- values ('avatars', 'avatars', true)
-- on conflict do nothing;

-- Storage RLS: users can upload/update their own avatar
-- create policy "avatar_upload" on storage.objects for insert
--   with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- create policy "avatar_update" on storage.objects for update
--   using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- create policy "avatar_read" on storage.objects for select
--   using (bucket_id = 'avatars');
