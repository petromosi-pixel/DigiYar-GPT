'use strict';
const {
  applyCors, send, getAuthenticatedUser, supabaseRpc, supabaseGet
} = require('./membership-http');
const { checkBillingAdmin } = require('./billing-admin');

async function walletSummary(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_wallet_summary', { p_user_id: context.user.id });
    const data = Array.isArray(result) ? result[0] : result;
    return send(res, 200, { userId: context.user.id, balanceToman: Number(data && data.balance_toman || 0),
      entries: Array.isArray(data && data.entries) ? data.entries : [] });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'membership_backend_unavailable' : 'wallet_service_error' });
  }
}

async function createCardTransferRequest(req, res) {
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
    if (topup && (!Number.isSafeInteger(amount) || amount < 10000 || amount > 1000000000)) return send(res, 400, { error: 'invalid_topup_amount' });
    const planId = topup ? null : String(body.planId || '');
    const months = topup ? null : Number(body.months);
    if (!topup && (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months))) {
      return send(res, 400, { error: 'invalid_plan_or_duration' });
    }
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_create_manual_transfer_request', {
      p_user_id: context.user.id, p_request_type: requestType, p_amount_toman: amount,
      p_plan_id: planId, p_months: months, p_idempotency_key: idempotencyKey,
      p_bank_tracking_code: String(body.bankTrackingCode || '').trim(),
      p_payer_name: String(body.payerName || '').trim(), p_transferred_at: transferredAt.toISOString(),
      p_user_note: String(body.note || '').slice(0, 500)
    });
    const data = Array.isArray(result) ? result[0] : result;
    return send(res, 202, { success: true, requestId: data && data.request_id,
      status: data && data.status || 'pending_review', amountToman: Number(data && data.amount_toman || 0),
      requestType: data && data.request_type });
  } catch (error) {
    const message = String(error && error.message || '');
    const status = Number(error && error.status) || (message.includes('invalid') || message.includes('amount_mismatch') ? 400 : message.includes('pricing_not_configured') ? 503 : 502);
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'pricing_not_configured' : status === 400 ? 'invalid_transfer_request' : 'billing_service_error' });
  }
}

async function paymentInstructions(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const cardHolder = String(process.env.DIGIYAR_CARD_HOLDER || '').trim();
    const bankName = String(process.env.DIGIYAR_BANK_NAME || '').trim();
    const cardNumber = String(process.env.DIGIYAR_CARD_NUMBER || '').replace(/\s+/g, '');
    const configured = !!(cardHolder && bankName && /^\d{16}$/.test(cardNumber));
    let pricingReady = false;
    if (context.serviceKey) {
      try {
        const [plans, discounts] = await Promise.all([
          supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_plan_pricing', 'select=plan_id,enabled&enabled=eq.true'),
          supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_discount_rules', 'select=months')
        ]);
        pricingReady = Array.isArray(plans) && plans.length === 2 && Array.isArray(discounts) && discounts.length === 5;
      } catch (_) {}
    }
    return send(res, 200, { available: configured, submissionEnabled: configured && pricingReady,
      instructions: configured ? { cardHolder, bankName, cardNumber } : null,
      message: configured ? null : 'card_transfer_not_configured' });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'billing_service_error' });
  }
}

async function walletSubscriptionCheckout(req, res) {
  if (!applyCors(req, res, 'POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || ''), months = Number(body.months);
    const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || '');
    if (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months)) return send(res, 400, { error: 'invalid_plan_or_duration' });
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
    if (paid && paid.insufficient_funds) return send(res, 402, {
      success: false, insufficientFunds: true, orderId: order.order_id,
      amountToman: Number(paid.amount_toman), balanceToman: Number(paid.balance_toman)
    });
    return send(res, 200, { success: !!(paid && paid.paid), alreadyPaid: !!(paid && paid.already_paid),
      orderId: order.order_id, subscriptionId: paid && paid.subscription_id || null,
      balanceToman: Number(paid && paid.balance_toman || order.balance_toman || 0),
      startsAt: paid && paid.starts_at || null, endsAt: paid && paid.ends_at || null });
  } catch (error) {
    const status = Number(error && error.status) || (String(error && error.message || '').includes('pricing_not_configured') ? 503 : 502);
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'pricing_not_configured' : 'wallet_checkout_failed' });
  }
}

async function publicPricing(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, ''), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return send(res, 503, { error: 'pricing_not_configured' });
  try {
    const [plans, discounts] = await Promise.all([
      supabaseGet(base, key, 'membership_plan_pricing', 'select=plan_id,monthly_price_toman,enabled&enabled=eq.true&order=plan_id.asc'),
      supabaseGet(base, key, 'membership_discount_rules', 'select=months,discount_percent&order=months.asc')
    ]);
    const activePlans = Array.isArray(plans) ? plans.map(row => ({ planId: row.plan_id, monthlyPriceToman: Number(row.monthly_price_toman) })) : [];
    const durationDiscounts = Array.isArray(discounts) ? discounts.map(row => ({ months: Number(row.months), discountPercent: Number(row.discount_percent) })) : [];
    const cardNumber = String(process.env.DIGIYAR_CARD_NUMBER || '').replace(/\s+/g, '');
    const cardTransferReady = !!(String(process.env.DIGIYAR_CARD_HOLDER || '').trim() && String(process.env.DIGIYAR_BANK_NAME || '').trim() && /^\d{16}$/.test(cardNumber));
    return send(res, 200, { configured: activePlans.length === 2 && durationDiscounts.length === 5, plans: activePlans, discounts: durationDiscounts, paymentMethods: { wallet: true, cardTransfer: cardTransferReady, zarinpal: !!process.env.ZARINPAL_MERCHANT_ID } });
  } catch (_) { return send(res, 503, { error: 'pricing_not_configured' }); }
}

async function adminPricing(req, res) {
  if (!applyCors(req, res, 'GET, POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const admin = checkBillingAdmin(context.user);
    if (!admin.ok) return send(res, admin.status, { error: admin.error });
    if (!context.serviceKey) return send(res, 503, { error: 'billing_backend_unavailable' });
    if (req.method === 'GET') {
      const [plans, discounts] = await Promise.all([
        supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_plan_pricing', 'select=plan_id,monthly_price_toman,enabled,updated_at&order=plan_id.asc'),
        supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_discount_rules', 'select=months,discount_percent,updated_at&order=months.asc')
      ]);
      return send(res, 200, { plans, discounts });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || ''), price = Number(body.monthlyPriceToman), rules = body.discountRules;
    if (!['professional', 'commercial'].includes(planId) || !Number.isSafeInteger(price) || price < 1000 || price > 10000000000 || !rules || typeof rules !== 'object' || Array.isArray(rules)) return send(res, 400, { error: 'invalid_pricing' });
    const keys = Object.keys(rules).sort();
    if (keys.join(',') !== '1,12,3,6,9' || keys.some(key => !Number.isInteger(Number(rules[key])) || Number(rules[key]) < 0 || Number(rules[key]) > 90)) return send(res, 400, { error: 'invalid_discount_rules' });
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_set_pricing', {
      p_admin_user_id: context.user.id, p_plan_id: planId, p_monthly_price_toman: price, p_discount_rules: rules
    });
    return send(res, 200, { success: true, result });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'billing_pricing_admin_failed' });
  }
}

async function adminReview(req, res) {
  if (!applyCors(req, res, 'GET, POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const admin = checkBillingAdmin(context.user);
    if (!admin.ok) return send(res, admin.status, { error: admin.error });
    if (!context.serviceKey) return send(res, 503, { error: 'billing_backend_unavailable' });
    if (req.method === 'GET') {
      const [requests, history] = await Promise.all([
        supabaseGet(context.supabaseUrl, context.serviceKey, 'manual_payment_requests',
          'select=id,user_id,request_type,plan_id,months,amount_toman,bank_tracking_code,payer_name,transferred_at,user_note,status,admin_note,reviewed_by,reviewed_at,created_at&status=eq.pending_review&order=created_at.asc&limit=100'),
        supabaseGet(context.supabaseUrl, context.serviceKey, 'billing_admin_events',
          'select=id,admin_user_id,event_type,target_type,target_id,details,created_at&order=created_at.desc&limit=100')
      ]);
      return send(res, 200, { requests, history });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {}, requestId = String(body.requestId || '');
    const adminNote = String(body.adminNote || '').trim().slice(0, 1000);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) || typeof body.approve !== 'boolean') return send(res, 400, { error: 'invalid_review_request' });
    if (!body.approve && !adminNote) return send(res, 400, { error: 'rejection_reason_required' });
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_review_manual_transfer', {
      p_request_id: requestId, p_admin_user_id: context.user.id, p_approve: body.approve, p_admin_note: adminNote
    });
    return send(res, 200, { success: true, result });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'billing_backend_unavailable' : 'billing_review_failed' });
  }
}

const ROUTES = Object.freeze({
  'wallet': walletSummary,
  'card-transfer': createCardTransferRequest,
  'payment-instructions': paymentInstructions,
  'pricing': publicPricing,
  'wallet/checkout': walletSubscriptionCheckout,
  'admin/pricing': adminPricing,
  'admin/review': adminReview
});

module.exports = async function billingApi(req, res) {
  let pathname = '';
  try { pathname = new URL(String(req.url || '/'), 'https://digi-yar-core.vercel.app').pathname; } catch (_) {}
  const prefix = '/api/billing/';
  const route = pathname.startsWith(prefix) ? pathname.slice(prefix.length).replace(/\/+$/, '') : '';
  const handler = ROUTES[route];
  if (!handler) return send(res, 404, { error: 'billing_route_not_found' });
  return handler(req, res);
};
