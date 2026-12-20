'use strict';
const { getZarinpalConfig, createPayment } = require('../_lib/zarinpal');
const { applyCors, send, getAuthenticatedUser, supabaseRpc, supabasePatch, supabaseGet } = require('../_lib/membership-http');
const CALLBACK_URL = 'https://digi-yar-core.vercel.app/api/membership/zarinpal/verify';

async function calculateDatabasePrice(context, planId, months) {
  if (!['professional', 'commercial'].includes(planId) || ![1, 3, 6, 9, 12].includes(months)) {
    throw Object.assign(new Error('invalid_plan_or_duration'), { status: 400 });
  }
  const [plans, discounts] = await Promise.all([
    supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_plan_pricing',
      'select=plan_id,monthly_price_toman,enabled&plan_id=eq.' + encodeURIComponent(planId) + '&limit=1'),
    supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_discount_rules',
      'select=months,discount_percent&months=eq.' + months + '&limit=1')
  ]);
  const plan = Array.isArray(plans) ? plans[0] : null;
  const discountRow = Array.isArray(discounts) ? discounts[0] : null;
  const monthly = Number(plan && plan.monthly_price_toman);
  const discount = Number(discountRow && discountRow.discount_percent);
  if (!plan || plan.enabled !== true || !Number.isSafeInteger(monthly) || monthly <= 0
    || !discountRow || !Number.isInteger(discount) || discount < 0 || discount > 90) {
    throw Object.assign(new Error('pricing_not_configured'), { status: 503 });
  }
  const baseToman = monthly * months;
  const amountToman = Math.round(baseToman * (100 - discount) / 100);
  if (!Number.isSafeInteger(amountToman) || amountToman <= 0) {
    throw Object.assign(new Error('invalid_amount'), { status: 400 });
  }
  return { planId, months, monthlyPriceToman: monthly, discountPercent: discount,
    baseToman, amountToman, amountRial: amountToman * 10 };
}

module.exports = async function membershipCheckout(req, res) {
  if (String(process.env.DIGIYAR_EARLY_ACCESS_FREE || 'true').toLowerCase() !== 'false') {
    return send(res, 409, { error: 'free_early_access_active', message: 'امکانات حرفه‌ای و تجاری تا اطلاع ثانوی رایگان هستند.' });
  }
  if (!applyCors(req, res, 'POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || '');
    const months = Number(body.months);
    const pricing = await calculateDatabasePrice(context, planId, months);
    const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || '');
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(idempotencyKey)) return send(res, 400, { error: 'invalid_idempotency_key' });
    const config = getZarinpalConfig();
    const created = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'create_membership_payment_order', {
      p_user_id: context.user.id, p_plan_id: pricing.planId, p_months: pricing.months,
      p_discount_percent: pricing.discountPercent, p_amount_toman: pricing.amountToman,
      p_amount_rial: pricing.amountRial, p_idempotency_key: idempotencyKey
    });
    const order = Array.isArray(created) ? created[0] : created;
    if (!order || !order.id) return send(res, 503, { error: 'membership_order_not_created' });
    if (order.status === 'paid') return send(res, 200, { success: true, alreadyPaid: true, orderId: order.id });
    if (order.checkout_url && order.provider_authority) return send(res, 200, { success: true, orderId: order.id, checkoutUrl: order.checkout_url });
    const claimed = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'claim_membership_payment_request', { p_order_id: order.id });
    if (claimed !== true && !(Array.isArray(claimed) && claimed[0] === true)) return send(res, 409, { error: 'payment_request_in_progress' });
    try {
      const payment = await createPayment({
        merchantId: config.merchantId, amountRial: pricing.amountRial, callbackUrl: CALLBACK_URL,
        description: 'اشتراک ' + (pricing.planId === 'professional' ? 'حرفه‌ای' : 'تجاری') + ' دیجی‌یار - ' + pricing.months + ' ماه',
        metadata: { mobile: String(context.user.phone || '').slice(0, 20), email: String(context.user.email || '').slice(0, 120) },
        config
      });
      await supabasePatch(context.supabaseUrl, context.serviceKey, 'membership_payment_orders', 'id=eq.' + encodeURIComponent(order.id), {
        status: 'pending', provider_authority: payment.authority, checkout_url: payment.checkoutUrl, provider_request_locked_until: null
      });
      return send(res, 200, { success: true, orderId: order.id, checkoutUrl: payment.checkoutUrl, amountToman: pricing.amountToman });
    } catch (providerError) {
      await supabasePatch(context.supabaseUrl, context.serviceKey, 'membership_payment_orders', 'id=eq.' + encodeURIComponent(order.id), {
        status: 'failed', provider_request_locked_until: null
      }).catch(() => {});
      throw providerError;
    }
  } catch (error) {
    const status = Number(error && error.status) || (/not_configured/.test(String(error && error.message)) ? 503 : 500);
    return send(res, status, {
      error: status === 401 ? String(error.message || 'invalid_session')
        : status === 400 ? String(error.message || 'invalid_request')
        : status === 503 ? 'pricing_not_configured' : 'membership_checkout_failed'
    });
  }
};
module.exports.calculateDatabasePrice = calculateDatabasePrice;
