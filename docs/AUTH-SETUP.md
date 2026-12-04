# DigiYar email/password authentication setup

## Runtime requirements

Set these Vercel project environment variables for Preview and Production:

- \`SUPABASE_URL\`: the Supabase project API URL.
- \`SUPABASE_ANON_KEY\`: the project's legacy anon key, or use \`SUPABASE_PUBLISHABLE_KEY\` instead.

The service-role key is not used by the authentication endpoints. Existing membership and payment endpoints still require their separately documented service-role configuration.

## Supabase Auth dashboard

In Authentication settings:

1. Enable the Email provider.
2. Keep email confirmation enabled for public registration.
3. Set the Site URL to \`https://digi-yar-core.vercel.app\`.
4. Add redirect URLs:
   - \`https://digi-yar-core.vercel.app/**\`
   - \`https://digi-yar-core-*-digi-yar.vercel.app/**\`
   - \`https://petromosi-pixel.github.io/**\` only if that origin remains in use.
5. Review the confirmation and password-recovery email templates. Their links must preserve Supabase's \`{{ .ConfirmationURL }}\` flow.

Supabase's built-in email sender is suitable only for limited development/testing and has sending limits. Configure a trusted SMTP provider before public launch; do not purchase one solely for local development.

## User flow

- Sign up with email and a password of at least 8 characters.
- If email confirmation is enabled, the user must confirm the email before signing in.
- Sign in returns a session; refresh tokens are rotated and persisted in browser local storage.
- Password recovery sends a link back to the app. The recovery session is used to set a new password.
- Sign-out revokes the active session through Supabase Auth.

## Security notes

- The browser never receives the Supabase service-role key.
- Auth requests are proxied through \`/api/auth/[action]\` and use the public anon/publishable key server-side.
- API responses are non-cacheable. Passwords are never stored by DigiYar.
- Use only HTTPS origins. The API allowlist currently covers the production domain, the GitHub Pages origin, and project Preview domains matching \`digi-yar-core-*-digi-yar.vercel.app\`.
