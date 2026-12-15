-- Preparation only; review before applying. No direct user access to the quota table.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.study_ai_daily_usage (
  user_id uuid not null,
  usage_date date not null,
  requests integer not null check (requests between 1 and 10),
  primary key (user_id, usage_date)
);
revoke all on private.study_ai_daily_usage from public, anon, authenticated;
alter table private.study_ai_daily_usage enable row level security;
create or replace function public.consume_study_ai_quota(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = pg_catalog
as $$
declare recorded integer;
begin
  if p_user_id is null then return false; end if;
  insert into private.study_ai_daily_usage (user_id, usage_date, requests)
  values (p_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date) do update
    set requests = private.study_ai_daily_usage.requests + 1
    where private.study_ai_daily_usage.requests < 10
  returning requests into recorded;
  return recorded is not null;
end;
$$;
revoke all on function public.consume_study_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_study_ai_quota(uuid) to service_role;
