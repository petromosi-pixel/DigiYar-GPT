'use strict';
const { applyCors, send, getAuthenticatedUser, supabaseRpc } = require('../../_lib/membership-http');

module.exports = async function walletSubscriptionCheckout(req, res) {
  if (!applyCors(req, res, 'POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || '');
    const months = Number(body.months);
    const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || '');
    if (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months)) {
      return send(res, 400, { error: 'invalid_plan_or_duration' });
    }
    if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return send(res, 400, { error: 'invalid_idempotency_key' });
    const created = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_create_wallet_subscription_order', {
      p_user_id: context.user.id, p_plan_id: planId, p_months: months, p_idempotency_key: idempotencyKey
    });
    const order = Array.isArray(created) ? created[0] : created;
    if (!order || !order.order_id) return send(res, 503, { error: 'wallet_order_not_created' });
    const paidResult = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_pay_wallet_subscription_order', {
      p_order_id: order.order_id, p_user_id: context.user.id
    });
    const paid = Array.isArray(paidResult) ? paidResult[0] : paidResult;
    if (paid && paid.insufficient_funds) {
      return send(res, 402, {
        success: false, insufficientFunds: true, orderId: order.order_id,
        amountToman: Number(paid.amount_toman), balanceToman: Number(paid.balance_toman)
      });
    }
    return send(res, 200, {
      success: !!(paid && paid.paid), alreadyPaid: !!(paid && paid.already_paid),
      orderId: order.order_id, subscriptionId: paid && paid.subscription_id || null,
      balanceToman: Number(paid && paid.balance_toman || order.balance_toman || 0),
      startsAt: paid && paid.starts_at || null, endsAt: paid && paid.ends_at || null
    });
  } catch (error) {
    const status = Number(error && error.status) || (String(error && error.message || '').includes('pricing_not_configured') ? 503 : 502);
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'pricing_not_configured' : 'wallet_checkout_failed' });
  }
};
