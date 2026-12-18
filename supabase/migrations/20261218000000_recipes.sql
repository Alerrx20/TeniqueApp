-- Tenique: recipes, ingredients and steps in the database (RF-06 catalogue, RF-07 community recipes)
--
-- A recipe is either:
--   * official (Tenique catalogue): official = true, no author_id
--   * written by a user: author_id = their profile, starts as a draft and is published by them
--   * credited to someone without an account (seed examples, later imports): author_name / author_color
--
-- The source columns are there for the future "import recipe" feature (text, photo, cookbook,
-- web page, YouTube / TikTok / Reels): it will fill the same tables as a draft the user reviews.

-- ---------------------------------------------------------------------------
-- Enums (values match src/features/recipes/domain/recipe.ts)
-- ---------------------------------------------------------------------------
create type public.recipe_category as enum ('starters', 'mains', 'desserts');

create type public.recipe_difficulty as enum ('easy', 'medium', 'hard');

create type public.ingredient_unit as enum ('kg', 'g', 'ml', 'l', 'unit', 'tsp', 'bunch', 'pinch');

create type public.recipe_status as enum ('draft', 'published');

-- Where the recipe came from. 'tenique' = our catalogue, 'original' = typed by its author,
-- the rest are reserved for the import feature.
create type public.recipe_source as enum ('tenique', 'original', 'text', 'photo', 'book', 'web', 'video');

-- ---------------------------------------------------------------------------
-- recipes
-- ---------------------------------------------------------------------------
create table public.recipes (
  -- Text so the catalogue keeps readable URLs (/recipe/papas); user recipes get a uuid
  id text primary key default gen_random_uuid()::text
    check (id ~ '^[a-z0-9][a-z0-9-]{1,99}$'),
  -- References profiles (not auth.users) so the API can embed the author's name and picture
  author_id uuid references public.profiles (id) on delete cascade,
  official boolean not null default false,
  -- Credit for authors without an account (seed examples, imported recipes)
  author_name text check (author_name is null or char_length(author_name) between 1 and 60),
  author_color text check (author_color is null or author_color ~ '^#[0-9A-Fa-f]{6}$'),

  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 500),
  region text not null default '' check (char_length(region) <= 60),
  category public.recipe_category not null,
  minutes smallint not null check (minutes between 1 and 1440),
  difficulty public.recipe_difficulty not null default 'easy',
  servings smallint not null check (servings between 1 and 50),
  -- Estimated cost per serving in euros; null when the author did not give one
  price_per_serving numeric(6, 2) check (price_per_serving is null or price_per_serving between 0 and 9999),
  diets public.diet[] not null default '{}',
  -- Declared by the author (EU 14). Shown as a warning against the user's allergies
  allergens public.allergen[] not null default '{}',

  -- Text or photo generated with AI (shown as a label)
  ai_generated boolean not null default false,
  -- Gradient shown while there is no photo, or while it loads: background, main, secondary, accent
  tone text[] not null default '{#3A2E24,#B8864B,#8C4A2B,#6E7F3A}'
    check (array_length(tone, 1) = 4 and array_to_string(tone, ',') ~ '^(#[0-9A-Fa-f]{6},){3}#[0-9A-Fa-f]{6}$'),
  -- Public URL of the cover photo in R2 (uploaded through r2-upload-url)
  photo_url text check (photo_url is null or (photo_url like 'https://%' and char_length(photo_url) <= 500)),

  status public.recipe_status not null default 'draft',
  published_at timestamptz,

  source public.recipe_source not null default 'original',
  source_url text check (source_url is null or (source_url ~ '^https?://' and char_length(source_url) <= 1000)),
  -- Book title, channel or account the recipe was taken from
  source_name text check (source_name is null or char_length(source_name) <= 120),

  -- Kept up to date by the ratings feature; static for now
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint recipes_has_author check (official or author_id is not null or author_name is not null),
  constraint recipes_official_has_no_owner check (not (official and author_id is not null))
);

create index recipes_published_idx on public.recipes (published_at desc) where status = 'published';
create index recipes_author_idx on public.recipes (author_id) where author_id is not null;

create trigger recipes_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

-- published_at is set the first time a recipe is published and kept after that
create or replace function public.set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end;
$$;

create trigger recipes_published_at
  before insert or update of status on public.recipes
  for each row execute function public.set_published_at();

-- ---------------------------------------------------------------------------
-- recipe_ingredients: ordered by position, which the steps refer to
-- ---------------------------------------------------------------------------
create table public.recipe_ingredients (
  recipe_id text not null references public.recipes (id) on delete cascade,
  position smallint not null check (position between 0 and 99),
  quantity numeric(8, 2) not null check (quantity > 0),
  unit public.ingredient_unit not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  note text check (note is null or char_length(note) <= 120),
  primary key (recipe_id, position)
);

-- ---------------------------------------------------------------------------
-- recipe_steps
-- ---------------------------------------------------------------------------
create table public.recipe_steps (
  recipe_id text not null references public.recipes (id) on delete cascade,
  position smallint not null check (position between 0 and 99),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Positions of the ingredients used in this step (cooking mode highlights them)
  ingredient_positions smallint[] not null default '{}',
  photo_url text check (photo_url is null or (photo_url like 'https://%' and char_length(photo_url) <= 500)),
  primary key (recipe_id, position)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- Published recipes are public; drafts are only visible to their author.
-- Ingredients and steps follow their recipe: the subquery runs under the
-- recipes policies, so they are visible exactly when the recipe is.
-- ---------------------------------------------------------------------------
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;

create policy "Published recipes are readable by everyone, drafts by their author"
  on public.recipes for select
  using (status = 'published' or (select auth.uid()) = author_id);

create policy "Users create their own recipes"
  on public.recipes for insert
  to authenticated
  with check ((select auth.uid()) = author_id and not official);

create policy "Users update their own recipes"
  on public.recipes for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id and not official);

create policy "Users delete their own recipes"
  on public.recipes for delete
  to authenticated
  using ((select auth.uid()) = author_id);

create policy "Ingredients are readable with their recipe"
  on public.recipe_ingredients for select
  using (exists (select 1 from public.recipes r where r.id = recipe_id));

create policy "Users write ingredients of their own recipes"
  on public.recipe_ingredients for insert
  to authenticated
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())));

create policy "Users delete ingredients of their own recipes"
  on public.recipe_ingredients for delete
  to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())));

create policy "Steps are readable with their recipe"
  on public.recipe_steps for select
  using (exists (select 1 from public.recipes r where r.id = recipe_id));

create policy "Users write steps of their own recipes"
  on public.recipe_steps for insert
  to authenticated
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())));

create policy "Users delete steps of their own recipes"
  on public.recipe_steps for delete
  to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Grants: users can only write the columns they own. official, author credit,
-- ratings and dates are never writable from the app.
-- ---------------------------------------------------------------------------
revoke all on public.recipes, public.recipe_ingredients, public.recipe_steps from anon, authenticated;

grant select on public.recipes, public.recipe_ingredients, public.recipe_steps to anon, authenticated;

grant insert (author_id, title, description, region, category, minutes, difficulty, servings, price_per_serving,
              diets, allergens, ai_generated, tone, photo_url, status, source, source_url, source_name)
  on public.recipes to authenticated;
grant update (title, description, region, category, minutes, difficulty, servings, price_per_serving,
              diets, allergens, ai_generated, tone, photo_url, status, source, source_url, source_name)
  on public.recipes to authenticated;
grant delete on public.recipes to authenticated;

grant insert, delete on public.recipe_ingredients, public.recipe_steps to authenticated;

-- ---------------------------------------------------------------------------
-- save_recipe: creates or updates a recipe with its ingredients and steps in
-- one transaction. Runs as the caller, so every policy and grant above applies.
--
--   p_id          null to create, the recipe id to update
--   p_recipe      { title, description, region, category, minutes, difficulty, servings,
--                   price_per_serving, diets, allergens, ai_generated, tone, photo_url,
--                   status, source, source_url, source_name }
--   p_ingredients [{ quantity, unit, name, note }]  in order
--   p_steps       [{ body, ingredient_positions, photo_url }]  in order
--
-- Returns the recipe id.
-- ---------------------------------------------------------------------------
create or replace function public.save_recipe(p_id text, p_recipe jsonb, p_ingredients jsonb, p_steps jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  rid text;
  r public.recipes;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if jsonb_typeof(p_ingredients) <> 'array' or jsonb_typeof(p_steps) <> 'array' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_ingredients) > 100 or jsonb_array_length(p_steps) > 100 then
    raise exception 'too_many_items' using errcode = '22023';
  end if;
  if p_recipe ->> 'status' = 'published'
     and (jsonb_array_length(p_ingredients) = 0 or jsonb_array_length(p_steps) = 0) then
    raise exception 'incomplete_recipe' using errcode = '22023';
  end if;

  -- Fills the editable columns from the payload; anything missing keeps the column default
  r := jsonb_populate_record(null::public.recipes, p_recipe);

  if p_id is null then
    insert into public.recipes (
      author_id, title, description, region, category, minutes, difficulty, servings, price_per_serving,
      diets, allergens, ai_generated, tone, photo_url, status, source, source_url, source_name
    ) values (
      uid, r.title, coalesce(r.description, ''), coalesce(r.region, ''), r.category, r.minutes,
      coalesce(r.difficulty, 'easy'), r.servings, r.price_per_serving,
      coalesce(r.diets, '{}'), coalesce(r.allergens, '{}'), coalesce(r.ai_generated, false),
      coalesce(r.tone, '{#3A2E24,#B8864B,#8C4A2B,#6E7F3A}'), r.photo_url, coalesce(r.status, 'draft'),
      coalesce(r.source, 'original'), r.source_url, r.source_name
    )
    returning id into rid;
  else
    update public.recipes set
      title = r.title,
      description = coalesce(r.description, ''),
      region = coalesce(r.region, ''),
      category = r.category,
      minutes = r.minutes,
      difficulty = coalesce(r.difficulty, 'easy'),
      servings = r.servings,
      price_per_serving = r.price_per_serving,
      diets = coalesce(r.diets, '{}'),
      allergens = coalesce(r.allergens, '{}'),
      ai_generated = coalesce(r.ai_generated, false),
      tone = coalesce(r.tone, tone),
      photo_url = r.photo_url,
      status = coalesce(r.status, status),
      -- Where it came from is kept unless the payload says otherwise
      source = coalesce(r.source, source),
      source_url = case when p_recipe ? 'source_url' then r.source_url else source_url end,
      source_name = case when p_recipe ? 'source_name' then r.source_name else source_name end
    where id = p_id
    returning id into rid;

    -- Not found, or not this user's recipe (the update policy hides it)
    if rid is null then
      raise exception 'recipe_not_found' using errcode = 'P0002';
    end if;

    delete from public.recipe_ingredients where recipe_id = rid;
    delete from public.recipe_steps where recipe_id = rid;
  end if;

  insert into public.recipe_ingredients (recipe_id, position, quantity, unit, name, note)
  select rid, (i.ord - 1)::smallint, (i.value ->> 'quantity')::numeric, (i.value ->> 'unit')::public.ingredient_unit,
         btrim(i.value ->> 'name'), nullif(btrim(i.value ->> 'note'), '')
  from jsonb_array_elements(p_ingredients) with ordinality as i (value, ord);

  insert into public.recipe_steps (recipe_id, position, body, ingredient_positions, photo_url)
  select rid, (s.ord - 1)::smallint, btrim(s.value ->> 'body'),
         coalesce(
           (select array_agg(p::smallint) from jsonb_array_elements_text(s.value -> 'ingredient_positions') as p),
           '{}'
         ),
         nullif(s.value ->> 'photo_url', '')
  from jsonb_array_elements(p_steps) with ordinality as s (value, ord);

  return rid;
end;
$$;

revoke all on function public.save_recipe(text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_recipe(text, jsonb, jsonb, jsonb) to authenticated;
