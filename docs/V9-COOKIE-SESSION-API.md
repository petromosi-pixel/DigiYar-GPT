# V9 Cookie Session API — Phase 1

Status: implemented on `main` as a parallel API. The existing browser authentication flow and bearer-token membership contract remain unchanged.

## Endpoint

`/api/auth/session`

This endpoint is same-origin only. It accepts the Vercel Production origin and the project's Vercel Preview hostname pattern. GitHub Pages is intentionally excluded because a host-only HttpOnly cookie issued by the Vercel app is not a first-party cookie for GitHub Pages.

All responses are `private, no-store`. State-changing requests require an allowed `Origin` header and are rejected when `Sec-Fetch-Site: cross-site`.

## Supported actions

- `GET /api/auth/session?action=status`: validates the access cookie against Supabase Auth and returns only a sanitized user summary.
- `POST /api/auth/session?action=login`: validates email/password through Supabase Auth and establishes cookies after validating the returned access token.
- `POST /api/auth/session?action=signup`: creates an account. If Supabase requires email confirmation and returns no session, the response indicates `confirmationRequired` and does not set cookies.
- `POST /api/auth/session?action=refresh`: reads the refresh token from the HttpOnly cookie, rotates it with Supabase, validates the new access token, and writes the new cookie pair.
- `POST /api/auth/session?action=establish`: transitional bridge for a future PKCE/recovery callback. It validates the supplied access token, exchanges the supplied refresh token, and verifies both resolve to the same Supabase user before setting cookies. The supplied token pair is never returned.
- `POST /api/auth/session?action=logout`: revokes the session through Supabase before clearing cookies. If the upstream service fails temporarily, cookies are retained and the endpoint reports failure.

## Cookie contract

- `__Host-dy_access`: Secure, HttpOnly, SameSite=Lax, Path=/, host-only, Max-Age bounded to 60–86400 seconds.
- `__Host-dy_refresh`: Secure, HttpOnly, SameSite=Lax, Path=/, host-only, Max-Age 400 days.
- No `Domain` attribute is set. The `__Host-` prefix requires Secure, Path=/, and no Domain attribute.
- Tokens are never returned in JSON or placed in JavaScript-readable storage by this endpoint.

## Deliberate non-changes

- `js/v9-auth.js` still uses the existing localStorage/bearer flow. No frontend switch has happened.
- `api/auth/[action].js` remains unchanged and continues to support the current flow.
- Membership access/checkout still accept the current bearer contract; cookie authentication is not yet wired into those routes.
- No Supabase schema, Auth dashboard setting, environment variable, Production deployment, or paid service was changed.
- Zarinpal verification remains independent of browser session cookies.

## Verification

The standalone contract test is `tests/v9-auth-cookie.test.mjs`, included in `npm run test:v9:auth` and the existing V9 GitHub Actions workflow.

Coverage includes same-origin/CSRF rejection, cookie flags and host-only scope, token redaction, email-confirmation signup, refresh rotation, invalid versus transient refresh failures, logout behavior, sanitized status, bounded cookie lifetime, and rejection of mismatched access/refresh token pairs.

## Next gate

Do not switch the frontend yet. First require a green CI run, review the Vercel Preview deployment, and perform controlled Preview-only endpoint smoke tests. The following phase must adapt membership access and checkout to validate the access cookie server-side while preserving bearer compatibility. Production remains unchanged until end-to-end acceptance tests pass.
