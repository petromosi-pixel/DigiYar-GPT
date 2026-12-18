import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const handler = require('../api/auth/session.js');
const ENV_KEYS = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'];

function responseRecorder() {
  return {
    statusCode: 200, headers: {}, body: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    end() { return this; }
  };
}

async function invoke({ method = 'POST', action = 'login', body = {}, cookie = '', origin = 'https://digi-yar-core-test123-digi-yar.vercel.app', host = 'digi-yar-core-test123-digi-yar.vercel.app', forwardedProto = 'https', secFetchSite = 'same-origin', fetchImpl } = {}) {
  const previousFetch = global.fetch;
  const previousEnv = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
  try {
    process.env.SUPABASE_URL = 'https://sample.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'test-anon-key';
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    global.fetch = fetchImpl || (async url => {
      if (String(url).endsWith('/auth/v1/user')) return { ok: true, status: 200, json: async () => ({ id: 'user-1', email: 'user@example.com' }) };
      return { ok: true, status: 200, json: async () => ({ access_token: 'access-secret', refresh_token: 'refresh-secret', expires_in: 3600, user: { id: 'user-1', email: 'user@example.com' } }) };
    });
    const req = {
      method, query: { action }, body,
      headers: { host, 'x-forwarded-proto': forwardedProto, ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}), ...(secFetchSite ? { 'sec-fetch-site': secFetchSite } : {}) }
    };
    const res = responseRecorder();
    await handler(req, res);
    return res;
  } finally {
    global.fetch = previousFetch;
    for (const key of ENV_KEYS) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
  }
}

function cookies(res) {
  const values = res.headers['set-cookie'];
  return Array.isArray(values) ? values : [];
}

test('cookie session API rejects untrusted and cross-site POST requests', async () => {
  const foreign = await invoke({ origin: 'https://attacker.example' });
  assert.equal(foreign.statusCode, 403);
  const crossSite = await invoke({ secFetchSite: 'cross-site' });
  assert.equal(crossSite.statusCode, 403);
});

test('cookie session API accepts HTTPS custom domains when Origin matches the request host', async () => {
  const res = await invoke({
    origin: 'https://app.example.com',
    host: 'app.example.com',
    body: { email: 'user@example.com', password: 'long-password' }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.signedIn, true);
  assert.equal(cookies(res).length, 2);
});

test('cookie session API rejects insecure custom-domain origins', async () => {
  const res = await invoke({
    origin: 'https://app.example.com',
    host: 'app.example.com',
    forwardedProto: 'http'
  });
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, 'origin_not_allowed');
});

test('cookie session API requires a same-origin Origin header for state-changing requests', async () => {
  const res = await invoke({ origin: '' });
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, 'same_origin_required');
});

test('login sets Secure HttpOnly host-only cookies and never returns raw tokens', async () => {
  const res = await invoke({ body: { email: 'user@example.com', password: 'long-password' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.signedIn, true);
  assert.deepEqual(res.body.user, { id: 'user-1', email: 'user@example.com', phone: null, provider: 'email' });
  assert.equal(JSON.stringify(res.body).includes('access-secret'), false);
  assert.equal(JSON.stringify(res.body).includes('refresh-secret'), false);
  assert.match(res.headers['cache-control'], /no-store/);
  const setCookies = cookies(res);
  assert.equal(setCookies.length, 2);
  for (const cookie of setCookies) {
    assert.match(cookie, /; Path=\//);
    assert.match(cookie, /; Secure/);
    assert.match(cookie, /; HttpOnly/);
    assert.match(cookie, /; SameSite=Lax/);
    assert.doesNotMatch(cookie, /; Domain=/i);
  }
  assert.match(setCookies[0], /^__Host-dy_access=/);
  assert.match(setCookies[1], /^__Host-dy_refresh=/);
});

test('signup without a returned session reports confirmation required and does not set cookies', async () => {
  const res = await invoke({
    action: 'signup',
    body: { email: 'user@example.com', password: 'long-password' },
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ user: { id: 'user-1', email: 'user@example.com' } }) })
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.confirmationRequired, true);
  assert.equal(cookies(res).length, 0);
});

test('refresh rotates cookies and redacts the new token pair', async () => {
  let refreshSubmitted = '';
  let calls = 0;
  const res = await invoke({
    action: 'refresh',
    cookie: '__Host-dy_refresh=old-refresh',
    fetchImpl: async (url, options = {}) => {
      calls++;
      if (String(url).endsWith('/auth/v1/token?grant_type=refresh_token')) {
        refreshSubmitted = JSON.parse(options.body).refresh_token;
        return { ok: true, status: 200, json: async () => ({ access_token: 'rotated-access', refresh_token: 'rotated-refresh', expires_in: 1800 }) };
      }
      return { ok: true, status: 200, json: async () => ({ id: 'user-1', email: 'user@example.com' }) };
    }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(refreshSubmitted, 'old-refresh');
  assert.equal(calls, 2);
  assert.equal(JSON.stringify(res.body).includes('rotated-access'), false);
  assert.match(cookies(res)[0], /rotated-access/);
  assert.match(cookies(res)[1], /rotated-refresh/);
});

test('invalid refresh clears both cookies while temporary upstream failure preserves them', async () => {
  const invalid = await invoke({
    action: 'refresh', cookie: '__Host-dy_refresh=bad-refresh',
    fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }) })
  });
  assert.equal(invalid.statusCode, 401);
  assert.equal(cookies(invalid).length, 2);
  assert.match(cookies(invalid)[0], /Max-Age=0/);
  const temporary = await invoke({
    action: 'refresh', cookie: '__Host-dy_refresh=still-valid',
    fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({ message: 'unavailable' }) })
  });
  assert.equal(temporary.statusCode, 502);
  assert.equal(cookies(temporary).length, 0);
});

test('logout failure preserves cookies and successful logout clears them', async () => {
  const cookie = '__Host-dy_access=access-token; __Host-dy_refresh=refresh-token';
  const failed = await invoke({
    action: 'logout', cookie,
    fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({ message: 'temporary outage' }) })
  });
  assert.equal(failed.statusCode, 502);
  assert.equal(cookies(failed).length, 0);
  const success = await invoke({
    action: 'logout', cookie,
    fetchImpl: async () => ({ ok: true, status: 204, json: async () => ({}) })
  });
  assert.equal(success.statusCode, 200);
  assert.equal(cookies(success).length, 2);
  assert.match(cookies(success)[0], /Max-Age=0/);
});

test('status validates the cookie with Supabase and returns only a sanitized user', async () => {
  const res = await invoke({
    method: 'GET', action: 'status', cookie: '__Host-dy_access=valid-access',
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ id: 'user-1', email: 'user@example.com', app_metadata: { role: 'user' } }) })
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.signedIn, true);
  assert.deepEqual(res.body.user, { id: 'user-1', email: 'user@example.com', phone: null, provider: 'email' });
  assert.equal(JSON.stringify(res.body).includes('valid-access'), false);
});

test('status clears only a confirmed invalid access cookie and preserves refresh credentials', async () => {
  const invalid = await invoke({
    method: 'GET', action: 'status', cookie: '__Host-dy_access=expired',
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) })
  });
  assert.equal(invalid.body.signedIn, false);
  assert.equal(cookies(invalid).length, 1);
  assert.match(cookies(invalid)[0], /^__Host-dy_access=/);
  assert.match(cookies(invalid)[0], /Max-Age=0/);
  const temporary = await invoke({
    method: 'GET', action: 'status', cookie: '__Host-dy_access=maybe-valid',
    fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) })
  });
  assert.equal(temporary.statusCode, 502);
  assert.equal(cookies(temporary).length, 0);
});

test('cookie helper rejects malformed session payloads and bounds access-cookie lifetime', () => {
  const res = responseRecorder();
  assert.throws(() => handler._test.writeSessionCookies(res, { access_token: '', refresh_token: 'r' }));
  handler._test.writeSessionCookies(res, { access_token: 'a', refresh_token: 'r', expires_in: 999999 });
  assert.match(cookies(res)[0], /Max-Age=86400/);
});

test('session establish rotates and verifies that both supplied tokens belong to the same user', async () => {
  let userLookups = 0;
  const res = await invoke({
    action: 'establish',
    body: { accessToken: 'access-user-a', refreshToken: 'refresh-user-a', expiresIn: 3600 },
    fetchImpl: async (url, options = {}) => {
      if (String(url).endsWith('/auth/v1/user')) {
        userLookups++;
        return { ok: true, status: 200, json: async () => ({ id: userLookups === 1 ? 'user-a' : 'user-b', email: 'person@example.com' }) };
      }
      return { ok: true, status: 200, json: async () => ({ access_token: 'rotated-user-b', refresh_token: 'rotated-refresh-b', expires_in: 3600 }) };
    }
  });
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'session_pair_mismatch');
  assert.equal(cookies(res).length, 0);
});


test('status is read-only and preserves the refresh cookie when access cookie is missing', async () => {
  const res = await invoke({
    method: 'GET', action: 'status', cookie: '__Host-dy_refresh=refresh-only',
    fetchImpl: async () => { throw new Error('status must not refresh'); }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.signedIn, false);
  assert.equal(cookies(res).length, 0);
});

test('password recovery sends a same-origin Supabase recovery request without exposing tokens', async () => {
  let requestedUrl = '';
  const res = await invoke({
    action: 'recover', body: { email: 'user@example.com' },
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return { ok: true, status: 200, json: async () => ({}) };
    }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.match(requestedUrl, /\/auth\/v1\/recover\?redirect_to=/);
  assert.equal(cookies(res).length, 0);
});

test('password update requires a valid access cookie and clears the session only after success', async () => {
  let passwordUpdateSeen = false;
  const res = await invoke({
    action: 'update-password',
    cookie: '__Host-dy_access=valid-access',
    body: { password: 'new-secure-password' },
    fetchImpl: async (url, options = {}) => {
      if (String(url).endsWith('/auth/v1/user') && options.method === 'PUT') {
        passwordUpdateSeen = options.headers.Authorization === 'Bearer valid-access';
        return { ok: true, status: 200, json: async () => ({ id: 'user-1' }) };
      }
      return { ok: true, status: 200, json: async () => ({ id: 'user-1', email: 'user@example.com' }) };
    }
  });
  assert.equal(passwordUpdateSeen, true);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(cookies(res).length, 2);
  assert.match(cookies(res)[0], /Max-Age=0/);
});
