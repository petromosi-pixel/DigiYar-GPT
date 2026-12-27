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

function createCookieClient({ fetchImpl } = {}) {
  const values = new Map();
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
    navigator: { locks: { request: async (_name, callback) => callback() } },
    location: { hostname: 'digi-yar-core-preview123-digi-yar.vercel.app', hash: '', search: '', pathname: '/' },
    fetch: fetchImpl || (async () => ({ ok: true, status: 200, json: async () => ({ signedIn: true, user: { id: 'u1', email: 'user@example.com' } }) })),
    CustomEvent: CustomEventMock,
    dispatchEvent(event) { events.push(event); },
    addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
    document: {
      readyState: 'loading',
      addEventListener() {},
      getElementById() { return null; },
      createElement() { return { setAttribute() {}, appendChild() {}, textContent: '' }; },
      head: { appendChild() {} },
      title: 'DigiYar'
    },
    history: { replaceState() {} }
  };
  vm.runInNewContext(clientSource, { window: root, URLSearchParams, WeakSet, Date, JSON, String, Number, Math, Error, Promise });
  return { api: root.DigiYarAuth, values, events, root };
}

test('cookie auth status returns only sanitized user data and never stores tokens in browser storage', async () => {
  let request;
  const { api, values } = createCookieClient({
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ signedIn: true, user: { id: 'u1', email: 'user@example.com' } }) };
    }
  });
  const state = await api.refresh();
  assert.equal(state.signedIn, true);
  assert.equal(state.email, 'user@example.com');
  assert.match(request.url, /\/api\/auth\/session\?action=status$/);
  assert.equal(request.options.credentials, 'same-origin');
  assert.equal(request.options.method, 'GET');
  assert.equal(request.options.headers.Authorization, undefined);
  assert.equal(values.has('digiyar-auth-session-v1'), false);
  assert.equal(api.getAccessToken, undefined);
});

test('cookie auth logout calls the same-origin session endpoint and changes state only after success', async () => {
  const calls = [];
  const { api } = createCookieClient({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (options.method === 'GET') return { ok: true, status: 200, json: async () => ({ signedIn: true, user: { id: 'u1', email: 'user@example.com' } }) };
      return { ok: true, status: 200, json: async () => ({ success: true, signedIn: false }) };
    }
  });
  await api.refresh();
  assert.equal(api.getState().signedIn, true);
  assert.equal(await api.signOut(), true);
  assert.equal(api.getState().signedIn, false);
  assert.equal(calls.at(-1).url, '/api/auth/session?action=logout');
  assert.equal(calls.at(-1).options.credentials, 'same-origin');
  assert.equal(calls.at(-1).options.headers.Authorization, undefined);
});

test('cookie auth preserves the last in-memory session when status fails temporarily', async () => {
  let fail = false;
  const { api } = createCookieClient({
    fetchImpl: async () => fail
      ? ({ ok: false, status: 502, json: async () => ({ error: 'auth_service_unavailable' }) })
      : ({ ok: true, status: 200, json: async () => ({ signedIn: true, user: { id: 'u1', email: 'user@example.com' } }) })
  });
  await api.refresh();
  fail = true;
  await assert.rejects(api.refresh(), /auth_service_unavailable/);
  assert.equal(api.getState().signedIn, true);
});

test('cookie auth supports a same-origin custom domain', async () => {
  let requested = false;
  const { api, root } = createCookieClient({
    fetchImpl: async () => {
      requested = true;
      return { ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) };
    }
  });
  root.location.hostname = 'app.example.com';
  await api.refresh();
  assert.equal(requested, true);
});

test('GitHub Pages entry automatically redirects to the canonical Vercel app', async () => {
  let redirectedTo = '';
  let fetched = false;
  const { api, root } = createCookieClient({
    fetchImpl: async () => {
      fetched = true;
      return { ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) };
    }
  });
  root.location.hostname = 'petromosi-pixel.github.io';
  root.location.search = '?source=github';
  root.location.hash = '#auth=recovery';
  root.location.replace = url => { redirectedTo = url; };
  await assert.rejects(api.refresh(), /auth_redirecting/);
  assert.equal(redirectedTo, 'https://digi-yar-core.vercel.app/?source=github#auth=recovery');
  assert.equal(fetched, false);
});

test('Cloudflare Pages entry automatically redirects to the canonical Vercel app', async () => {
  let redirectedTo = '';
  let fetched = false;
  const { api, root } = createCookieClient({
    fetchImpl: async () => {
      fetched = true;
      return { ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) };
    }
  });
  root.location.hostname = 'digi-yar-core.pages.dev';
  root.location.replace = url => { redirectedTo = url; };
  await assert.rejects(api.refresh(), /auth_redirecting/);
  assert.equal(redirectedTo, 'https://digi-yar-core.vercel.app/');
  assert.equal(fetched, false);
});

test('cookie auth broadcasts only actual state changes and does not create cross-tab event loops', async () => {
  const { api, events } = createCookieClient();
  await api.refresh();
  const afterLogin = events.length;
  await api.refresh();
  assert.equal(events.length, afterLogin);
  assert.equal(api.getState().signedIn, true);
});

test('cookie auth preserves a signed-in state when Web Locks are unavailable at refresh time', async () => {
  let expired = false;
  const { api, root } = createCookieClient({
    fetchImpl: async () => expired
      ? ({ ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) })
      : ({ ok: true, status: 200, json: async () => ({ signedIn: true, user: { id: 'u1', email: 'user@example.com' } }) })
  });
  await api.refresh();
  expired = true;
  root.navigator.locks = undefined;
  await assert.rejects(api.refresh(), /refresh_coordination_unavailable/);
  assert.equal(api.getState().signedIn, true);
});

test('Google login opens a separate OAuth window and keeps the current account page loaded', async () => {
  const { api, root } = createCookieClient();
  let opened = null;
  const popup = { focus() {}, closed: false };
  root.open = (...args) => { opened = args; return popup; };
  let assigned = '';
  root.location.assign = url => { assigned = url; };
  const handlers = {};
  const status = { textContent: '', setAttribute() {} };
  const googleButton = { disabled: false, textContent: '' };
  const container = {
    innerHTML: '',
    getAttribute(name) { return name === 'data-auth-view' ? 'login' : null; },
    setAttribute() {},
    addEventListener(type, handler) { handlers[type] = handler; },
    querySelector() { return status; },
    contains() { return true; }
  };
  api.render(container);
  await handlers.click({
    target: {
      closest(selector) {
        return selector === '[data-auth-google]' ? googleButton : null;
      }
    }
  });
  assert.equal(opened[0], 'https://digi-yar-core-preview123-digi-yar.vercel.app/api/auth/google?popup=1');
  assert.equal(opened[1], 'digiyar-google-oauth');
  assert.match(opened[2], /popup=yes/);
  assert.equal(assigned, '', 'the installed app must not navigate away or restart');
  assert.equal(googleButton.disabled, true);
  assert.match(status.textContent, /این صفحه باز می‌ماند/);
  assert.match(clientSource, /event\.source !== oauthPopup/);
});

test('OAuth callback keeps credentials in the URL when server-side session establishment fails', async () => {
  const { api, root } = createCookieClient({
    fetchImpl: async (url, options) => {
      if (String(url).includes('action=establish')) {
        return { ok: false, status: 502, json: async () => ({ error: 'auth_service_unavailable' }) };
      }
      return { ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) };
    }
  });
  const callbackHash = '#access_token=temporary-access&refresh_token=temporary-refresh';
  root.location.hash = callbackHash;
  let cleaned = false;
  root.history.replaceState = () => { cleaned = true; };
  await api.init();
  assert.equal(cleaned, false, 'OAuth hash must remain available for retry after a transient server error');
  assert.equal(root.location.hash, callbackHash);
});

test('Google OAuth launched from localhost always uses the canonical DigiYar origin', async () => {
  const { api, root } = createCookieClient();
  root.location.hostname = 'localhost';
  root.location.origin = 'http://localhost:3000';
  let opened = '';
  root.open = url => { opened = url; return { focus() {}, closed: false }; };
  const handlers = {};
  const status = { textContent: '', setAttribute() {} };
  const button = { disabled: false, textContent: '' };
  const container = {
    innerHTML: '',
    getAttribute(name) { return name === 'data-auth-view' ? 'login' : null; },
    setAttribute() {},
    addEventListener(type, handler) { handlers[type] = handler; },
    querySelector() { return status; },
    contains() { return true; }
  };
  api.render(container);
  await handlers.click({ target: { closest(selector) { return selector === '[data-auth-google]' ? button : null; } } });
  assert.equal(opened, 'https://digi-yar-core.vercel.app/api/auth/google?popup=1');
  assert.doesNotMatch(opened, /localhost:3000/i);
});

test('localhost app redirects to canonical DigiYar before any account request', async () => {
  let requested = false;
  let redirectedTo = '';
  const { api, root } = createCookieClient({
    fetchImpl: async () => {
      requested = true;
      return { ok: true, status: 200, json: async () => ({ signedIn: false, user: null }) };
    }
  });
  root.location.hostname = 'localhost';
  root.location.pathname = '/';
  root.location.search = '?from=local';
  root.location.hash = '#account';
  root.location.replace = url => { redirectedTo = url; };
  await assert.rejects(api.refresh(), /auth_redirecting/);
  assert.equal(redirectedTo, 'https://digi-yar-core.vercel.app/?from=local#account');
  assert.equal(requested, false);
});


test('Google OAuth always starts on the canonical app origin, never a relative localhost origin', () => {
  assert.match(clientSource, /root\\.location\\.assign\\(googleAuthOrigin\\(\\) \\+ '\\/api\\/auth\\/google'\\)/);
  assert.doesNotMatch(clientSource, /root\\.open\\('\\/api\\/auth\\/google\\?popup=1'/);
});
