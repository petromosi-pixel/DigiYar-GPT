'use strict';
const {
  applyCors, send, getAuthenticatedUser, supabaseRpc, supabaseGet, readCookie
} = require('./membership-http');
const { checkBillingAdmin } = require('./billing-admin');

function accessTokenFor(req) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  return bearer ? bearer[1].trim() : readCookie(req.headers.cookie, '__Host-dy_access');
}

async function callBillingUserEdge(context, req, route, payload) {
  const token = accessTokenFor(req);
  if (!token) throw Object.assign(new Error('authentication_required'), { status: 401 });
  const response = await fetch(context.supabaseUrl + '/functions/v1/digiyar-billing-user/' + route, {
    method: 'POST',
    headers: { apikey: context.anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function supabaseUserGet(context, token, table, filters) {
  const response = await fetch(context.supabaseUrl + '/rest/v1/' + table + '?' + filters, {
    headers: { apikey: context.anonKey, Authorization: 'Bearer ' + token, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Object.assign(new Error('membership_database_' + response.status), { status: response.status });
  return response.json();
}


async function walletSummary(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const authorization = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    const accessToken = authorization ? authorization[1].trim() : readCookie(req.headers.cookie, '__Host-dy_access');
    if (!accessToken) return send(res, 401, { error: 'authentication_required' });
    const response = await fetch(context.supabaseUrl + '/rest/v1/rpc/billing_wallet_summary', {
      method: 'POST',
      headers: { apikey: context.anonKey, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(12000)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error('wallet_summary_failed'), { status: response.status });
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
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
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
    const result = await callBillingUserEdge(context, req, 'card-transfer', {
      requestType, amountToman: amount, planId, months, idempotencyKey,
      bankTrackingCode: String(body.bankTrackingCode || '').trim(),
      payerName: String(body.payerName || '').trim(), transferredAt: transferredAt.toISOString(),
      note: String(body.note || '').slice(0, 500)
    });
    if (result.status >= 400) throw Object.assign(new Error(result.data.error || 'billing_service_error'), { status: result.status });
    return send(res, result.status, result.data);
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
    const token = accessTokenFor(req);
    if (token) {
      try {
        const [plans, discounts] = await Promise.all([
          supabaseUserGet(context, token, 'membership_plan_pricing', 'select=plan_id,enabled&enabled=eq.true'),
          supabaseUserGet(context, token, 'membership_discount_rules', 'select=months')
        ]);
        pricingReady = Array.isArray(plans) && plans.length === 2 && Array.isArray(discounts) && discounts.length === 5;
      } catch (_) {}
    }
    return send(res, 200, { available: configured, submissionEnabled: configured && pricingReady, walletTopupEnabled: configured, subscriptionTransferEnabled: configured && pricingReady, pricingReady,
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
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || ''), months = Number(body.months);
    const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || '');
    if (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months)) return send(res, 400, { error: 'invalid_plan_or_duration' });
    if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return send(res, 400, { error: 'invalid_idempotency_key' });
    const result = await callBillingUserEdge(context, req, 'wallet-checkout', { planId, months, idempotencyKey });
    return send(res, result.status, result.data);
  } catch (error) {
    const status = Number(error && error.status) || (String(error && error.message || '').includes('pricing_not_configured') ? 503 : 502);
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 503 ? 'pricing_not_configured' : 'wallet_checkout_failed' });
  }
}

async function publicPricing(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, ''), key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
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

async function callBillingAdminEdge(context, req, route, payload) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  const accessToken = bearer ? bearer[1].trim() : readCookie(req.headers.cookie, '__Host-dy_access');
  if (!accessToken) throw Object.assign(new Error('authentication_required'), { status: 401 });
  const response = await fetch(context.supabaseUrl + '/functions/v1/digiyar-billing-admin/' + route, {
    method: req.method,
    headers: {
      apikey: context.anonKey,
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json'
    },
    ...(req.method === 'POST' ? { body: JSON.stringify(payload || {}) } : {}),
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(String(data.error || 'billing_edge_function_failed')), { status: response.status });
  return data;
}

async function adminPricing(req, res) {
  if (!applyCors(req, res, 'GET, POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const admin = checkBillingAdmin(context.user);
    if (!admin.ok) return send(res, admin.status, { error: admin.error });
    if (req.method === 'GET') return send(res, 200, await callBillingAdminEdge(context, req, 'pricing'));
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || ''), price = Number(body.monthlyPriceToman), rules = body.discountRules;
    if (!['professional', 'commercial'].includes(planId) || !Number.isSafeInteger(price) || price < 1000 || price > 10000000000 || !rules || typeof rules !== 'object' || Array.isArray(rules)) return send(res, 400, { error: 'invalid_pricing' });
    const keys = Object.keys(rules).sort();
    if (keys.join(',') !== '1,12,3,6,9' || keys.some(key => !Number.isInteger(Number(rules[key])) || Number(rules[key]) < 0 || Number(rules[key]) > 90)) return send(res, 400, { error: 'invalid_discount_rules' });
    return send(res, 200, await callBillingAdminEdge(context, req, 'pricing', { planId, monthlyPriceToman: price, discountRules: rules }));
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 403 ? String(error.message || 'admin_access_required') : status === 503 ? 'billing_backend_unavailable' : 'billing_pricing_admin_failed' });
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
    if (req.method === 'GET') return send(res, 200, await callBillingAdminEdge(context, req, 'review'));
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const requestId = String(body.requestId || ''), adminNote = String(body.adminNote || '').trim().slice(0, 1000);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) || typeof body.approve !== 'boolean') return send(res, 400, { error: 'invalid_review_request' });
    if (!body.approve && !adminNote) return send(res, 400, { error: 'rejection_reason_required' });
    return send(res, 200, await callBillingAdminEdge(context, req, 'review', { requestId, approve: body.approve, adminNote }));
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : status === 403 ? String(error.message || 'admin_access_required') : status === 503 ? 'billing_backend_unavailable' : 'billing_review_failed' });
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

// Explicit Vercel filesystem routes use these handlers directly.
module.exports.adminPricing = adminPricing;
module.exports.adminReview = adminReview;
