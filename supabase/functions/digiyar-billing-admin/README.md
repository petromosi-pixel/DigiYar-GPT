# DigiYar billing admin Edge Function

This function is the privileged server-side boundary for the V9 billing admin endpoints. Vercel forwards the signed-in user's access token; the Edge Function validates the user identity and independently checks the admin email allowlist before using the Supabase service-role key.

## Required configuration before deployment

In Supabase Edge Function Secrets, configure:

- `DIGIYAR_BILLING_ADMIN_EMAILS`: comma-separated admin email allowlist. Use the same value as the Vercel Preview environment. Do not put this value in client-side code.
- Confirm the existing project-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are available to Edge Functions. The service-role key must remain inside the Supabase function runtime.

Keep `verify_jwt=true`. The Supabase gateway must reject missing or invalid user JWTs before the handler runs. The handler then calls Auth's `/user` endpoint and independently checks the allowlist.

## Routes

- `GET /functions/v1/digiyar-billing-admin/pricing`
- `POST /functions/v1/digiyar-billing-admin/pricing`
- `GET /functions/v1/digiyar-billing-admin/review`
- `POST /functions/v1/digiyar-billing-admin/review`

The function only exposes the two admin operations. Wallet, public pricing, card transfer, and checkout routes remain on their existing Vercel handlers.

## Deployment gate

Do not deploy this function until the required allowlist secret is configured and reviewed. Deployment immediately replaces/creates a live Edge Function. Test the Vercel Preview branch first; do not merge PR #23 or change Production as part of this setup.
