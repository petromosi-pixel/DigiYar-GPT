'use strict';

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const membershipHttp = require('../api/_lib/membership-http.js');
const membershipAccess = require('../api/membership/access.js');

function responseRecorder() {
  return {
    statusCode: 200, headers: {}, body: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    end() { return this; }
  };
}

const env = {
  SUPABASE_URL: 'https://sample.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service'
};

test('shared membership auth accepts a valid same-origin HttpOnly access cookie on Vercel Preview', async () => {
  const previousFetch = global.fetch;
  try {
    let authorization = '';
    global.fetch = async (url, options) => {
      assert.equal(url, env.SUPABASE_URL + '/auth/v1/user');
      authorization = options.headers.Authorization;
      return { ok: true, status: 200, json: async () => ({ id: 'user-1', email: 'user@example.com' }) };
    };
    const context = await membershipHttp.getAuthenticatedUser({
      headers: {
        cookie: '__Host-dy_access=cookie-access',
        host: 'digi-yar-core-preview123-digi-yar.vercel.app',
        origin: 'https://digi-yar-core-preview123-digi-yar.vercel.app',
        'sec-fetch-site': 'same-origin'
      }
    }, env);
    assert.equal(context.user.id, 'user-1');
    assert.equal(context.authMethod, 'cookie');
    assert.equal(authorization, 'Bearer cookie-access');
  } finally { global.fetch = previousFetch; }
});

test('shared membership auth preserves the legacy Bearer-token path', async () => {
  const previousFetch = global.fetch;
  try {
    global.fetch = async (_url, options) => {
      assert.equal(options.headers.Authorization, 'Bearer legacy-access');
      return { ok: true, status: 200, json: async () => ({ id: 'user-2' }) };
    };
    const context = await membershipHttp.getAuthenticatedUser({
      headers: { authorization: 'Bearer legacy-access', origin: 'https://petromosi-pixel.github.io' }
    }, env);
    assert.equal(context.user.id, 'user-2');
    assert.equal(context.authMethod, 'bearer');
  } finally { global.fetch = previousFetch; }
});

test('cookie auth rejects cross-site requests and mismatched origins', async () => {
  const base = {
    cookie: '__Host-dy_access=cookie-access',
    host: 'digi-yar-core-preview123-digi-yar.vercel.app'
  };
  await assert.rejects(
    membershipHttp.getAuthenticatedUser({ headers: { ...base, origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' } }, env),
    error => error.status === 403 && error.message === 'same_origin_required'
  );
  await assert.rejects(
    membershipHttp.getAuthenticatedUser({ headers: { ...base, origin: 'https://digi-yar-core-other-digi-yar.vercel.app', 'sec-fetch-site': 'same-origin' } }, env),
    error => error.status === 403 && error.message === 'same_origin_required'
  );
});

test('cookie auth does not accept a host-only Vercel cookie from GitHub Pages', async () => {
  await assert.rejects(
    membershipHttp.getAuthenticatedUser({
      headers: {
        cookie: '__Host-dy_access=cookie-access',
        host: 'digi-yar-core.vercel.app',
        origin: 'https://petromosi-pixel.github.io',
        'sec-fetch-site': 'cross-site'
      }
    }, env),
    error => error.status === 403
  );
});

test('membership access endpoint exposes free early-access entitlements without requiring sign-in', async () => {
  const previousFetch = global.fetch;
  const previousEnv = {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY
  };
  try {
    Object.assign(process.env, env);
    let authSeen = false;
    global.fetch = async (url, options = {}) => {
      authSeen = true;
      throw new Error('early access must not call authenticated Supabase endpoints');
    };
    const req = {
      method: 'GET',
      headers: {
        cookie: '__Host-dy_access=preview-access',
        host: 'digi-yar-core-preview123-digi-yar.vercel.app',
        origin: 'https://digi-yar-core-preview123-digi-yar.vercel.app',
        'sec-fetch-site': 'same-origin'
      }
    };
    const res = responseRecorder();
    await membershipAccess(req, res);
    assert.equal(authSeen, false);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.userId, null);
    assert.equal(res.body.planId, 'commercial');
    assert.equal(res.body.earlyAccessFree, true);
    assert.equal(res.body.subscription.active, false);
    assert.ok(res.body.features.some(feature => feature.id === 'semantic_product_search' && feature.enabled));
    assert.ok(res.body.features.some(feature => feature.id === 'price_stock_alerts' && feature.enabled));
    assert.match(res.headers['cache-control'], /no-store/);
    assert.match(res.headers.vary, /Cookie/);
  } finally {
    global.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('membership preflight accepts a trusted Preview origin but rejects an untrusted origin', async () => {
  const allowed = responseRecorder();
  await membershipAccess({ method: 'OPTIONS', headers: { origin: 'https://digi-yar-core-preview123-digi-yar.vercel.app' } }, allowed);
  assert.equal(allowed.statusCode, 204);
  const denied = responseRecorder();
  await membershipAccess({ method: 'OPTIONS', headers: { origin: 'https://attacker.example' } }, denied);
  assert.equal(denied.statusCode, 403);
});
