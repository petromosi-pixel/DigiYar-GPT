'use strict';

const PRODUCTION_ORIGIN = 'https://digi-yar-core.vercel.app';
const GITHUB_ORIGIN = 'https://petromosi-pixel.github.io';
function allowedOrigin(origin) {
  if (!origin) return true;
  if (origin === PRODUCTION_ORIGIN || origin === GITHUB_ORIGIN) return true;
  return /^https:\/\/digi-yar-core-[a-z0-9-]+-digi-yar\.vercel\.app$/i.test(origin);
}
function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(payload);
}
function safeMessage(payload) {
  const code = String(payload && (payload.error_description || payload.msg || payload.message || payload.error) || '');
  if (/invalid login credentials/i.test(code)) return 'invalid_credentials';
  if (/email not confirmed/i.test(code)) return 'email_not_confirmed';
  if (/already registered|user already exists/i.test(code)) return 'already_registered';
  if (/password.*(weak|short)|should be at least/i.test(code)) return 'weak_password';
  if (/email.*(invalid|valid)/i.test(code)) return 'invalid_email';
  if (/rate limit|too many requests/i.test(code)) return 'rate_limited';
  if (/expired|invalid.*token/i.test(code)) return 'invalid_or_expired_token';
  return 'auth_request_failed';
}
module.exports = async function authHandler(req, res) {
  const origin = String(req.headers.origin || '');
  if (!allowedOrigin(origin)) return send(res, 403, { error: 'origin_not_allowed' });
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Max-Age', '86400');
    return res.status(204).end();
  }
  const routeAction = String(req.query && req.query.action || '');
  if (routeAction === 'google') {
    if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
    const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
    const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!base || !apiKey) return send(res, 503, { error: 'auth_backend_not_configured' });
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    let originHost = '';
    try { originHost = new URL(origin).hostname.toLowerCase(); } catch (_) {}
    const previewPattern = /^digi-yar-core-[a-z0-9-]+-digi-yar\.vercel\.app$/i;
    const isProduction = host === 'digi-yar-core.vercel.app' || originHost === 'digi-yar-core.vercel.app';
    const previewHost = previewPattern.test(originHost) ? originHost : (previewPattern.test(host) ? host : '');
    if (!isProduction && !previewHost) return send(res, 403, { error: 'origin_not_allowed' });
    const callbackOrigin = isProduction ? PRODUCTION_ORIGIN : 'https://' + previewHost;
    const url = new URL(base + '/auth/v1/authorize');
    url.searchParams.set('provider', 'google');
    const popupFlow = String(req.query && req.query.popup || '') === '1';
    url.searchParams.set('redirect_to', callbackOrigin + (popupFlow ? '/?oauth_popup=1' : '/'));
    url.searchParams.set('scopes', 'openid email profile');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.statusCode = 302;
    res.setHeader('Location', url.toString());
    return res.end();
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !apiKey) return send(res, 503, { error: 'auth_backend_not_configured' });

  const action = String(req.query && req.query.action || '');
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const headers = { apikey: apiKey, 'Content-Type': 'application/json', Accept: 'application/json' };
  const siteOrigin = origin || PRODUCTION_ORIGIN;
  const redirect = siteOrigin + '/';
  let path = '';
  let method = 'POST';
  let payload = {};
  let bearer = '';

  if (action === 'signup') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'invalid_email' });
    if (password.length < 8 || password.length > 72) return send(res, 400, { error: 'weak_password' });
    path = '/auth/v1/signup?' + new URLSearchParams({ redirect_to: redirect }).toString();
    payload = { email, password, data: { full_name: String(body.fullName || '').trim().slice(0, 100) } };
  } else if (action === 'login') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) return send(res, 400, { error: 'invalid_credentials' });
    path = '/auth/v1/token?grant_type=password';
    payload = { email, password };
  } else if (action === 'refresh') {
    const refreshToken = String(body.refreshToken || '');
    if (!refreshToken || refreshToken.length > 4096) return send(res, 400, { error: 'invalid_or_expired_token' });
    path = '/auth/v1/token?grant_type=refresh_token';
    payload = { refresh_token: refreshToken };
  } else if (action === 'recover') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'invalid_email' });
    path = '/auth/v1/recover?' + new URLSearchParams({ redirect_to: redirect + '?auth=recovery' }).toString();
    payload = { email };
  } else if (action === 'update-password') {
    if (password.length < 8 || password.length > 72) return send(res, 400, { error: 'weak_password' });
    bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!bearer || bearer.length > 8192) return send(res, 401, { error: 'authentication_required' });
    path = '/auth/v1/user';
    method = 'PUT';
    payload = { password };
    headers.Authorization = 'Bearer ' + bearer;
  } else if (action === 'logout') {
    bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!bearer || bearer.length > 8192) return send(res, 401, { error: 'authentication_required' });
    path = '/auth/v1/logout';
    headers.Authorization = 'Bearer ' + bearer;
    payload = {};
  } else {
    return send(res, 404, { error: 'unknown_auth_action' });
  }

  try {
    const upstream = await fetch(base + path, {
      method,
      headers,
      body: method === 'GET' ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const error = safeMessage(data);
      const status = upstream.status === 429 ? 429 : (upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502);
      return send(res, status, { error });
    }
    return send(res, 200, action === 'recover' || action === 'logout' ? { success: true } : data);
  } catch (_) {
    return send(res, 502, { error: 'auth_service_unavailable' });
  }
};
