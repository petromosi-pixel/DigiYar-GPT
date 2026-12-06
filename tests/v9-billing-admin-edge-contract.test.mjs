import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../supabase/functions/digiyar-billing-admin/index.ts', import.meta.url), 'utf8');

test('billing admin Edge Function authenticates the user and enforces a server-side allowlist', () => {
  assert.match(source, /req\.headers\.get\("authorization"\)/);
  assert.match(source, /Bearer\\s\+/);
  assert.match(source, /\/auth\/v1\/user/);
  assert.match(source, /DIGIYAR_BILLING_ADMIN_EMAILS/);
  assert.match(source, /allowed\.includes\(email\)/);
  assert.match(source, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(source, /billing_review_manual_transfer/);
  assert.match(source, /billing_set_pricing/);
});

test('billing admin Edge Function exposes only the intended admin routes', () => {
  assert.match(source, /route === "pricing"/);
  assert.match(source, /route === "review"/);
  assert.match(source, /billing_route_not_found/);
  assert.match(source, /rejection_reason_required/);
});
