# V9 Cookie Session API — Phase 3

Status: the browser authentication client and membership/billing browser calls have been migrated on the review branch `v9-cookie-auth-phase3`. This remains Preview-only pending CI and controlled acceptance tests.

## Endpoint

`/api/auth/session`

The endpoint is same-origin only. It accepts the Vercel Production origin and the project's Vercel Preview hostname pattern. GitHub Pages is intentionally excluded because a host-only HttpOnly cookie issued by the Vercel app is not a first-party cookie for GitHub Pages.

All responses are `private, no-store`. State-changing requests require an allowed `Origin` header and are rejected when `Sec-Fetch-Site: cross-site`.

## Supported actions

- `GET ?action=status`: validates the access cookie and returns only a sanitized user summary. It is read-only; it does not rotate refresh tokens.
- `POST ?action=login`: validates email/password through Supabase Auth and establishes cookies after validating the returned access token.
- `POST ?action=signup`: creates an account. If Supabase requires email confirmation and returns no session, the response indicates `confirmationRequired` and does not set cookies.
- `POST ?action=refresh`: reads the refresh token from the HttpOnly cookie, rotates it with Supabase, validates the new access token, and writes the new cookie pair.
- `POST ?action=establish`: transitional bridge for Supabase email-confirmation and recovery callbacks. It validates the supplied access token, exchanges the supplied refresh token, and verifies both resolve to the same Supabase user before setting cookies. The browser sends the fragment tokens only in memory; they are not persisted.
- `POST ?action=recover`: requests a password-recovery email with a Vercel-origin redirect.
- `POST ?action=update-password`: validates the access cookie, updates the password through Supabase, then clears the session so the user must log in again.
- `POST ?action=logout`: revokes the session through Supabase before clearing cookies. If the upstream service fails temporarily, cookies are retained and the endpoint reports failure.

## Cookie contract

- `__Host-dy_access`: Secure, HttpOnly, SameSite=Lax, Path=/, host-only, Max-Age bounded to 60–86400 seconds.
- `__Host-dy_refresh`: Secure, HttpOnly, SameSite=Lax, Path=/, host-only, Max-Age 400 days.
- No `Domain` attribute is set. The `__Host-` prefix requires Secure, Path=/, and no Domain attribute.
- Tokens are never returned in JSON or placed in JavaScript-readable storage by this endpoint.

## Browser integration

- `js/v9-auth.js` uses same-origin `/api/auth/session` requests with `credentials: 'same-origin'`.
- No access or refresh token is stored in `localStorage`, `sessionStorage`, IndexedDB, or JavaScript-readable cookies.
- The browser exposes only sanitized session state (signed-in flag, user ID, email, phone).
- Refresh coordination uses the Web Locks API. When it is unavailable, the client does not start competing refresh requests; it preserves recoverable in-memory state rather than treating a temporary failure as logout.
- Membership access, wallet, payment-instructions, card-transfer, wallet checkout, and membership checkout requests now rely on same-origin cookies and do not send browser bearer tokens.
- Server membership authentication retains temporary Bearer compatibility for older clients, while cookie requests are validated against the same Supabase Auth user endpoint.

## Origin limitation

Authenticated UI must run on the Vercel app origin (or a future same-site custom domain with the API). GitHub Pages remains a static mirror and cannot use the Vercel host-only cookies as a first-party session.

## Verification and release gates

The relevant suites are:

- `npm run test:v9:auth`
- `npm run test:v8:membership`

The standalone tests cover same-origin/CSRF rejection, cookie flags, token redaction, email-confirmation signup, refresh rotation, invalid versus transient refresh failures, logout behavior, sanitized status, recovery, password update, membership cookie auth, and no Bearer header in the browser integration.

Before merge or Production activation, verify on Preview:
1. Signup and email confirmation on the Vercel origin.
2. Login, reload, status, refresh, multi-tab refresh, and logout.
3. Password recovery callback and password update, after confirming the Supabase redirect URL is allowlisted.
4. Membership access, wallet balance, payment instructions, and checkout authentication through cookies.
5. Existing users are informed that the next login may be required; no existing localStorage token is migrated into a cookie automatically.

No database migration, paid service, service-role key, Production environment, or Production deployment is changed by this phase.
