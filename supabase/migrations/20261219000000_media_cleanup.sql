-- Tenique: daily clean-up of photos nobody uses (media-cleanup Edge Function)
--
-- Covers what the app can't clean at the moment it happens: an editor closed half way,
-- and accounts that were deleted.

-- ---------------------------------------------------------------------------
-- Deleting an account must not lose the list of its files: the row stays,
-- without an owner, until the clean-up has removed the file from R2
-- ---------------------------------------------------------------------------
alter table public.media alter column owner_id drop not null;
alter table public.media drop constraint media_owner_id_fkey;
alter table public.media
  add constraint media_owner_id_fkey foreign key (owner_id) references auth.users (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Files that no profile, recipe or step shows. Files with an owner get 24 hours,
-- so a photo in a recipe that is still being written is not deleted.
-- Compared by file name, not by full URL: changing the bucket's domain must never make photos look unused.
-- ---------------------------------------------------------------------------
create or replace function public.unused_media(p_limit integer)
returns table (id uuid, object_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.object_key
  from public.media m
  where (m.owner_id is null or m.created_at < now() - interval '24 hours')
    and not exists (select 1 from public.profiles p where p.avatar_url like '%/' || m.object_key)
    and not exists (select 1 from public.recipes r where r.photo_url like '%/' || m.object_key)
    and not exists (select 1 from public.recipe_steps s where s.photo_url like '%/' || m.object_key)
  order by m.created_at
  limit p_limit;
$$;

-- ---------------------------------------------------------------------------
-- The daily job and the function share a random secret made here, so there is no key to copy by hand
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'media_cleanup_secret');

create or replace function public.is_media_cleanup_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'media_cleanup_secret' and decrypted_secret = p_secret
  );
$$;

revoke all on function public.unused_media(integer), public.is_media_cleanup_secret(text)
  from public, anon, authenticated;
grant execute on function public.unused_media(integer), public.is_media_cleanup_secret(text) to service_role;

-- Every day at 04:00 UTC
select cron.schedule(
  'media-cleanup',
  '0 4 * * *',
  $$
  select net.http_post(
    url := 'https://ewftlsienweafotpsybg.supabase.co/functions/v1/media-cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'media_cleanup_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);
