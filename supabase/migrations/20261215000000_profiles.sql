-- Tenique: user profiles, health data, favorites and media (RF-01, 02, 03, 05)

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.allergen as enum (
  'gluten', 'crustaceans', 'egg', 'fish', 'peanut', 'soy', 'dairy',
  'tree-nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
);

create type public.diet as enum ('vegan', 'vegetarian', 'gluten-free', 'lactose-free');

create type public.unit_system as enum ('metric', 'imperial');

create type public.media_kind as enum ('avatar', 'recipe', 'step');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: public part of the account (RF-04 public profile, RF-05 preferences)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url text check (avatar_url is null or (avatar_url like 'https://%' and char_length(avatar_url) <= 500)),
  bio text not null default '' check (char_length(bio) <= 280),
  locale text not null default 'es' check (locale in ('es', 'en')),
  units public.unit_system not null default 'metric',
  diets public.diet[] not null default '{}',
  household_servings smallint not null default 2 check (household_servings between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "Profiles are readable by everyone"
  on public.profiles for select
  using (true);

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- user_health: allergies are health data (GDPR art. 9), owner-only and
-- stored only after explicit consent
-- ---------------------------------------------------------------------------
create table public.user_health (
  user_id uuid primary key references auth.users (id) on delete cascade,
  allergies public.allergen[] not null default '{}',
  consent_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create trigger user_health_updated_at
  before update on public.user_health
  for each row execute function public.set_updated_at();

alter table public.user_health enable row level security;

create policy "Users read their own health data"
  on public.user_health for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own health data"
  on public.user_health for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own health data"
  on public.user_health for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Withdrawing consent deletes the row
create policy "Users delete their own health data"
  on public.user_health for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- favorites: recipe_id is text until recipes live in the database
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id text not null check (char_length(recipe_id) <= 100),
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

alter table public.favorites enable row level security;

create policy "Users read their own favorites"
  on public.favorites for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own favorites"
  on public.favorites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users remove their own favorites"
  on public.favorites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- media: every object uploaded to R2, so it can be cleaned up when the
-- account is deleted. Rows are written by the r2-upload-url function only.
-- ---------------------------------------------------------------------------
create table public.media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  object_key text not null unique,
  kind public.media_kind not null,
  content_type text not null,
  bytes integer not null check (bytes > 0),
  created_at timestamptz not null default now()
);

create index media_owner_idx on public.media (owner_id);

alter table public.media enable row level security;

create policy "Users read their own media"
  on public.media for select
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------------------
-- Explicit grants for the Data API: only what the app needs, nothing by default.
-- Profiles can only change their editable columns (never id or created_at).
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.user_health, public.favorites, public.media from anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant update (display_name, avatar_url, bio, locale, units, diets, household_servings) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_health to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select on public.media to authenticated;

-- ---------------------------------------------------------------------------
-- New user -> profile, using the name and picture from Google when present
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1),
      ''
    ), 60),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
