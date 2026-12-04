import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const authHandler = require('../api/auth/[action].js');
const clientSource = await readFile(new URL('../js/v9-auth.js', import.meta.url), 'utf8');

function responseRecorder() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    end() { return this; }
  };
}

async function invokeApi({ action, method = 'POST', origin = 'https://digi-yar-core-test123-digi-yar.vercel.app', body = {}, headers = {}, env = {}, fetchImpl } = {}) {
  const previousFetch = global.fetch;
  const previousEnv = { ...process.env };
  try {
    global.fetch = fetchImpl || (async () => ({ ok: true, status: 200, json: async () => ({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600 }) }));
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    Object.assign(process.env, env);
    const req = { method, query: { action }, body, headers: { ...(origin ? { origin } : {}), ...headers } };
    const res = responseRecorder();
    await authHandler(req, res);
    return res;
  } finally {
    global.fetch = previousFetch;
    for (const key of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY']) delete process.env[key];
    Object.assign(process.env, previousEnv);
  }
}

function createClient({ storedSession = null, fetchImpl = async () => ({ ok: true, json: async () => ({}) }), sharedValues = null } = {}) {
  const values = sharedValues || new Map();
  if (storedSession) values.set('digiyar-auth-session-v1', JSON.stringify(storedSession));
  const events = [];
  const listeners = {};
  class CustomEventMock {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  const root = {
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); }
    },
    fetch: fetchImpl,
    CustomEvent: CustomEventMock,
    dispatchEvent(event) { events.push(event); },
    addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
    setTimeout,
    location: { hash: '', search: '', pathname: '/' },
    history: { replaceState() {} },
    document: {
      readyState: 'loading',
      addEventListener() {},
      getElementById() { return null; },
      createElement() { return { setAttribute() {}, appendChild() {}, textContent: '' }; },
      head: { appendChild() {} },
      title: 'DigiYar'
    }
  };
  vm.runInNewContext(clientSource, { window: root, URLSearchParams, WeakSet, Date, JSON, String, Number, Math, Error, Promise });
  return { api: root.DigiYarAuth, values, events, dispatch(type, event) { (listeners[type] || []).forEach(fn => fn(event)); } };
}

test('auth API rejects origins outside the explicit allowlist', async () => {
  const res = await invokeApi({ action: 'login', origin: 'https://attacker.example' });
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, 'origin_not_allowed');
});

test('auth API rejects non-POST methods', async () => {
  const res = await invokeApi({ action: 'login', method: 'GET' });
  assert.equal(res.statusCode, 405);
  assert.equal(res.body.error, 'method_not_allowed');
});

test('auth API fails closed when Supabase environment is missing', async () => {
  const res = await invokeApi({ action: 'login' });
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.error, 'auth_backend_not_configured');
});

test('auth API validates signup email and password before calling Supabase', async () => {
  let called = false;
  const fetchImpl = async () => { called = true; throw new Error('must not call upstream'); };
  const invalidEmail = await invokeApi({ action: 'signup', body: { email: 'not-an-email', password: '12345678' }, env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon' }, fetchImpl });
  assert.equal(invalidEmail.statusCode, 400);
  assert.equal(invalidEmail.body.error, 'invalid_email');
  const weakPassword = await invokeApi({ action: 'signup', body: { email: 'a@example.com', password: 'short' }, env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon' }, fetchImpl });
  assert.equal(weakPassword.statusCode, 400);
  assert.equal(weakPassword.body.error, 'weak_password');
  assert.equal(called, false);
});

test('auth API maps upstream failures to stable error codes', async () => {
  const res = await invokeApi({
    action: 'login',
    body: { email: 'a@example.com', password: 'password123' },
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon' },
    fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ msg: 'Invalid login credentials' }) })
  });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, 'invalid_credentials');
});

test('client reads an existing session without exposing its tokens in public state', () => {
  const { api } = createClient({ storedSession: { access_token: 'secret-access', refresh_token: 'secret-refresh', expires_at: 4102444800, user: { id: 'u1', email: 'user@example.com' } } });
  assert.deepEqual(JSON.parse(JSON.stringify(api.getState())), { signedIn: true, email: 'user@example.com', userId: 'u1', recovery: false });
  assert.equal(Object.hasOwn(api.getState(), 'access_token'), false);
  assert.equal(Object.hasOwn(api.getState(), 'refresh_token'), false);
});

test('client shares one in-flight refresh between concurrent callers', async () => {
  let calls = 0;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { api, values } = createClient({
    storedSession: { access_token: 'old-access', refresh_token: 'old-refresh', expires_at: 1, user: { id: 'u1', email: 'user@example.com' } },
    fetchImpl: async () => { calls++; await pending; return { ok: true, json: async () => ({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }) }; }
  });
  const first = api.getAccessToken();
  const second = api.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  release();
  assert.deepEqual(await Promise.all([first, second]), ['new-access', 'new-access']);
  const saved = JSON.parse(values.get('digiyar-auth-session-v1'));
  assert.equal(saved.refresh_token, 'new-refresh');
});

test('client clears a session when Supabase explicitly rejects its refresh token', async () => {
  const { api, values } = createClient({
    storedSession: { access_token: 'old-access', refresh_token: 'bad-refresh', expires_at: 1, user: { id: 'u1' } },
    fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_or_expired_token' }) })
  });
  assert.equal(await api.getAccessToken(), null);
  assert.equal(values.has('digiyar-auth-session-v1'), false);
});


test('client preserves the session when refresh fails because of a temporary server error', async () => {
  const stored = { access_token: 'old-access', refresh_token: 'old-refresh', expires_at: 1, user: { id: 'u1' } };
  const { api, values } = createClient({ storedSession: stored, fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({ error: 'auth_service_unavailable' }) }) });
  await assert.rejects(api.getAccessToken(), /auth_service_unavailable/);
  assert.equal(values.has('digiyar-auth-session-v1'), true);
});

test('client clears the local session only after the logout endpoint succeeds', async () => {
  const stored = { access_token: 'valid-access', refresh_token: 'valid-refresh', expires_at: 4102444800, user: { id: 'u1' } };
  const { api, values } = createClient({ storedSession: stored, fetchImpl: async () => ({ ok: false, status: 502, json: async () => ({ error: 'auth_service_unavailable' }) }) });
  await assert.rejects(api.signOut(), /auth_service_unavailable/);
  assert.equal(values.has('digiyar-auth-session-v1'), true);
});

test('two client instances share a refresh lock and rotate the token only once', async () => {
  const values = new Map([['digiyar-auth-session-v1', JSON.stringify({ access_token: 'old-access', refresh_token: 'old-refresh', expires_at: 1, user: { id: 'u1' } })]]);
  let calls = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const fetchImpl = async () => { calls++; await gate; return { ok: true, status: 200, json: async () => ({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }) }; };
  const first = createClient({ sharedValues: values, fetchImpl });
  const second = createClient({ sharedValues: values, fetchImpl });
  const a = first.api.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  const b = second.api.getAccessToken();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  release();
  assert.deepEqual(await Promise.all([a, b]), ['new-access', 'new-access']);
  assert.equal(calls, 1);
  assert.equal(JSON.parse(values.get('digiyar-auth-session-v1')).refresh_token, 'new-refresh');
});
