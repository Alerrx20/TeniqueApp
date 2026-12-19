-- Tenique: published recipes outlive the account of their author, without their name
--
-- Other people may have them in their favorites. Runs when the profile is deleted, however that happens
-- (delete-account function or the Supabase dashboard), just before the foreign key cascade: the published
-- recipes no longer point to the profile, so the cascade only deletes the drafts.
create or replace function public.keep_published_recipes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.recipes
  set author_id = null, author_name = 'Cocinero anónimo', author_color = null
  where author_id = old.id and status = 'published';
  return old;
end;
$$;

revoke all on function public.keep_published_recipes() from public, anon, authenticated;

create trigger profiles_keep_published_recipes
  before delete on public.profiles
  for each row execute function public.keep_published_recipes();
