# V9 Session Security Architecture Review

Date: 2026-12-04
Scope: design and audit only. No runtime authentication, membership, payment, database, or Vercel environment changes are included in this commit.

## Executive decision

Move browser authentication from JavaScript-readable Supabase tokens in `localStorage` to server-managed `Secure; HttpOnly` cookies, with all authenticated API calls made same-origin through the DigiYar Vercel application. Keep Supabase Auth as the identity provider. Do not introduce a second identity provider, a new session database, Redis, or a paid service for this migration.

This is a staged migration, not a one-commit replacement. The current bearer-token contract must remain operational until the cookie contract is implemented and verified end-to-end.

## Current-state findings

Reviewed on `main`:

- `js/v9-auth.js`
- `api/auth/[action].js`
- `api/_lib/membership-http.js`
- `api/membership/access.js`
- `api/membership/checkout.js`
- `api/membership/zarinpal/verify.js`
- `tests/v9-auth.test.mjs`
- `docs/AUTH-SETUP.md`

### Confirmed risks and constraints

1. **Bearer tokens are readable by page JavaScript.** The access and refresh tokens are stored together under `digiyar-auth-session-v1` in `localStorage`. Any successful same-origin script injection can read and exfiltrate them. Hiding them from `getState()` does not protect the storage.
2. **The cross-tab refresh lease is not an atomic lock.** It uses localStorage read-then-write-then-read. Two tabs can both believe they acquired the lease in a tight race. The current test proves one observed scenario, not correctness under all scheduling interleavings.
3. **Membership endpoints require an Authorization bearer header.** `api/_lib/membership-http.js` and `api/membership/access.js` do not read cookies. Checkout and access therefore need a coordinated server-side authentication contract before browser tokens can be removed.
4. **Auth endpoints return Supabase session JSON to the browser.** Login, signup-with-session, and refresh currently expose access and refresh tokens to client code.
5. **Recovery uses URL-fragment tokens.** `consumeAuthHash()` reads access/refresh tokens from the browser fragment. URL fragments are not sent to the server, so a cookie migration must explicitly handle this callback rather than assuming the server can read the fragment.
6. **There are two frontend origins in the current allowlists.** The Vercel app and GitHub Pages origin are both allowed. An HttpOnly cookie issued by `digi-yar-core.vercel.app` cannot be read or sent as a first-party cookie by a page hosted on `petromosi-pixel.github.io`. Cross-site cookies are also subject to browser privacy restrictions. Cookie-based auth therefore requires the authenticated UI to run on the Vercel origin (or a future same-site custom domain with the API).
7. **Payment verification is a provider callback, not a browser session endpoint.** The Zarinpal verify handler looks up the payment order by authority and finalizes it server-side. It should not be made dependent on a browser auth cookie.

## Target architecture

### Browser

- No persistent Supabase access token or refresh token in localStorage, sessionStorage, IndexedDB, or JavaScript-readable cookies.
- The browser calls same-origin `/api/auth/*` and `/api/membership/*` endpoints with `credentials: 'same-origin'`.
- Session status endpoint returns only a sanitized user/session summary (for example: signed-in state, user ID, email, expiry metadata if needed), never raw Supabase tokens.
- Use Web Locks API to coordinate refresh across tabs where supported, plus BroadcastChannel/storage events for state-change notification. Do not treat a localStorage read/write lease as a correctness-grade lock.
- If Web Locks is unavailable, use a conservative fallback that does not start concurrent refreshes; a timeout should surface a recoverable error rather than clear the session.

### Vercel server/API

- Auth login/signup/refresh/recovery completion/logout routes communicate with Supabase using server-side requests.
- On successful login/signup, the server validates the upstream response and writes cookies. The response body contains sanitized user information only.
- Store the short-lived access token and rotating refresh token in separate cookies, both `Secure`, `HttpOnly`, `SameSite=Lax`, and scoped to the minimum API path required. Use host-only cookies (no Domain attribute). Cookie names should use the `__Host-` prefix only if Path=/ and all prefix requirements are met; otherwise use an appropriately named host-only cookie without that prefix.
- The refresh cookie should be rotated on every successful refresh. The server must clear cookies on confirmed invalid/revoked refresh token and successful logout, but retain them on network errors, timeouts, 5xx, and other transient upstream failures.
- Authenticated membership endpoints read the access cookie server-side and validate it with Supabase Auth `/auth/v1/user`. The service-role key remains server-only and continues to be used only for the existing database operations.
- Add strict origin validation for state-changing requests and reject unexpected cross-site requests using `Origin` and, where available, `Sec-Fetch-Site`. Keep `SameSite=Lax`; do not enable credentialed wildcard CORS. A synchronizer/double-submit CSRF token may be added if the app later needs cross-site form/API use.
- All session-bearing responses use `Cache-Control: no-store`. Never log cookie values, authorization headers, passwords, or raw Supabase session payloads.

### Recovery callback

The current Supabase implicit-style fragment callback needs a dedicated bridge:

1. The recovery page reads the fragment only in memory.
2. It immediately POSTs the received recovery credentials to a same-origin session-establishment endpoint over HTTPS.
3. The server validates the access token with Supabase Auth, then sets HttpOnly cookies and returns only sanitized user data.
4. The page removes the fragment from browser history immediately and does not persist the raw tokens.
5. The user submits the new password through a same-origin endpoint; the server reads the access cookie and calls Supabase.
6. On success, the server revokes/clears the session as appropriate and the UI requests a fresh login.

This bridge reduces token exposure duration but cannot make the initial fragment invisible to JavaScript. A later PKCE-based recovery flow may improve this further, but must be designed against the project's actual Supabase Auth settings and email templates before adoption.

## Migration plan and gates

### Phase 0 — design and contract inventory (this document)
- Record current token flows, membership bearer dependencies, callback behavior, and origin constraints.
- No runtime changes.

### Phase 1 — add cookie session endpoints alongside existing endpoints
- Add new session establish/status/refresh/logout behavior without changing the existing bearer contract.
- Add cookie parsing/serialization helpers with strict validation and bounded max-age.
- Add tests for cookie flags, token redaction, invalid refresh, transient upstream failure, logout, CSRF/origin rejection, and no-store headers.
- Do not switch the UI yet.

### Phase 2 — adapt authenticated APIs to accept server cookies
- Update the shared membership authentication helper and membership access endpoint to accept the server-side cookie session.
- Keep bearer support temporarily behind a documented compatibility switch, so the existing UI remains functional during rollout.
- Do not change subscription schema, SQL, RPCs, payment order handling, or Zarinpal verification.
- Verify that checkout and access resolve the same authenticated Supabase user as before.

### Phase 3 — switch the browser client
- Remove localStorage token persistence and all client-side bearer-header construction.
- Replace with sanitized session status and same-origin requests.
- Implement cross-tab refresh coordination using Web Locks/BroadcastChannel.
- Complete and test signup, email confirmation, login, refresh, recovery, password update, logout, reload, multiple tabs, and membership access.
- Confirm GitHub Pages is no longer an authenticated frontend, or first provide a same-site domain/API arrangement.

### Phase 4 — remove compatibility path
- Only after successful Preview and production-like acceptance tests, remove bearer-token support and obsolete localStorage migration code.
- Existing sessions may need a one-time re-login; communicate this before rollout.
- Keep a rollback commit and do not alter `V8-Final`.

## Required acceptance tests

- Cookie flags are exactly Secure, HttpOnly, SameSite=Lax, host-only, and correct Path; no token appears in response JSON.
- Login/signup/refresh never return raw access or refresh tokens to JavaScript.
- Refresh rotates the refresh cookie; confirmed invalid refresh clears cookies; transient 5xx/network errors preserve cookies.
- Concurrent refresh attempts from multiple tabs do not submit the same refresh token more than once.
- Logout reports failure accurately and only clears server cookies when revocation succeeds or the session is confirmed invalid.
- Missing/foreign Origin and cross-site state-changing requests are rejected; credentialed wildcard CORS is never enabled.
- Membership access and checkout authenticate the same user through cookies; unauthenticated requests fail closed.
- Recovery callback, email confirmation, password update, and post-recovery login work on the Vercel Preview origin.
- Payment provider verification continues to work independently of browser cookies.
- No service-role key or raw session token appears in browser assets, logs, test snapshots, or API response bodies.

## Rollout constraints

- Preview first; Production remains untouched until all gates pass.
- No Supabase schema migration is expected for this design.
- No new paid service is required by the proposed baseline.
- Do not enable credentialed cross-origin cookies for GitHub Pages. Keep the authenticated experience on the Vercel app origin.
- Do not migrate until Supabase dashboard/email callback access is available and the actual Auth redirect configuration can be tested.

## Decision

**Recommended:** staged HttpOnly-cookie BFF using the existing Supabase Auth project and existing Vercel API routes.

**Not recommended now:** switching to Better Auth/Clerk/Auth0, introducing a new session database, adding Redis solely for refresh locking, or changing payment/subscription schema. These increase migration surface and cost without solving a demonstrated requirement better than the staged BFF approach.


## Implementation update — 2026-12-04

The review branch `v9-cookie-auth-phase3` implements the browser-side HttpOnly cookie migration described above:

- `js/v9-auth.js` no longer persists Supabase access or refresh tokens in browser storage and calls the same-origin cookie-session endpoint.
- Recovery credentials from the Supabase URL fragment are posted to the same-origin establish endpoint in memory, then the fragment is removed from browser history.
- Password recovery and password update are handled server-side by `api/auth/session.js`.
- Membership access, wallet, payment instructions, card-transfer, wallet checkout, and membership checkout browser calls use same-origin cookies.
- The shared membership authentication helper already validates cookie sessions server-side and retains Bearer compatibility temporarily.
- Refresh requests are serialized across tabs with Web Locks. If safe coordination is unavailable, the client does not initiate a competing refresh and preserves a recoverable in-memory state.

This is a Preview review branch only. CI suites and real Supabase Preview acceptance remain release gates. The legacy bearer endpoint is intentionally retained until rollout acceptance; Production, Supabase schema, paid services, and service-role credentials are unchanged.
