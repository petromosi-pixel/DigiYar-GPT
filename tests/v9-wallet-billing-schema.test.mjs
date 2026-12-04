import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../supabase/sql/membership-wallet-card-transfer.sql', import.meta.url), 'utf8');

test('billing schema creates isolated wallet, immutable ledger and manual transfer requests', () => {
  for (const table of [
    'membership_plan_pricing','membership_discount_rules','wallet_accounts',
    'wallet_ledger_entries','manual_payment_requests','wallet_subscription_orders',
    'billing_admin_events'
  ]) assert.match(sql, new RegExp('create table if not exists public\\.' + table));
  assert.match(sql, /unique\(source_type,source_id\)/);
  assert.match(sql, /unique\(user_id,idempotency_key\)/);
  assert.match(sql, /wallet_ledger_is_append_only/);
  assert.doesNotMatch(sql, /balance_toman bigint not null default 0/);
  assert.match(sql, /before update or delete on public\.wallet_ledger_entries/i);
  assert.match(sql, /manual_payment_requests_tracking_code_active_uidx/);
});

test('manual transfer submission snapshots server pricing and never auto-approves', () => {
  assert.match(sql, /billing_create_manual_transfer_request/);
  assert.match(sql, /pricing_not_configured/);
  assert.match(sql, /v_expected:=round/);
  assert.match(sql, /status text not null default 'pending_review'/);
  assert.match(sql, /p_transferred_at < now\(\)-interval '90 days'/);
  const fn = sql.slice(sql.indexOf('create or replace function public.billing_create_manual_transfer_request'), sql.indexOf('create or replace function public.billing_create_wallet_subscription_order'));
  assert.doesNotMatch(fn, /insert into public\.user_subscriptions/i);
  assert.doesNotMatch(fn, /wallet_accounts set balance_toman/i);
});

test('wallet subscription payment locks the order and wallet and debits atomically', () => {
  const fn = sql.slice(sql.indexOf('create or replace function public.billing_pay_wallet_subscription_order'), sql.indexOf('create or replace function public.billing_review_manual_transfer'));
  assert.match(fn, /for update/i);
  assert.match(fn, /v_balance:=v_balance-v_order.amount_toman/);
  assert.doesNotMatch(fn, /update public\.wallet_accounts/i);
  assert.match(fn, /insert into public.wallet_ledger_entries/i);
  assert.match(fn, /insert into public.user_subscriptions/i);
  assert.match(fn, /status='paid'/);
  assert.match(fn, /insufficient_funds/);
});

test('manual review is server-only, idempotent and credits or activates only after approval', () => {
  const fn = sql.slice(sql.indexOf('create or replace function public.billing_review_manual_transfer'), sql.indexOf('-- Replace the legacy hard-coded'));
  assert.match(fn, /perform public\.billing_require_service_role\(\)/);
  assert.match(fn, /for update/i);
  assert.match(fn, /status<>'pending_review'/);
  assert.match(fn, /case when p_approve then 'approved' else 'rejected' end/);
  assert.match(fn, /'manual_transfer_request'/);
  assert.match(fn, /'card_transfer'/);
});

test('pricing is dynamic and Zarinpal RPC now validates the database snapshot', () => {
  assert.match(sql, /membership_plan_pricing/);
  assert.match(sql, /membership_discount_rules/);
  assert.match(sql, /billing_set_pricing/);
  assert.match(sql, /create or replace function public\.create_membership_payment_order/);
  assert.doesNotMatch(sql, /199000|499000/);
  assert.match(sql, /p_amount_rial<>v_expected\*10/);
});

test('all financial tables use RLS and explicit service-only grants; no seed prices are inserted', () => {
  for (const table of [
    'membership_plan_pricing','membership_discount_rules','wallet_accounts',
    'wallet_ledger_entries','manual_payment_requests','wallet_subscription_orders',
    'billing_admin_events'
  ]) assert.match(sql, new RegExp('alter table public\\.' + table + ' enable row level security'));
  assert.match(sql, /revoke all on public\.membership_plan_pricing,[\s\S]*from public,anon,authenticated/);
  assert.match(sql, /grant select,insert on public\.billing_admin_events,public\.wallet_ledger_entries to service_role/);
  assert.match(sql, /grant select,insert,update on public\.wallet_accounts to service_role/);
  assert.match(sql, /security invoker/);
  assert.doesNotMatch(sql, /security definer/i);
  assert.match(sql, /grant execute on function public\.billing_require_service_role\(\) to service_role/);
  assert.match(sql, /revoke all on function public\.billing_review_manual_transfer[\s\S]*from public,anon,authenticated/);
  assert.match(sql, /grant execute on function public\.billing_review_manual_transfer[\s\S]*to service_role/);
  assert.match(sql, /No seed prices are inserted/);
});
