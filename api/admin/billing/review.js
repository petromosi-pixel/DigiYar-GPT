'use strict';
const { applyCors, send, getAuthenticatedUser, supabaseRpc, supabaseGet } = require('../../_lib/membership-http');
const { checkBillingAdmin } = require('../../_lib/billing-admin');

module.exports = async function billingTransferReview(req, res) {
  if (!applyCors(req, res, 'GET, POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const admin = checkBillingAdmin(context.user);
    if (!admin.ok) return send(res, admin.status, { error: admin.error });
    if (req.method === 'GET') {
      const requests = await supabaseGet(context.supabaseUrl, context.serviceKey, 'manual_payment_requests',
        'select=id,user_id,request_type,plan_id,months,amount_toman,bank_tracking_code,payer_name,transferred_at,user_note,status,created_at&status=eq.pending_review&order=created_at.asc&limit=100');
      return send(res, 200, { requests });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const requestId = String(body.requestId || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)
      || typeof body.approve !== 'boolean') return send(res, 400, { error: 'invalid_review_request' });
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_review_manual_transfer', {
      p_request_id: requestId, p_admin_user_id: context.user.id,
      p_approve: body.approve, p_admin_note: String(body.adminNote || '').slice(0, 1000)
    });
    return send(res, 200, { success: true, result });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'billing_review_failed' });
  }
};
