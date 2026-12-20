'use strict';

const { resolveEntitlements, EARLY_ACCESS_FREE } = require('../_lib/membership-entitlements');
const { applyCors, send, getAuthenticatedUser, readCookie } = require('../_lib/membership-http');

module.exports = async function membershipAccess(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Max-Age', '86400');
    return res.status(204).end();
  }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });

  try {
    if (EARLY_ACCESS_FREE) {
      const entitlements = resolveEntitlements(null);
      return send(res, 200, {
        userId: null,
        planId: entitlements.planId,
        planLabel: entitlements.planLabel,
        earlyAccessFree: true,
        subscription: { active: false, startsAt: null, endsAt: null },
        features: entitlements.features.map(id => ({ id, enabled: true })),
        paymentEnabled: false
      });
    }
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    const token = bearer ? bearer[1].trim() : readCookie(req.headers.cookie, '__Host-dy_access');
    if (!token) return send(res, 401, { error: 'authentication_required' });
    const now = new Date().toISOString();
    const query = new URLSearchParams({
      select: 'plan_id,status,starts_at,ends_at',
      user_id: 'eq.' + context.user.id,
      status: 'eq.active',
      starts_at: 'lte.' + now,
      ends_at: 'gt.' + now,
      order: 'ends_at.desc',
      limit: '1'
    });
    const response = await fetch(context.supabaseUrl + '/rest/v1/user_subscriptions?' + query.toString(), {
      headers: { apikey: context.anonKey, Authorization: 'Bearer ' + token, Accept: 'application/json' },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Object.assign(new Error('membership_database_' + response.status), { status: response.status });
    const rows = await response.json();
    const entitlements = resolveEntitlements(Array.isArray(rows) ? rows[0] : null);
    return send(res, 200, {
      userId: context.user.id,
      planId: entitlements.planId,
      planLabel: entitlements.planLabel,
      earlyAccessFree: entitlements.earlyAccessFree === true,
      subscription: {
        active: entitlements.isActive,
        startsAt: entitlements.startsAt,
        endsAt: entitlements.endsAt
      },
      features: entitlements.features.map(id => ({ id, enabled: true })),
      paymentEnabled: Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY))
    });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    if (status === 401) return send(res, 401, { error: String(error.message || 'invalid_session') });
    if (status === 403) return send(res, 403, { error: String(error.message || 'origin_not_allowed') });
    if (status === 503) return send(res, 503, { error: 'membership_backend_unavailable' });
    return send(res, 502, { error: 'membership_service_error' });
  }
};
