'use strict';
function checkBillingAdmin(user, env = process.env) {
  const configured = String(env.DIGIYAR_BILLING_ADMIN_EMAILS || '')
    .split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!configured.length) return { ok: false, status: 503, error: 'billing_admin_not_configured' };
  const email = String(user && user.email || '').trim().toLowerCase();
  if (!email || !configured.includes(email)) return { ok: false, status: 403, error: 'admin_access_required' };
  return { ok: true };
}
module.exports = { checkBillingAdmin };
