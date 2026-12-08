-- V9 authenticated search quota: Base is always free, limited to 10/day and 100/month.
-- Counters are stored per user and updated atomically by a service-role-only RPC.
create table if not exists public.membership_search_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_period date not null,
  daily_count integer not null default 0 check (daily_count >= 0),
  monthly_period date not null,
  monthly_count integer not null default 0 check (monthly_count >= 0),
  updated_at timestamptz not null default now()
);
alter table public.membership_search_usage enable row level security;
revoke all on table public.membership_search_usage from anon, authenticated, public;
grant select, insert, update on table public.membership_search_usage to service_role;

create or replace function public.consume_membership_search_quota(p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_today date := (now() at time zone 'UTC')::date;
  v_month date := date_trunc('month', (now() at time zone 'UTC'))::date;
  v_plan text := 'base';
  v_daily integer;
  v_monthly integer;
begin
  if p_user_id is null then
    raise exception 'user_id_required' using errcode = '22023';
  end if;

  select s.plan_id into v_plan
  from public.user_subscriptions s
  where s.user_id = p_user_id
    and s.plan_id in ('professional', 'commercial')
    and s.status = 'active'
    and s.starts_at <= v_now
    and s.ends_at > v_now
  order by s.ends_at desc
  limit 1;

  if v_plan in ('professional', 'commercial') then
    return jsonb_build_object(
      'allowed', true, 'planId', v_plan, 'unlimited', true,
      'dailyUsed', null, 'dailyLimit', null,
      'monthlyUsed', null, 'monthlyLimit', null,
      'dailyResetAt', null, 'monthlyResetAt', null
    );
  end if;

  insert into public.membership_search_usage (
    user_id, daily_period, daily_count, monthly_period, monthly_count
  ) values (p_user_id, v_today, 0, v_month, 0)
  on conflict (user_id) do nothing;

  perform 1
  from public.membership_search_usage
  where user_id = p_user_id
  for update;

  update public.membership_search_usage
  set daily_count = case when daily_period <> v_today then 0 else daily_count end,
      daily_period = v_today,
      monthly_count = case when monthly_period <> v_month then 0 else monthly_count end,
      monthly_period = v_month,
      updated_at = v_now
  where user_id = p_user_id;

  select daily_count, monthly_count
    into v_daily, v_monthly
  from public.membership_search_usage
  where user_id = p_user_id;

  if v_daily >= 10 or v_monthly >= 100 then
    return jsonb_build_object(
      'allowed', false, 'planId', 'base', 'unlimited', false,
      'dailyUsed', v_daily, 'dailyLimit', 10,
      'monthlyUsed', v_monthly, 'monthlyLimit', 100,
      'dailyResetAt', ((v_today + 1)::timestamp at time zone 'UTC'),
      'monthlyResetAt', ((v_month + interval '1 month') at time zone 'UTC')
    );
  end if;

  update public.membership_search_usage
  set daily_count = daily_count + 1,
      monthly_count = monthly_count + 1,
      updated_at = v_now
  where user_id = p_user_id
  returning daily_count, monthly_count into v_daily, v_monthly;

  return jsonb_build_object(
    'allowed', true, 'planId', 'base', 'unlimited', false,
    'dailyUsed', v_daily, 'dailyLimit', 10,
    'monthlyUsed', v_monthly, 'monthlyLimit', 100,
    'dailyResetAt', ((v_today + 1)::timestamp at time zone 'UTC'),
    'monthlyResetAt', ((v_month + interval '1 month') at time zone 'UTC')
  );
end;
$$;

revoke all on function public.consume_membership_search_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_membership_search_quota(uuid) to service_role;
