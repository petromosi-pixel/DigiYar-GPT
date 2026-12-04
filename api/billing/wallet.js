'use strict';
const { applyCors, send, getAuthenticatedUser, supabaseRpc } = require('../_lib/membership-http');

module.exports = async function walletSummary(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_wallet_summary', { p_user_id: context.user.id });
    const data = Array.isArray(result) ? result[0] : result;
    return send(res, 200, {
      userId: context.user.id,
      balanceToman: Number(data && data.balance_toman || 0),
      entries: Array.isArray(data && data.entries) ? data.entries : []
    });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'membership_backend_unavailable' : 'wallet_service_error' });
  }
};
