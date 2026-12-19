-- Tenique: only the name, picture and bio of a profile are public
--
-- The diet (which can hint at health or beliefs), units, servings and dates were readable by anyone through
-- the API. Row policies can't hide columns, so the public ones are granted one by one, and
-- each user reads their whole profile through my_profile().
revoke select on public.profiles from anon, authenticated;
grant select (id, display_name, avatar_url, bio) on public.profiles to anon, authenticated;

create or replace function public.my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.profiles where id = (select auth.uid());
$$;

revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;
