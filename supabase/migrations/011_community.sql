-- ── Quote of the day ────────────────────────────────────────────────────────
create table public.quotes (
  id         uuid primary key default gen_random_uuid(),
  text       text not null,
  author     text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.quotes enable row level security;

create policy "quotes_select_all" on public.quotes
  for select using (auth.role() = 'authenticated');

create policy "quotes_admin_insert" on public.quotes
  for insert with check (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "quotes_admin_update" on public.quotes
  for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "quotes_admin_delete" on public.quotes
  for delete using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Seed some starter quotes
insert into public.quotes (text, author) values
  ('The miracle isn''t that I finished. The miracle is that I had the courage to start.', 'John Bingham'),
  ('Run when you can, walk if you have to, crawl if you must; just never give up.', 'Dean Karnazes'),
  ('Your body will argue that there is no justifiable reason to continue. Your only recourse is to call on your spirit.', 'Tim Noakes'),
  ('Pain is temporary. Quitting lasts forever.', 'Lance Armstrong'),
  ('The hard days are the best because that''s when champions are made.', 'Gabby Douglas'),
  ('It''s very hard in the beginning to understand that the whole idea is not to beat the other runners. Eventually you learn that the competition is against the little voice inside you that wants you to quit.', 'George Sheehan'),
  ('Ask yourself: ''Can I give more?'' The answer is usually: ''Yes.''', 'Paul Tergat'),
  ('Running is the greatest metaphor for life because you get out of it what you put into it.', 'Oprah Winfrey');

-- ── Nutrition guides ─────────────────────────────────────────────────────────
create table public.nutrition_guides (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  content     text,           -- rich text / markdown body
  file_url    text,           -- optional PDF link (Supabase Storage)
  pinned      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.nutrition_guides enable row level security;

create policy "nutrition_select_all" on public.nutrition_guides
  for select using (auth.role() = 'authenticated');

create policy "nutrition_admin_all" on public.nutrition_guides
  for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- ── Shoutouts ────────────────────────────────────────────────────────────────
create table public.shoutouts (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete set null,
  message      text not null check (char_length(message) <= 500),
  created_at   timestamptz not null default now()
);

create index shoutouts_created on public.shoutouts (created_at desc);

alter table public.shoutouts enable row level security;

create policy "shoutouts_select_all" on public.shoutouts
  for select using (auth.role() = 'authenticated');

create policy "shoutouts_insert_own" on public.shoutouts
  for insert with check (auth.uid() = author_id);

create policy "shoutouts_delete_own_or_admin" on public.shoutouts
  for delete using (
    auth.uid() = author_id or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
