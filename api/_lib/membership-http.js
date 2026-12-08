'use strict';

const PRODUCTION_ORIGIN = 'https://digi-yar-core.vercel.app';
const GITHUB_PAGES_ORIGIN = 'https://petromosi-pixel.github.io';
function isPreviewOrigin(origin) {
  return /^https:\/\/digi-yar-core-[a-z0-9-]+-digi-yar\.vercel\.app$/i.test(String(origin || ''));
}
function isTrustedOrigin(origin) {
  return origin === PRODUCTION_ORIGIN || origin === GITHUB_PAGES_ORIGIN || isPreviewOrigin(origin);
}
function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1 || part.slice(0, index).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(index + 1).trim()); } catch (_) { return ''; }
  }
  return '';
}
function applyCors(req, res, methods) {
  const origin = String(req.headers.origin || '');
  if (origin && !isTrustedOrigin(origin)) return false;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin, Cookie');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key');
    res.setHeader('Access-Control-Allow-Methods', methods || 'POST, OPTIONS');
  }
  return true;
}
function send(res, status, payload) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', 'Cookie, Origin');
  return res.status(status).json(payload);
}
function adminHeaders(serviceKey, extra) {
  return Object.assign({ apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' }, extra || {});
}
async function getAuthenticatedUser(req, env = process.env, options = {}) {
  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || (options.requireServiceKey !== false && !serviceKey)) {
    throw Object.assign(new Error('membership_backend_unavailable'), { status: 503 });
  }

  const authorization = String(req.headers.authorization || '');
  const bearer = authorization.match(/^Bearer\s+(.+)$/i);
  let token = bearer ? bearer[1].trim() : '';
  let authMethod = token ? 'bearer' : '';

  if (!token) {
    token = readCookie(req.headers.cookie, '__Host-dy_access');
    if (!token) throw Object.assign(new Error('authentication_required'), { status: 401 });

    const origin = String(req.headers.origin || '');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    const site = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    if (site === 'cross-site' || !host || !/\.vercel\.app$/.test(host)) {
      throw Object.assign(new Error('same_origin_required'), { status: 403 });
    }
    if (origin) {
      let parsed;
      try { parsed = new URL(origin); } catch (_) {}
      if (!parsed || parsed.protocol !== 'https:' || parsed.host.toLowerCase() !== host || !isTrustedOrigin(origin)) {
        throw Object.assign(new Error('same_origin_required'), { status: 403 });
      }
    } else if (String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() !== 'https') {
      throw Object.assign(new Error('same_origin_required'), { status: 403 });
    }
    authMethod = 'cookie';
  }

  const response = await fetch(supabaseUrl + '/auth/v1/user', {
    headers: { apikey: anonKey, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Object.assign(new Error('invalid_session'), { status: 401 });
  const user = await response.json();
  if (!user || !user.id) throw Object.assign(new Error('invalid_session'), { status: 401 });
  return { user, supabaseUrl, anonKey, serviceKey, authMethod };
}
async function supabaseRpc(base, key, name, payload) {
  const response = await fetch(base + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: adminHeaders(key), body: JSON.stringify(payload), signal: AbortSignal.timeout(15000)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error('membership_database_' + response.status);
  return body;
}
async function supabasePatch(base, key, table, filters, payload) {
  const response = await fetch(base + '/rest/v1/' + table + '?' + filters, {
    method: 'PATCH', headers: adminHeaders(key, { Prefer: 'return=minimal' }),
    body: JSON.stringify(payload), signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('membership_database_' + response.status);
}
async function supabaseGet(base, key, table, filters) {
  const response = await fetch(base + '/rest/v1/' + table + '?' + filters, {
    headers: adminHeaders(key, { Accept: 'application/json' }), signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('membership_database_' + response.status);
  return response.json();
}
module.exports = { applyCors, send, adminHeaders, getAuthenticatedUser, supabaseRpc, supabasePatch, supabaseGet, readCookie, isPreviewOrigin, isTrustedOrigin };
