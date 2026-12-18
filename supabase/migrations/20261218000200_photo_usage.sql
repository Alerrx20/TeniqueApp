-- Tenique: daily allowance of AI photos (recipe-photo Edge Function, Gemini image model)

-- One row per user and day. Written only by recipe-photo (service role).
create table public.photo_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  photos smallint not null default 0 check (photos >= 0),
  primary key (user_id, day)
);

alter table public.photo_usage enable row level security;

create policy "Users read their own photo usage"
  on public.photo_usage for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.photo_usage from anon, authenticated;
grant select on public.photo_usage to authenticated;

-- Uses one photo. Returns how many are left today, or -1 if the limit was already reached.
create or replace function public.photo_consume(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  insert into public.photo_usage as u (user_id, day, photos)
  values (p_user, public.chef_today(), 1)
  on conflict (user_id, day) do update
    set photos = u.photos + 1
    where u.photos < p_limit
  returning u.photos into used;

  if used is null then
    return -1;
  end if;
  return p_limit - used;
end;
$$;

-- Gives the photo back when the AI could not make it
create or replace function public.photo_refund(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.photo_usage
  set photos = greatest(photos - 1, 0)
  where user_id = p_user and day = public.chef_today();
$$;

revoke all on function public.photo_consume(uuid, integer), public.photo_refund(uuid) from public, anon, authenticated;
grant execute on function public.photo_consume(uuid, integer), public.photo_refund(uuid) to service_role;
