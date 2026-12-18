'use strict';

const ACCESS_COOKIE = '__Host-dy_access';
const REFRESH_COOKIE = '__Host-dy_refresh';
const REFRESH_MAX_AGE = 60 * 60 * 24 * 400;
const PRODUCTION_ORIGIN = 'https://digi-yar-core.vercel.app';

function isAllowedOrigin(origin, req) {
  if (origin === PRODUCTION_ORIGIN ||
      /^https:\/\/digi-yar-core-[a-z0-9-]+-digi-yar\.vercel\.app$/i.test(origin)) return true;
  if (!origin || !req || !req.headers) return false;
  try {
    const parsed = new URL(origin);
    const requestHost = String(req.headers.host || req.headers['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    return parsed.protocol === 'https:' &&
      !!requestHost &&
      parsed.host.toLowerCase() === requestHost &&
      (!forwardedProto || forwardedProto === 'https');
  } catch (_) {
    return false;
  }
}

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Vary', 'Cookie, Origin');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(payload);
}

function readCookies(header) {
  const result = Object.create(null);
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { result[name] = decodeURIComponent(raw); } catch (_) { result[name] = ''; }
  }
  return result;
}

function serializeCookie(name, value, maxAge) {
  return name + '=' + encodeURIComponent(value) +
    '; Path=/; Max-Age=' + String(maxAge) +
    '; Secure; HttpOnly; SameSite=Lax';
}

function writeSessionCookies(res, session) {
  const access = String(session.access_token || '');
  const refresh = String(session.refresh_token || '');
  const expiresIn = Math.max(60, Math.min(86400, Number(session.expires_in) || 3600));
  if (!access || !refresh || access.length > 8192 || refresh.length > 4096) {
    throw new Error('invalid_session_payload');
  }
  res.setHeader('Set-Cookie', [
    serializeCookie(ACCESS_COOKIE, access, expiresIn),
    serializeCookie(REFRESH_COOKIE, refresh, REFRESH_MAX_AGE)
  ]);
}

function clearAccessCookie(res) {
  res.setHeader('Set-Cookie', [serializeCookie(ACCESS_COOKIE, '', 0)]);
}

function clearSessionCookies(res) {
  res.setHeader('Set-Cookie', [
    serializeCookie(ACCESS_COOKIE, '', 0),
    serializeCookie(REFRESH_COOKIE, '', 0)
  ]);
}

function safeUser(user) {
  if (!user || typeof user.id !== 'string') return null;
  return {
    id: user.id,
    email: typeof user.email === 'string' ? user.email : null,
    phone: typeof user.phone === 'string' ? user.phone : null,
    provider: user.app_metadata && typeof user.app_metadata.provider === 'string' ? user.app_metadata.provider : 'email'
  };
}

async function supabaseRequest(base, apiKey, path, options = {}) {
  return fetch(base + path, {
    method: options.method || 'GET',
    headers: {
      apikey: apiKey,
      Accept: 'application/json',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.accessToken ? { Authorization: 'Bearer ' + options.accessToken } : {})
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(15000)
  });
}

function getConfig() {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !apiKey) return null;
  return { base, apiKey };
}

function upstreamError(payload) {
  const value = String(payload && (payload.error_description || payload.msg || payload.message || payload.error) || '');
  if (/invalid.*(refresh|token)|refresh token.*(expired|invalid)|session.*not found/i.test(value)) return 'invalid_or_expired_token';
  if (/email not confirmed/i.test(value)) return 'email_not_confirmed';
  if (/invalid login credentials/i.test(value)) return 'invalid_credentials';
  if (/already registered|user already exists/i.test(value)) return 'already_registered';
  if (/rate limit|too many requests/i.test(value)) return 'rate_limited';
  if (/password.*(weak|short)|should be at least/i.test(value)) return 'weak_password';
  if (/email.*(invalid|valid)/i.test(value)) return 'invalid_email';
  return 'auth_request_failed';
}

function isConfirmedInvalid(status, payload) {
  if (status === 401) return true;
  if (status !== 400) return false;
  return upstreamError(payload) === 'invalid_or_expired_token';
}

async function verifyAccessToken(base, apiKey, accessToken) {
  const response = await supabaseRequest(base, apiKey, '/auth/v1/user', { accessToken });
  if (!response.ok) return { ok: false, status: response.status };
  const user = safeUser(await response.json().catch(() => null));
  return user ? { ok: true, user } : { ok: false, status: 502 };
}

module.exports = async function cookieSessionHandler(req, res) {
  const origin = String(req.headers.origin || '');
  const action = String(req.query && req.query.action || (req.method === 'GET' ? 'status' : ''));

  if (origin && !isAllowedOrigin(origin, req)) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method !== 'GET' && req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  if (String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
    return send(res, 403, { error: 'cross_site_request_rejected' });
  }
  if (req.method === 'POST' && (!origin || !isAllowedOrigin(origin, req))) {
    return send(res, 403, { error: 'same_origin_required' });
  }
  if (req.method === 'GET' && action !== 'status') return send(res, 405, { error: 'method_not_allowed' });

  const config = getConfig();
  if (!config) return send(res, 503, { error: 'auth_backend_not_configured' });

  const cookies = readCookies(req.headers.cookie);
  const accessToken = cookies[ACCESS_COOKIE] || '';
  const refreshToken = cookies[REFRESH_COOKIE] || '';
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  try {
    if (action === 'status' && req.method === 'GET') {
      if (!accessToken) return send(res, 200, { signedIn: false, user: null });
      const verified = await verifyAccessToken(config.base, config.apiKey, accessToken);
      if (!verified.ok) {
        if (verified.status === 401) {
          clearAccessCookie(res);
          return send(res, 200, { signedIn: false, user: null });
        }
        return send(res, 502, { error: 'auth_service_unavailable' });
      }
      return send(res, 200, { signedIn: true, user: verified.user });
    }

    if (action === 'login' || action === 'signup') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'invalid_email' });
      if (password.length < 8 || password.length > 72) return send(res, 400, { error: 'weak_password' });
      const path = action === 'login'
        ? '/auth/v1/token?grant_type=password'
        : '/auth/v1/signup?redirect_to=' + encodeURIComponent(origin + '/');
      const payload = action === 'login'
        ? { email, password }
        : { email, password, data: { full_name: String(body.fullName || '').trim().slice(0, 100), phone: String(body.phone || '').trim().slice(0, 30), birth_date_label: String(body.birthDate || '').trim().slice(0, 32) } };
      const upstream = await supabaseRequest(config.base, config.apiKey, path, { method: 'POST', body: payload });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const code = upstreamError(data);
        const status = upstream.status === 429 ? 429 : (upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502);
        return send(res, status, { error: code });
      }
      if (!data.access_token || !data.refresh_token) {
        return send(res, 200, { success: true, confirmationRequired: true, user: safeUser(data.user) });
      }
      writeSessionCookies(res, data);
      const verified = await verifyAccessToken(config.base, config.apiKey, data.access_token);
      if (!verified.ok) {
        if (verified.status === 401) clearSessionCookies(res);
        return send(res, 502, { error: 'auth_session_validation_failed' });
      }
      return send(res, 200, { success: true, signedIn: true, user: verified.user });
    }

    if (action === 'recover') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'invalid_email' });
      const redirect = origin + '/?auth=recovery';
      const upstream = await supabaseRequest(config.base, config.apiKey,
        '/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect),
        { method: 'POST', body: { email } });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const code = upstreamError(data);
        return send(res, upstream.status === 429 ? 429 : (upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502), { error: code });
      }
      return send(res, 200, { success: true });
    }

    if (action === 'update-password') {
      const password = String(body.password || '');
      if (password.length < 8 || password.length > 72) return send(res, 400, { error: 'weak_password' });
      if (!accessToken) return send(res, 401, { error: 'authentication_required' });
      const verified = await verifyAccessToken(config.base, config.apiKey, accessToken);
      if (!verified.ok) return send(res, verified.status === 401 ? 401 : 502, { error: 'invalid_or_unverified_session' });
      const upstream = await supabaseRequest(config.base, config.apiKey, '/auth/v1/user', {
        method: 'PUT', accessToken, body: { password }
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const code = upstreamError(data);
        return send(res, upstream.status === 429 ? 429 : (upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502), { error: code });
      }
      clearSessionCookies(res);
      return send(res, 200, { success: true, signedIn: false });
    }

    if (action === 'establish') {
      const suppliedAccess = String(body.accessToken || '');
      const suppliedRefresh = String(body.refreshToken || '');
      if (!suppliedAccess || suppliedAccess.length > 8192 || !suppliedRefresh || suppliedRefresh.length > 4096) {
        return send(res, 400, { error: 'invalid_session_payload' });
      }
      const verified = await verifyAccessToken(config.base, config.apiKey, suppliedAccess);
      if (!verified.ok) return send(res, verified.status === 401 ? 401 : 502, { error: 'invalid_or_unverified_session' });
      const rotatedResponse = await supabaseRequest(config.base, config.apiKey, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: suppliedRefresh }
      });
      const rotated = await rotatedResponse.json().catch(() => ({}));
      if (!rotatedResponse.ok || !rotated.access_token || !rotated.refresh_token) {
        return send(res, rotatedResponse.status === 400 || rotatedResponse.status === 401 ? 401 : 502, { error: 'session_pair_validation_failed' });
      }
      const rotatedUser = await verifyAccessToken(config.base, config.apiKey, rotated.access_token);
      if (!rotatedUser.ok || rotatedUser.user.id !== verified.user.id) {
        return send(res, 401, { error: 'session_pair_mismatch' });
      }
      writeSessionCookies(res, rotated);
      return send(res, 200, { success: true, signedIn: true, user: rotatedUser.user });
    }

    if (action === 'refresh') {
      if (!refreshToken) return send(res, 401, { error: 'authentication_required' });
      const upstream = await supabaseRequest(config.base, config.apiKey, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: refreshToken }
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        if (isConfirmedInvalid(upstream.status, data)) {
          clearSessionCookies(res);
          return send(res, 401, { error: 'invalid_or_expired_token' });
        }
        return send(res, upstream.status === 429 ? 429 : 502, { error: 'auth_service_unavailable' });
      }
      writeSessionCookies(res, data);
      const verified = await verifyAccessToken(config.base, config.apiKey, data.access_token);
      if (!verified.ok) {
        if (verified.status === 401) clearSessionCookies(res);
        return send(res, 502, { error: 'auth_session_validation_failed' });
      }
      return send(res, 200, { success: true, signedIn: true, user: verified.user });
    }

    if (action === 'logout') {
      let logoutAccessToken = accessToken;
      if (!logoutAccessToken && refreshToken) {
        const refreshResponse = await supabaseRequest(config.base, config.apiKey, '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', body: { refresh_token: refreshToken }
        });
        const refreshed = await refreshResponse.json().catch(() => ({}));
        if (!refreshResponse.ok) {
          if (isConfirmedInvalid(refreshResponse.status, refreshed)) {
            clearSessionCookies(res);
            return send(res, 200, { success: true, signedIn: false });
          }
          return send(res, 502, { error: 'logout_failed' });
        }
        logoutAccessToken = String(refreshed.access_token || '');
      }
      if (!logoutAccessToken) {
        clearSessionCookies(res);
        return send(res, 200, { success: true, signedIn: false });
      }
      const upstream = await supabaseRequest(config.base, config.apiKey, '/auth/v1/logout', {
        method: 'POST', accessToken: logoutAccessToken, body: {}
      });
      if (!upstream.ok && upstream.status !== 401) {
        return send(res, 502, { error: 'logout_failed' });
      }
      clearSessionCookies(res);
      return send(res, 200, { success: true, signedIn: false });
    }

    return send(res, 404, { error: 'unknown_session_action' });
  } catch (_) {
    return send(res, 502, { error: 'auth_service_unavailable' });
  }
};

module.exports._test = { readCookies, serializeCookie, writeSessionCookies, clearSessionCookies, isAllowedOrigin, upstreamError, isConfirmedInvalid };
