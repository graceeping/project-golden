-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Enum for user roles
create type user_role as enum ('camper', 'counselor', 'admin');

-- Profiles table (mirrors auth.users)
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  full_name text,
  role user_role not null default 'camper',
  grad_year integer,
  team text,
  avatar_url text,
  strava_athlete_id text,
  whoop_user_id text,
  garmin_user_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Invites table
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  email text not null,
  role user_role not null default 'camper',
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- Auto-create profile on new user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    coalesce(
      (
        select role from public.invites
        where email = new.email and accepted_at is null
        order by created_at desc limit 1
      ),
      'camper'
    )
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Row-level security
alter table public.profiles enable row level security;
alter table public.invites enable row level security;

-- Profiles: users can read all profiles, but only update their own
create policy "profiles_select" on public.profiles for select using (true);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- Invites: only admins can insert/select invites; anyone can read their own token to validate
create policy "invites_select_token" on public.invites for select using (true);
create policy "invites_insert_admin" on public.invites for insert
  with check (
    exists (
      select 1 from public.profiles where id = auth.uid() and role = 'admin'
    )
  );
create policy "invites_update_accepted_at" on public.invites for update using (true);
