-- Tenique: daily message allowance for the Chef IA (chef-chat Edge Function)

-- One row per user and day. Written only by the chef-chat function (service role);
-- users can read their own rows to show how many messages are left.
create table public.chef_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  messages smallint not null default 0 check (messages >= 0),
  primary key (user_id, day)
);

alter table public.chef_usage enable row level security;

create policy "Users read their own chef usage"
  on public.chef_usage for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.chef_usage from anon, authenticated;
grant select on public.chef_usage to authenticated;

-- The app's day: messages come back at 00:00 Canary time
create or replace function public.chef_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Atlantic/Canary')::date;
$$;

-- Uses one message. Returns how many are left today, or -1 if the limit was already reached.
create or replace function public.chef_consume(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  insert into public.chef_usage as u (user_id, day, messages)
  values (p_user, public.chef_today(), 1)
  on conflict (user_id, day) do update
    set messages = u.messages + 1
    where u.messages < p_limit
  returning u.messages into used;

  if used is null then
    return -1;
  end if;
  return p_limit - used;
end;
$$;

-- Gives the message back when the AI could not answer
create or replace function public.chef_refund(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.chef_usage
  set messages = greatest(messages - 1, 0)
  where user_id = p_user and day = public.chef_today();
$$;

revoke all on function public.chef_consume(uuid, integer), public.chef_refund(uuid) from public, anon, authenticated;
grant execute on function public.chef_consume(uuid, integer), public.chef_refund(uuid) to service_role;
