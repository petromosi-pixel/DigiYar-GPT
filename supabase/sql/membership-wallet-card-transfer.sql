-- DigiYar wallet and manual card-transfer billing core.
-- Apply only after the migration order documented in docs/V9-BILLING-SETUP.md.
-- This file is a reviewed draft. Do not execute against Supabase until approved.
-- All money values are integer Toman. No card PAN/CVV/expiry or raw receipt image is stored.

create table if not exists public.membership_plan_pricing (
  plan_id text primary key check (plan_id in ('professional','commercial')),
  monthly_price_toman bigint not null check (monthly_price_toman between 1000 and 10000000000),
  enabled boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.membership_discount_rules (
  months smallint primary key check (months in (1,3,6,9,12)),
  discount_percent smallint not null check (discount_percent between 0 and 90),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance_toman bigint not null default 0 check (balance_toman >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_toman bigint not null check (amount_toman <> 0),
  balance_after_toman bigint not null check (balance_after_toman >= 0),
  entry_type text not null check (entry_type in ('card_topup','subscription_purchase','refund','admin_adjustment')),
  source_type text not null,
  source_id text not null,
  description text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(source_type,source_id)
);
create index if not exists wallet_ledger_user_created_idx
  on public.wallet_ledger_entries(user_id,created_at desc);

create table if not exists public.manual_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('wallet_topup','subscription')),
  plan_id text check (plan_id in ('professional','commercial')),
  months smallint check (months in (1,3,6,9,12)),
  monthly_price_toman bigint,
  discount_percent smallint,
  amount_toman bigint not null check (amount_toman between 1 and 10000000000),
  idempotency_key text not null,
  bank_tracking_code text not null check (char_length(trim(bank_tracking_code)) between 4 and 100),
  payer_name text not null check (char_length(trim(payer_name)) between 2 and 120),
  transferred_at timestamptz not null,
  user_note text not null default '',
  status text not null default 'pending_review' check (status in ('pending_review','approved','rejected')),
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manual_payment_request_kind_check check (
    (request_type='wallet_topup' and plan_id is null and months is null and monthly_price_toman is null and discount_percent is null)
    or
    (request_type='subscription' and plan_id is not null and months is not null and monthly_price_toman is not null and discount_percent is not null)
  ),
  unique(user_id,idempotency_key)
);
create index if not exists manual_payment_requests_user_created_idx
  on public.manual_payment_requests(user_id,created_at desc);
create index if not exists manual_payment_requests_review_idx
  on public.manual_payment_requests(status,created_at)
  where status='pending_review';
create unique index if not exists manual_payment_requests_tracking_code_active_uidx
  on public.manual_payment_requests(lower(trim(bank_tracking_code)))
  where status in ('pending_review','approved');

create table if not exists public.wallet_subscription_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null check (plan_id in ('professional','commercial')),
  months smallint not null check (months in (1,3,6,9,12)),
  monthly_price_toman bigint not null check (monthly_price_toman > 0),
  discount_percent smallint not null check (discount_percent between 0 and 90),
  amount_toman bigint not null check (amount_toman > 0),
  status text not null default 'pending' check (status in ('pending','paid','insufficient_funds','cancelled')),
  idempotency_key text not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,idempotency_key)
);
create index if not exists wallet_subscription_orders_user_created_idx
  on public.wallet_subscription_orders(user_id,created_at desc);

create table if not exists public.billing_admin_events (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists billing_admin_events_target_idx
  on public.billing_admin_events(target_type,target_id,created_at desc);

-- Existing subscription source constraint is expanded for manual transfer and wallet purchases.
alter table public.membership_payment_orders
  drop constraint if exists membership_payment_orders_discount_percent_check;
alter table public.membership_payment_orders
  add constraint membership_payment_orders_discount_percent_check
  check (discount_percent between 0 and 90);
alter table public.user_subscriptions
  drop constraint if exists user_subscriptions_source_check;
alter table public.user_subscriptions
  add constraint user_subscriptions_source_check
  check (source in ('admin_grant','payment_provider','card_transfer','wallet','migration'));

create or replace function public.prevent_wallet_ledger_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'wallet_ledger_is_append_only' using errcode='55000';
end;
$$;
drop trigger if exists wallet_ledger_no_update on public.wallet_ledger_entries;
create trigger wallet_ledger_no_update
before update or delete on public.wallet_ledger_entries
for each row execute function public.prevent_wallet_ledger_mutation();

create or replace function public.billing_require_service_role()
returns void
language plpgsql
security invoker
set search_path = pg_catalog
as $$
begin
  if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode='42501';
  end if;
end;
$$;

create or replace function public.billing_set_pricing(
  p_admin_user_id uuid,
  p_plan_id text,
  p_monthly_price_toman bigint,
  p_discount_rules jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_months integer;
  v_discount integer;
begin
  perform public.billing_require_service_role();
  if p_admin_user_id is null or not exists(select 1 from auth.users where id=p_admin_user_id) then
    raise exception 'valid_admin_required' using errcode='22023';
  end if;
  if p_plan_id not in ('professional','commercial')
     or p_monthly_price_toman not between 1000 and 10000000000
     or jsonb_typeof(p_discount_rules) <> 'object' then
    raise exception 'invalid_pricing' using errcode='22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_discount_rules)) <> 5 then
    raise exception 'all_duration_discounts_required' using errcode='22023';
  end if;
  insert into public.membership_plan_pricing(plan_id,monthly_price_toman,enabled,updated_by,updated_at)
  values(p_plan_id,p_monthly_price_toman,true,p_admin_user_id,now())
  on conflict(plan_id) do update set monthly_price_toman=excluded.monthly_price_toman,
    enabled=true,updated_by=excluded.updated_by,updated_at=now();
  for v_months,v_discount in
    select key::integer,value::integer from jsonb_each_text(p_discount_rules)
  loop
    if v_months not in (1,3,6,9,12) or v_discount not between 0 and 90 then
      raise exception 'invalid_discount_rule' using errcode='22023';
    end if;
    insert into public.membership_discount_rules(months,discount_percent,updated_by,updated_at)
    values(v_months,v_discount,p_admin_user_id,now())
    on conflict(months) do update set discount_percent=excluded.discount_percent,
      updated_by=excluded.updated_by,updated_at=now();
  end loop;
  if (select count(*) from public.membership_discount_rules where months in (1,3,6,9,12)) <> 5 then
    raise exception 'incomplete_discount_rules' using errcode='22023';
  end if;
  insert into public.billing_admin_events(admin_user_id,event_type,target_type,target_id,details)
  values(p_admin_user_id,'pricing_updated','plan',p_plan_id,
    jsonb_build_object('monthly_price_toman',p_monthly_price_toman,'discount_rules',p_discount_rules));
  return jsonb_build_object('updated',true,'plan_id',p_plan_id);
end;
$$;

create or replace function public.billing_wallet_summary(p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_balance bigint;
  v_entries jsonb;
begin
  perform public.billing_require_service_role();
  if p_user_id is null then raise exception 'user_required' using errcode='22023'; end if;
  insert into public.wallet_accounts(user_id) values(p_user_id) on conflict(user_id) do nothing;
  select balance_toman into v_balance from public.wallet_accounts where user_id=p_user_id;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_entries
  from (
    select id,amount_toman,balance_after_toman,entry_type,description,created_at
    from public.wallet_ledger_entries where user_id=p_user_id
    order by created_at desc limit 30
  ) x;
  return jsonb_build_object('balance_toman',v_balance,'entries',v_entries);
end;
$$;

create or replace function public.billing_create_manual_transfer_request(
  p_user_id uuid,
  p_request_type text,
  p_amount_toman bigint,
  p_plan_id text,
  p_months integer,
  p_idempotency_key text,
  p_bank_tracking_code text,
  p_payer_name text,
  p_transferred_at timestamptz,
  p_user_note text default ''
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_monthly bigint;
  v_discount integer;
  v_expected bigint;
  v_request public.manual_payment_requests%rowtype;
begin
  perform public.billing_require_service_role();
  if p_user_id is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{16,100}$'
     or coalesce(trim(p_bank_tracking_code),'')='' or coalesce(trim(p_payer_name),'')=''
     or p_transferred_at is null or p_transferred_at > now()+interval '10 minutes'
     or p_transferred_at < now()-interval '90 days' then
    raise exception 'invalid_transfer_request' using errcode='22023';
  end if;
  if p_request_type='wallet_topup' then
    if p_amount_toman not between 10000 and 1000000000 or p_plan_id is not null or p_months is not null then
      raise exception 'invalid_topup_amount' using errcode='22023';
    end if;
    v_monthly:=null; v_discount:=null; v_expected:=p_amount_toman;
  elsif p_request_type='subscription' then
    select monthly_price_toman into v_monthly from public.membership_plan_pricing
      where plan_id=p_plan_id and enabled=true;
    select discount_percent into v_discount from public.membership_discount_rules where months=p_months;
    if v_monthly is null or v_discount is null or p_months not in (1,3,6,9,12) then
      raise exception 'pricing_not_configured' using errcode='55000';
    end if;
    v_expected:=round((v_monthly*p_months)::numeric*(100-v_discount)/100)::bigint;
    if p_amount_toman is not null and p_amount_toman<>v_expected then
      raise exception 'amount_mismatch' using errcode='22023';
    end if;
  else
    raise exception 'invalid_request_type' using errcode='22023';
  end if;
  insert into public.manual_payment_requests(
    user_id,request_type,plan_id,months,monthly_price_toman,discount_percent,amount_toman,
    idempotency_key,bank_tracking_code,payer_name,transferred_at,user_note
  ) values (
    p_user_id,p_request_type,case when p_request_type='subscription' then p_plan_id end,
    case when p_request_type='subscription' then p_months::smallint end,
    v_monthly,v_discount,v_expected,p_idempotency_key,trim(p_bank_tracking_code),
    trim(p_payer_name),p_transferred_at,left(coalesce(p_user_note,''),500)
  ) on conflict(user_id,idempotency_key) do nothing;
  select * into v_request from public.manual_payment_requests
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if v_request.request_type<>p_request_type or v_request.amount_toman<>v_expected
     or v_request.bank_tracking_code<>trim(p_bank_tracking_code) then
    raise exception 'idempotency_key_reused_with_different_request' using errcode='22023';
  end if;
  return jsonb_build_object('request_id',v_request.id,'status',v_request.status,
    'amount_toman',v_request.amount_toman,'request_type',v_request.request_type);
end;
$$;

create or replace function public.billing_create_wallet_subscription_order(
  p_user_id uuid,p_plan_id text,p_months integer,p_idempotency_key text
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_monthly bigint;
  v_discount integer;
  v_amount bigint;
  v_order public.wallet_subscription_orders%rowtype;
begin
  perform public.billing_require_service_role();
  if p_user_id is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{16,100}$' then
    raise exception 'invalid_wallet_order' using errcode='22023';
  end if;
  select monthly_price_toman into v_monthly from public.membership_plan_pricing
    where plan_id=p_plan_id and enabled=true;
  select discount_percent into v_discount from public.membership_discount_rules where months=p_months;
  if v_monthly is null or v_discount is null or p_months not in (1,3,6,9,12) then
    raise exception 'pricing_not_configured' using errcode='55000';
  end if;
  v_amount:=round((v_monthly*p_months)::numeric*(100-v_discount)/100)::bigint;
  insert into public.wallet_subscription_orders(
    user_id,plan_id,months,monthly_price_toman,discount_percent,amount_toman,idempotency_key
  ) values(p_user_id,p_plan_id,p_months,v_monthly,v_discount,v_amount,p_idempotency_key)
  on conflict(user_id,idempotency_key) do nothing;
  select * into v_order from public.wallet_subscription_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if v_order.plan_id<>p_plan_id or v_order.months<>p_months or v_order.amount_toman<>v_amount then
    raise exception 'idempotency_key_reused_with_different_order' using errcode='22023';
  end if;
  insert into public.wallet_accounts(user_id) values(p_user_id) on conflict(user_id) do nothing;
  return jsonb_build_object('order_id',v_order.id,'status',v_order.status,
    'amount_toman',v_order.amount_toman,'balance_toman',
    (select balance_toman from public.wallet_accounts where user_id=p_user_id));
end;
$$;

create or replace function public.billing_pay_wallet_subscription_order(p_order_id uuid,p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_order public.wallet_subscription_orders%rowtype;
  v_balance bigint;
  v_start timestamptz;
  v_end timestamptz;
  v_subscription_id uuid;
begin
  perform public.billing_require_service_role();
  select * into v_order from public.wallet_subscription_orders
    where id=p_order_id and user_id=p_user_id for update;
  if not found then raise exception 'wallet_order_not_found' using errcode='P0002'; end if;
  if v_order.status='paid' then
    return jsonb_build_object('paid',true,'already_paid',true,'order_id',v_order.id);
  end if;
  if v_order.status not in ('pending','insufficient_funds') then
    raise exception 'wallet_order_not_payable' using errcode='22023';
  end if;
  insert into public.wallet_accounts(user_id) values(p_user_id) on conflict(user_id) do nothing;
  select balance_toman into v_balance from public.wallet_accounts where user_id=p_user_id for update;
  if v_balance<v_order.amount_toman then
    update public.wallet_subscription_orders set status='insufficient_funds',updated_at=now() where id=v_order.id;
    return jsonb_build_object('paid',false,'insufficient_funds',true,
      'amount_toman',v_order.amount_toman,'balance_toman',v_balance);
  end if;
  update public.wallet_accounts set balance_toman=balance_toman-v_order.amount_toman,updated_at=now()
    where user_id=p_user_id returning balance_toman into v_balance;
  insert into public.wallet_ledger_entries(
    user_id,amount_toman,balance_after_toman,entry_type,source_type,source_id,description
  ) values(p_user_id,-v_order.amount_toman,v_balance,'subscription_purchase',
    'wallet_subscription_order',v_order.id::text,'خرید اشتراک از کیف پول');
  select greatest(now(),coalesce(max(ends_at),now())) into v_start
    from public.user_subscriptions where user_id=p_user_id and status='active' and ends_at>now();
  v_end:=v_start+make_interval(months=>v_order.months);
  insert into public.user_subscriptions(user_id,plan_id,status,starts_at,ends_at,source,provider_reference)
  values(p_user_id,v_order.plan_id,'active',v_start,v_end,'wallet','wallet:'||v_order.id::text)
  returning id into v_subscription_id;
  update public.wallet_subscription_orders set status='paid',paid_at=now(),updated_at=now() where id=v_order.id;
  return jsonb_build_object('paid',true,'already_paid',false,'order_id',v_order.id,
    'subscription_id',v_subscription_id,'balance_toman',v_balance,'starts_at',v_start,'ends_at',v_end);
end;
$$;

create or replace function public.billing_review_manual_transfer(
  p_request_id uuid,p_admin_user_id uuid,p_approve boolean,p_admin_note text default ''
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_request public.manual_payment_requests%rowtype;
  v_balance bigint;
  v_start timestamptz;
  v_end timestamptz;
  v_subscription_id uuid;
begin
  perform public.billing_require_service_role();
  if p_admin_user_id is null or not exists(select 1 from auth.users where id=p_admin_user_id) then
    raise exception 'valid_admin_required' using errcode='22023';
  end if;
  select * into v_request from public.manual_payment_requests where id=p_request_id for update;
  if not found then raise exception 'transfer_request_not_found' using errcode='P0002'; end if;
  if v_request.status<>'pending_review' then
    return jsonb_build_object('reviewed',true,'already_reviewed',true,'status',v_request.status);
  end if;
  if p_approve then
    if v_request.request_type='wallet_topup' then
      insert into public.wallet_accounts(user_id) values(v_request.user_id) on conflict(user_id) do nothing;
      select balance_toman into v_balance from public.wallet_accounts where user_id=v_request.user_id for update;
      update public.wallet_accounts set balance_toman=balance_toman+v_request.amount_toman,updated_at=now()
        where user_id=v_request.user_id returning balance_toman into v_balance;
      insert into public.wallet_ledger_entries(
        user_id,amount_toman,balance_after_toman,entry_type,source_type,source_id,description,created_by
      ) values(v_request.user_id,v_request.amount_toman,v_balance,'card_topup',
        'manual_transfer_request',v_request.id::text,'شارژ کیف پول با کارت‌به‌کارت',p_admin_user_id);
    else
      select greatest(now(),coalesce(max(ends_at),now())) into v_start
        from public.user_subscriptions where user_id=v_request.user_id and status='active' and ends_at>now();
      v_end:=v_start+make_interval(months=>v_request.months);
      insert into public.user_subscriptions(user_id,plan_id,status,starts_at,ends_at,source,provider_reference)
      values(v_request.user_id,v_request.plan_id,'active',v_start,v_end,'card_transfer',
        'card_transfer:'||v_request.id::text)
      returning id into v_subscription_id;
    end if;
  end if;
  update public.manual_payment_requests set status=case when p_approve then 'approved' else 'rejected' end,
    admin_note=left(coalesce(p_admin_note,''),1000),reviewed_by=p_admin_user_id,reviewed_at=now(),updated_at=now()
    where id=v_request.id;
  insert into public.billing_admin_events(admin_user_id,event_type,target_type,target_id,details)
  values(p_admin_user_id,case when p_approve then 'manual_transfer_approved' else 'manual_transfer_rejected' end,
    'manual_payment_request',v_request.id::text,
    jsonb_build_object('amount_toman',v_request.amount_toman,'request_type',v_request.request_type));
  return jsonb_build_object('reviewed',true,'approved',p_approve,'request_id',v_request.id,
    'wallet_balance_toman',v_balance,'subscription_id',v_subscription_id);
end;
$$;


-- Replace the legacy hard-coded Zarinpal price validator with live admin pricing.
create or replace function public.create_membership_payment_order(
  p_user_id uuid,p_plan_id text,p_months integer,p_discount_percent integer,
  p_amount_toman bigint,p_amount_rial bigint,p_idempotency_key text
) returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $
declare
  v_monthly bigint;
  v_discount integer;
  v_expected bigint;
  v_order public.membership_payment_orders%rowtype;
begin
  perform public.billing_require_service_role();
  select monthly_price_toman into v_monthly from public.membership_plan_pricing
    where plan_id=p_plan_id and enabled=true;
  select discount_percent into v_discount from public.membership_discount_rules where months=p_months;
  if v_monthly is null or v_discount is null or p_months not in (1,3,6,9,12)
     or p_discount_percent<>v_discount then
    raise exception 'pricing_not_configured_or_invalid' using errcode='22023';
  end if;
  v_expected:=round((v_monthly*p_months)::numeric*(100-v_discount)/100)::bigint;
  if p_amount_toman<>v_expected or p_amount_rial<>v_expected*10 then
    raise exception 'amount_mismatch' using errcode='22023';
  end if;
  if p_idempotency_key !~ '^[A-Za-z0-9_-]{16,100}
alter table public.membership_plan_pricing enable row level security;
alter table public.membership_discount_rules enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_ledger_entries enable row level security;
alter table public.manual_payment_requests enable row level security;
alter table public.wallet_subscription_orders enable row level security;
alter table public.billing_admin_events enable row level security;

revoke all on public.membership_plan_pricing,public.membership_discount_rules,
  public.wallet_accounts,public.wallet_ledger_entries,public.manual_payment_requests,
  public.wallet_subscription_orders,public.billing_admin_events from public,anon,authenticated,service_role;
revoke all on public.user_subscriptions from anon,authenticated,service_role;
revoke all on public.membership_payment_orders,public.membership_payment_events from anon,authenticated,service_role;
grant usage on schema public to service_role;
-- Direct REST reads only where the server needs them. Mutations go through audited RPCs.
grant select,insert,update on public.membership_plan_pricing,
  public.membership_discount_rules,public.wallet_accounts,public.manual_payment_requests,
  public.wallet_subscription_orders to service_role;
grant select,insert on public.billing_admin_events,public.wallet_ledger_entries to service_role;
grant select,insert on public.user_subscriptions to service_role;
grant select,insert,update on public.membership_payment_orders to service_role;
grant select,insert on public.membership_payment_events to service_role;

revoke all on function public.create_membership_payment_order(uuid,text,integer,integer,bigint,bigint,text) from public,anon,authenticated;
revoke all on function public.prevent_wallet_ledger_mutation() from public,anon,authenticated;
revoke all on function public.billing_require_service_role() from public,anon,authenticated;
revoke all on function public.billing_set_pricing(uuid,text,bigint,jsonb) from public,anon,authenticated;
revoke all on function public.billing_wallet_summary(uuid) from public,anon,authenticated;
revoke all on function public.billing_create_manual_transfer_request(uuid,text,bigint,text,integer,text,text,text,timestamptz,text) from public,anon,authenticated;
revoke all on function public.billing_create_wallet_subscription_order(uuid,text,integer,text) from public,anon,authenticated;
revoke all on function public.billing_pay_wallet_subscription_order(uuid,uuid) from public,anon,authenticated;
revoke all on function public.billing_review_manual_transfer(uuid,uuid,boolean,text) from public,anon,authenticated;

grant execute on function public.billing_require_service_role() to service_role;
grant execute on function public.prevent_wallet_ledger_mutation() to service_role;
grant execute on function public.create_membership_payment_order(uuid,text,integer,integer,bigint,bigint,text) to service_role;
grant execute on function public.billing_set_pricing(uuid,text,bigint,jsonb) to service_role;
grant execute on function public.billing_wallet_summary(uuid) to service_role;
grant execute on function public.billing_create_manual_transfer_request(uuid,text,bigint,text,integer,text,text,text,timestamptz,text) to service_role;
grant execute on function public.billing_create_wallet_subscription_order(uuid,text,integer,text) to service_role;
grant execute on function public.billing_pay_wallet_subscription_order(uuid,uuid) to service_role;
grant execute on function public.billing_review_manual_transfer(uuid,uuid,boolean,text) to service_role;

-- No seed prices are inserted: pricing must be explicitly configured by an authorized admin.
 then
    raise exception 'invalid_idempotency_key' using errcode='22023';
  end if;
  insert into public.membership_payment_orders(
    user_id,plan_id,months,discount_percent,amount_toman,amount_rial,idempotency_key
  ) values(p_user_id,p_plan_id,p_months,v_discount,v_expected,v_expected*10,p_idempotency_key)
  on conflict(user_id,idempotency_key) do nothing;
  select * into v_order from public.membership_payment_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if v_order.plan_id<>p_plan_id or v_order.months<>p_months or v_order.amount_toman<>v_expected then
    raise exception 'idempotency_key_reused_with_different_order' using errcode='22023';
  end if;
  return to_jsonb(v_order);
end;
$;

-- Private server-only surface: Data API grants are explicit and RLS is enabled.
alter table public.membership_plan_pricing enable row level security;
alter table public.membership_discount_rules enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_ledger_entries enable row level security;
alter table public.manual_payment_requests enable row level security;
alter table public.wallet_subscription_orders enable row level security;
alter table public.billing_admin_events enable row level security;

revoke all on public.membership_plan_pricing,public.membership_discount_rules,
  public.wallet_accounts,public.wallet_ledger_entries,public.manual_payment_requests,
  public.wallet_subscription_orders,public.billing_admin_events
  from public,anon,authenticated,service_role;
revoke all on public.user_subscriptions,public.membership_payment_orders,public.membership_payment_events
  from public,anon,authenticated,service_role;
grant usage on schema public to service_role;

-- Server-only REST access is explicit and least-privilege. Wallet mutations use RPCs.
grant select,insert,update on public.membership_plan_pricing,public.membership_discount_rules,
  public.wallet_accounts,public.manual_payment_requests,public.wallet_subscription_orders to service_role;
grant select,insert on public.billing_admin_events,public.wallet_ledger_entries to service_role;
grant select,insert on public.user_subscriptions to service_role;
grant select,insert,update on public.membership_payment_orders to service_role;
grant select,insert on public.membership_payment_events to service_role;

revoke all on function public.prevent_wallet_ledger_mutation() from public,anon,authenticated;
revoke all on function public.billing_require_service_role() from public,anon,authenticated;
revoke all on function public.billing_set_pricing(uuid,text,bigint,jsonb) from public,anon,authenticated;
revoke all on function public.billing_wallet_summary(uuid) from public,anon,authenticated;
revoke all on function public.billing_create_manual_transfer_request(uuid,text,bigint,text,integer,text,text,text,timestamptz,text) from public,anon,authenticated;
revoke all on function public.billing_create_wallet_subscription_order(uuid,text,integer,text) from public,anon,authenticated;
revoke all on function public.billing_pay_wallet_subscription_order(uuid,uuid) from public,anon,authenticated;
revoke all on function public.billing_review_manual_transfer(uuid,uuid,boolean,text) from public,anon,authenticated;

grant execute on function public.billing_set_pricing(uuid,text,bigint,jsonb) to service_role;
grant execute on function public.billing_wallet_summary(uuid) to service_role;
grant execute on function public.billing_create_manual_transfer_request(uuid,text,bigint,text,integer,text,text,text,timestamptz,text) to service_role;
grant execute on function public.billing_create_wallet_subscription_order(uuid,text,integer,text) to service_role;
grant execute on function public.billing_pay_wallet_subscription_order(uuid,uuid) to service_role;
grant execute on function public.billing_review_manual_transfer(uuid,uuid,boolean,text) to service_role;

-- No seed prices are inserted: pricing must be explicitly configured by an authorized admin.
