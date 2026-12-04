'use strict';
const { applyCors, send, supabaseGet } = require('../_lib/membership-http');

module.exports = async function publicMembershipPricing(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !serviceKey) return send(res, 503, { error: 'pricing_not_configured' });
  try {
    const [plans, discounts] = await Promise.all([
      supabaseGet(base, serviceKey, 'membership_plan_pricing', 'select=plan_id,monthly_price_toman,enabled&enabled=eq.true&order=plan_id.asc'),
      supabaseGet(base, serviceKey, 'membership_discount_rules', 'select=months,discount_percent&order=months.asc')
    ]);
    const activePlans = Array.isArray(plans) ? plans.map(row => ({
      planId: row.plan_id, monthlyPriceToman: Number(row.monthly_price_toman)
    })) : [];
    const durationDiscounts = Array.isArray(discounts) ? discounts.map(row => ({
      months: Number(row.months), discountPercent: Number(row.discount_percent)
    })) : [];
    return send(res, 200, {
      configured: activePlans.length === 2 && durationDiscounts.length === 5,
      plans: activePlans, discounts: durationDiscounts
    });
  } catch (_) {
    return send(res, 503, { error: 'pricing_not_configured' });
  }
};
