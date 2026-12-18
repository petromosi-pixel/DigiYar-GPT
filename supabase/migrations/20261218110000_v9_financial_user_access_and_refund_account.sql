-- V9 financial user-scoped access and refund account
-- Applied to project qeuljjvjndqbwiqseqvl via Supabase migration.

begin;

create table if not exists public.refund_bank_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  account_holder_name text not null,
  bank_name text not null,
  card_number text not null,
  iban text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint refund_bank_accounts_holder_length check (char_length(btrim(account_holder_name)) between 2 and 120),
  constraint refund_bank_accounts_bank_length check (char_length(btrim(bank_name)) between 2 and 80),
  constraint refund_bank_accounts_card_format check (card_number ~ '^[0-9]{16}$'),
  constraint refund_bank_accounts_iban_format check (iban ~ '^IR[0-9]{24}$')
);

alter table public.refund_bank_accounts enable row level security;
drop policy if exists refund_bank_accounts_select_own on public.refund_bank_accounts;
create policy refund_bank_accounts_select_own on public.refund_bank_accounts for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists refund_bank_accounts_insert_own on public.refund_bank_accounts;
create policy refund_bank_accounts_insert_own on public.refund_bank_accounts for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists refund_bank_accounts_update_own on public.refund_bank_accounts;
create policy refund_bank_accounts_update_own on public.refund_bank_accounts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.refund_bank_accounts to authenticated;

drop policy if exists user_subscriptions_select_own on public.user_subscriptions;
create policy user_subscriptions_select_own on public.user_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.user_subscriptions to authenticated;

drop policy if exists wallet_accounts_select_own on public.wallet_accounts;
create policy wallet_accounts_select_own on public.wallet_accounts for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.wallet_accounts to authenticated;

drop policy if exists wallet_subscription_orders_select_own on public.wallet_subscription_orders;
create policy wallet_subscription_orders_select_own on public.wallet_subscription_orders for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.wallet_subscription_orders to authenticated;

drop policy if exists manual_payment_requests_select_own on public.manual_payment_requests;
create policy manual_payment_requests_select_own on public.manual_payment_requests for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.manual_payment_requests to authenticated;

drop policy if exists membership_payment_orders_select_own on public.membership_payment_orders;
create policy membership_payment_orders_select_own on public.membership_payment_orders for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.membership_payment_orders to authenticated;

drop policy if exists membership_plan_pricing_read_public on public.membership_plan_pricing;
create policy membership_plan_pricing_read_public on public.membership_plan_pricing for select to anon, authenticated using (enabled = true);
grant select on public.membership_plan_pricing to anon, authenticated;

drop policy if exists membership_discount_rules_read_public on public.membership_discount_rules;
create policy membership_discount_rules_read_public on public.membership_discount_rules for select to anon, authenticated using (true);
grant select on public.membership_discount_rules to anon, authenticated;

commit;
