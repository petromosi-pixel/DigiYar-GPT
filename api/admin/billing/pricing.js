'use strict';
const { applyCors, send, getAuthenticatedUser, supabaseRpc, supabaseGet } = require('../../_lib/membership-http');
const { checkBillingAdmin } = require('../../_lib/billing-admin');

module.exports = async function billingPricingAdmin(req, res) {
  if (!applyCors(req, res, 'GET, POST, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });
  try {
    const context = await getAuthenticatedUser(req);
    const admin = checkBillingAdmin(context.user);
    if (!admin.ok) return send(res, admin.status, { error: admin.error });
    if (req.method === 'GET') {
      const [plans, discounts] = await Promise.all([
        supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_plan_pricing', 'select=plan_id,monthly_price_toman,enabled,updated_at&order=plan_id.asc'),
        supabaseGet(context.supabaseUrl, context.serviceKey, 'membership_discount_rules', 'select=months,discount_percent,updated_at&order=months.asc')
      ]);
      return send(res, 200, { plans, discounts });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const planId = String(body.planId || '');
    const monthlyPriceToman = Number(body.monthlyPriceToman);
    const rules = body.discountRules;
    if (!['professional', 'commercial'].includes(planId) || !Number.isSafeInteger(monthlyPriceToman)
      || monthlyPriceToman < 1000 || monthlyPriceToman > 10000000000 || !rules || typeof rules !== 'object' || Array.isArray(rules)) {
      return send(res, 400, { error: 'invalid_pricing' });
    }
    const keys = Object.keys(rules).sort();
    if (keys.join(',') !== '1,12,3,6,9' || keys.some(key => !Number.isInteger(Number(rules[key])) || Number(rules[key]) < 0 || Number(rules[key]) > 90)) {
      return send(res, 400, { error: 'invalid_discount_rules' });
    }
    const result = await supabaseRpc(context.supabaseUrl, context.serviceKey, 'billing_set_pricing', {
      p_admin_user_id: context.user.id, p_plan_id: planId,
      p_monthly_price_toman: monthlyPriceToman, p_discount_rules: rules
    });
    return send(res, 200, { success: true, result });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'billing_pricing_admin_failed' });
  }
};
