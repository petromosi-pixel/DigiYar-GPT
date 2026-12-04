# V9 Wallet and Card-Transfer Billing Setup

Status: **database schema applied successfully to Supabase on 2026-12-04**; API and UI code are in Vercel Preview. Real payment acceptance remains gated on server credentials, administrator identity, receiving-account details, and smoke tests.
Target environment: Vercel Preview only. Production is out of scope until acceptance.

## Intended payment flows

### Card-to-card transfer
1. The signed-in user submits a transfer reference, payer name, transfer timestamp, and either a wallet top-up amount or a selected subscription.
2. The server verifies the HttpOnly session and creates a `pending_review` request.
3. Subscription amounts are calculated from the current database pricing. The client cannot choose the subscription amount.
4. An authorized administrator checks the bank statement and approves or rejects the request.
5. Approval credits the wallet or activates the requested subscription in one database transaction. Submission alone never changes a balance or entitlement.

Receipt-image upload is intentionally not part of this first pass. It requires a private Storage bucket and retention policy. The transfer reference and bank statement remain the initial evidence.

### Per-user wallet
- Each Auth user has one wallet account, with an integer Toman balance.
- `wallet_ledger_entries` is append-only. Every credit/debit has a unique source reference.
- Wallet subscription checkout locks both the order and wallet row, checks funds, debits the wallet, appends the ledger entry, and activates the subscription atomically.
- Repeated requests use idempotency keys; repeated approvals cannot credit twice.
- A failed or insufficient-funds attempt does not create a negative balance.

## Database apply order

The project currently has no membership, payment, or wallet tables. The applied migration order is:

1. `v9_membership_subscriptions`
2. `v9_membership_zarinpal_payments`
3. `v9_wallet_card_transfer_billing_core`
4. `v9_billing_foreign_key_indexes`

The third script:
- Creates dynamic plan-price and duration-discount tables, without seeding unapproved prices.
- Creates wallet accounts, immutable ledger, transfer requests, wallet subscription orders, and admin audit events.
- Adds service-role-only RPCs for pricing changes, wallet summaries, manual transfer submission/review, wallet purchase, and atomic subscription activation.
- Expands subscription source values to include card transfer and wallet.
- Replaces the old hard-coded Zarinpal order-price validator with database-backed pricing.
- Enables RLS and explicitly grants Data API access only to `service_role`.

These migrations are already recorded in Supabase. Do not rerun the scripts manually. Post-migration checks confirmed all new tables have RLS enabled, no anon/authenticated table grants, billing RPCs are invoker-secured and executable only by `service_role`, and the wallet ledger has an UPDATE/DELETE-blocking trigger. The Supabase security advisor reports only informational `RLS enabled, no policy` findings for these server-only tables. RLS and grants are separate controls.

## Required server configuration

Preview-only variables required before runtime testing:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (or publishable key)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never expose to browser)
- `DIGIYAR_BILLING_ADMIN_EMAILS` (comma-separated verified admin emails)

Public transfer instructions are not configured yet. Once the receiving account details are supplied and confirmed, configure:
- `DIGIYAR_CARD_HOLDER`
- `DIGIYAR_BANK_NAME`
- `DIGIYAR_CARD_NUMBER`

Never store bank account credentials, PINs, CVV2, or card expiry details.

## Implemented in the repository

- Authenticated wallet summary API: `/api/billing/wallet`.
- Manual transfer submission API: `/api/billing/card-transfer`.
- Wallet subscription checkout API: `/api/billing/wallet/checkout`.
- Read-only public pricing API: `/api/billing/pricing`.
- Admin pricing and transfer review APIs: `/api/billing/admin/pricing` and `/api/billing/admin/review`.
- Receiving-account instructions API: `/api/billing/payment-instructions`.
- Zarinpal checkout now reads the same database-backed price and discount settings.
- API routes are consolidated into one Vercel catch-all function under `api/billing/[...path].js` to stay within the Hobby plan's 12-function deployment limit.
- Contract tests cover authenticated user identity, admin allowlisting, manual-review gating, idempotency, dynamic prices, and insufficient wallet balance.

## Remaining activation gates

- The database schema is applied; do not apply duplicate DDL.
- Set `SUPABASE_SERVICE_ROLE_KEY` in Vercel Preview only; it is currently absent and must never be exposed to browser code.
- Set `DIGIYAR_BILLING_ADMIN_EMAILS` to the verified administrator email.
- Configure the receiving card holder, bank name, and 16-digit card number in Preview environment variables.
- Configure initial prices for both paid plans and all five duration discounts through the admin-only pricing API.
- Run Preview smoke tests for wallet creation, top-up request, admin approval, wallet debit, and subscription activation.
- The membership UI now reads live pricing and exposes wallet/card-transfer panels only when the server reports them configured. Production remains unchanged.
- Do not accept real transfers or change Production until those tests pass.
