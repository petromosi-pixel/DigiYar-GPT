'use strict';
const { applyCors, send, getAuthenticatedUser, supabaseRpc } = require('../_lib/membership-http');

module.exports = async function createCardTransferRequest(req, res) {
  if (!applyCors(req, res, 'POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const requestType = String(body.requestType || '');
    const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || '');
    const transferredAt = new Date(body.transferredAt);
    if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return send(res, 400, { error: 'invalid_idempotency_key' });
    if (!Number.isFinite(transferredAt.getTime())) return send(res, 400, { error: 'invalid_transfer_date' });
    if (!['wallet_topup', 'subscription'].includes(requestType)) return send(res, 400, { error: 'invalid_request_type' });
    const topup = requestType === 'wallet_topup';
    const amount = topup ? Number(body.amountToman) : null;
    if (topup && (!Number.isSafeInteger(amount) || amount < 10000 || amount > 1000000000)) {
      return send(res, 400, { error: 'invalid_topup_amount' });
    }
    const planId = topup ? null : String(body.planId || '');
    const months = topup ? null : Number(body.months);
    if (!topup && (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months))) {
      return send(res, 400, { error: 'invalid_plan_or_duration' });
    }
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_create_manual_transfer_request', {
      p_user_id: context.user.id,
      p_request_type: requestType,
      p_amount_toman: amount,
      p_plan_id: planId,
      p_months: months,
      p_idempotency_key: idempotencyKey,
      p_bank_tracking_code: String(body.bankTrackingCode || '').trim(),
      p_payer_name: String(body.payerName || '').trim(),
      p_transferred_at: transferredAt.toISOString(),
      p_user_note: String(body.note || '').slice(0, 500)
    });
    const data = Array.isArray(result) ? result[0] : result;
    return send(res, 202, {
      success: true,
      requestId: data && data.request_id,
      status: data && data.status || 'pending_review',
      amountToman: Number(data && data.amount_toman || 0),
      requestType: data && data.request_type
    });
  } catch (error) {
    const message = String(error && error.message || '');
    const status = Number(error && error.status) || (message.includes('invalid') || message.includes('amount_mismatch') ? 400 : message.includes('pricing_not_configured') ? 503 : 502);
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'pricing_not_configured' : status === 400 ? 'invalid_transfer_request' : 'billing_service_error' });
  }
};
