'use strict';
const { applyCors, send, getAuthenticatedUser } = require('../_lib/membership-http');

module.exports = async function paymentInstructions(req, res) {
  if (!applyCors(req, res, 'GET, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  try {
    await getAuthenticatedUser(req);
    const cardHolder = String(process.env.DIGIYAR_CARD_HOLDER || '').trim();
    const bankName = String(process.env.DIGIYAR_BANK_NAME || '').trim();
    const cardNumber = String(process.env.DIGIYAR_CARD_NUMBER || '').replace(/\s+/g, '');
    const configured = !!(cardHolder && bankName && /^\d{16}$/.test(cardNumber));
    return send(res, 200, {
      available: configured,
      instructions: configured ? { cardHolder, bankName, cardNumber } : null,
      message: configured ? null : 'card_transfer_not_configured'
    });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'billing_service_error' });
  }
};
