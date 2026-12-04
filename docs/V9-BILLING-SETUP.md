# V9 Wallet and Card-Transfer Billing Setup

Status: schema and API design draft; **not applied to Supabase**.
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

The project currently has no membership, payment, or wallet tables. The proposed order is:

1. `supabase/sql/membership-subscriptions.sql`
2. `supabase/sql/membership-payments-zarinpal.sql`
3. `supabase/sql/membership-wallet-card-transfer.sql`

The third script:
- Creates dynamic plan-price and duration-discount tables, without seeding unapproved prices.
- Creates wallet accounts, immutable ledger, transfer requests, wallet subscription orders, and admin audit events.
- Adds service-role-only RPCs for pricing changes, wallet summaries, manual transfer submission/review, wallet purchase, and atomic subscription activation.
- Expands subscription source values to include card transfer and wallet.
- Replaces the old hard-coded Zarinpal order-price validator with database-backed pricing.
- Enables RLS and explicitly grants Data API access only to `service_role`.

**Do not run the scripts until the complete SQL has been reviewed and the user explicitly approves applying it.** Supabase's 2026 Data API defaults make explicit grants important; RLS and grants are separate controls.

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

- Review and approve the SQL before applying it to the live Supabase project.
- Set `SUPABASE_SERVICE_ROLE_KEY` in Vercel Preview only; it is currently absent and must never be exposed to browser code.
- Set `DIGIYAR_BILLING_ADMIN_EMAILS` to the verified administrator email.
- Configure the receiving card holder, bank name, and 16-digit card number in Preview environment variables.
- Configure initial prices for both paid plans and all five duration discounts through the admin-only pricing API.
- Run Preview smoke tests for wallet creation, top-up request, admin approval, wallet debit, and subscription activation.
- Do not enable the user-facing payment UI or change Production until those tests pass.
