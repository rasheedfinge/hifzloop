-- HifzLoop Supabase Schema (001_hifzloop_schema.sql)
-- Tables with Row Level Security (RLS) enabled and strict per-user policies (auth.uid() = user_id).

create or replace function public.hifz_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. User playback & chunk preferences
create table if not exists public.hifz_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reciter_id text not null default '253',
  chunk_size text not null default 'short' check (chunk_size in ('short', 'medium', 'long', 'extended')),
  bridge_overlap boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_hifz_profiles_updated_at on public.hifz_profiles;
create trigger trg_hifz_profiles_updated_at
  before update on public.hifz_profiles
  for each row execute function public.hifz_set_updated_at();

-- 2. Per-surah active stage and current chunk pointer
create table if not exists public.hifz_surah_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  surah_number smallint not null check (surah_number between 1 and 114),
  stage text not null default '0',
  current_chunk text not null default '',
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, surah_number)
);

create index if not exists idx_hifz_surah_progress_user
  on public.hifz_surah_progress (user_id, surah_number);

drop trigger if exists trg_hifz_surah_progress_updated_at on public.hifz_surah_progress;
create trigger trg_hifz_surah_progress_updated_at
  before update on public.hifz_surah_progress
  for each row execute function public.hifz_set_updated_at();

-- 3. Spaced-repetition review state per ayah chunk (e.g. chunk_key = "72:1-3")
create table if not exists public.hifz_chunk_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_key text not null,
  surah_number smallint not null check (surah_number between 1 and 114),
  next_review_at timestamptz,
  interval_days integer not null default 0 check (interval_days >= 0),
  ease_factor double precision not null default 2.5 check (ease_factor >= 1.3),
  reps integer not null default 0 check (reps >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, chunk_key)
);

create index if not exists idx_hifz_chunk_reviews_due
  on public.hifz_chunk_reviews (user_id, next_review_at);

create index if not exists idx_hifz_chunk_reviews_surah
  on public.hifz_chunk_reviews (user_id, surah_number);

drop trigger if exists trg_hifz_chunk_reviews_updated_at on public.hifz_chunk_reviews;
create trigger trg_hifz_chunk_reviews_updated_at
  before update on public.hifz_chunk_reviews
  for each row execute function public.hifz_set_updated_at();

-- Enable Row Level Security on all tables
alter table public.hifz_profiles enable row level security;
alter table public.hifz_surah_progress enable row level security;
alter table public.hifz_chunk_reviews enable row level security;

-- RLS Policies: hifz_profiles
drop policy if exists "hifz_profiles_select_own" on public.hifz_profiles;
create policy "hifz_profiles_select_own" on public.hifz_profiles
  for select using (auth.uid() = user_id);

drop policy if exists "hifz_profiles_insert_own" on public.hifz_profiles;
create policy "hifz_profiles_insert_own" on public.hifz_profiles
  for insert with check (auth.uid() = user_id);

drop policy if exists "hifz_profiles_update_own" on public.hifz_profiles;
create policy "hifz_profiles_update_own" on public.hifz_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "hifz_profiles_delete_own" on public.hifz_profiles;
create policy "hifz_profiles_delete_own" on public.hifz_profiles
  for delete using (auth.uid() = user_id);

-- RLS Policies: hifz_surah_progress
drop policy if exists "hifz_surah_progress_select_own" on public.hifz_surah_progress;
create policy "hifz_surah_progress_select_own" on public.hifz_surah_progress
  for select using (auth.uid() = user_id);

drop policy if exists "hifz_surah_progress_insert_own" on public.hifz_surah_progress;
create policy "hifz_surah_progress_insert_own" on public.hifz_surah_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "hifz_surah_progress_update_own" on public.hifz_surah_progress;
create policy "hifz_surah_progress_update_own" on public.hifz_surah_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "hifz_surah_progress_delete_own" on public.hifz_surah_progress;
create policy "hifz_surah_progress_delete_own" on public.hifz_surah_progress
  for delete using (auth.uid() = user_id);

-- RLS Policies: hifz_chunk_reviews
drop policy if exists "hifz_chunk_reviews_select_own" on public.hifz_chunk_reviews;
create policy "hifz_chunk_reviews_select_own" on public.hifz_chunk_reviews
  for select using (auth.uid() = user_id);

drop policy if exists "hifz_chunk_reviews_insert_own" on public.hifz_chunk_reviews;
create policy "hifz_chunk_reviews_insert_own" on public.hifz_chunk_reviews
  for insert with check (auth.uid() = user_id);

drop policy if exists "hifz_chunk_reviews_update_own" on public.hifz_chunk_reviews;
create policy "hifz_chunk_reviews_update_own" on public.hifz_chunk_reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "hifz_chunk_reviews_delete_own" on public.hifz_chunk_reviews;
create policy "hifz_chunk_reviews_delete_own" on public.hifz_chunk_reviews
  for delete using (auth.uid() = user_id);
