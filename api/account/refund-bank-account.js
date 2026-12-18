'use strict';

const { applyCors, send, getAuthenticatedUser, readCookie } = require('../_lib/membership-http');

function accessTokenFor(req) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  return bearer ? bearer[1].trim() : readCookie(req.headers.cookie, '__Host-dy_access');
}
function normalizeDigits(value) {
  return String(value || '').replace(/[۰-۹]/g, ch => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, ch => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}
function mask(value, keep = 4) {
  const text = String(value || '');
  return text ? '••••••••••••' + text.slice(-keep) : '';
}

module.exports = async function refundBankAccount(req, res) {
  if (!applyCors(req, res, 'GET, PUT, OPTIONS')) return send(res, 403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return res.status(204).end(); }
  if (!['GET', 'PUT'].includes(req.method)) return send(res, 405, { error: 'method_not_allowed' });

  try {
    const context = await getAuthenticatedUser(req, process.env, { requireServiceKey: false });
    const token = accessTokenFor(req);
    if (!token) return send(res, 401, { error: 'authentication_required' });
    const endpoint = context.supabaseUrl + '/rest/v1/refund_bank_accounts';
    const headers = { apikey: context.anonKey, Authorization: 'Bearer ' + token, Accept: 'application/json' };

    if (req.method === 'GET') {
      const response = await fetch(endpoint + '?select=account_holder_name,bank_name,card_number,iban,updated_at&user_id=eq.' + encodeURIComponent(context.user.id) + '&limit=1', {
        headers, signal: AbortSignal.timeout(12000)
      });
      const rows = await response.json().catch(() => []);
      if (!response.ok) throw Object.assign(new Error('refund_account_read_failed'), { status: response.status });
      const row = Array.isArray(rows) ? rows[0] : null;
      return send(res, 200, { configured: !!row, account: row ? {
        accountHolderName: row.account_holder_name, bankName: row.bank_name,
        cardNumberMasked: mask(row.card_number), ibanMasked: row.iban.slice(0, 4) + '••••••••••••••••' + row.iban.slice(-4),
        updatedAt: row.updated_at
      } : null });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const holder = String(body.accountHolderName || '').trim();
    const bank = String(body.bankName || '').trim();
    const card = normalizeDigits(body.cardNumber).replace(/\D/g, '');
    const iban = normalizeDigits(body.iban).replace(/\s+/g, '').toUpperCase();
    if (holder.length < 2 || holder.length > 120 || bank.length < 2 || bank.length > 80 ||
        !/^\d{16}$/.test(card) || !/^IR\d{24}$/.test(iban)) {
      return send(res, 400, { error: 'invalid_refund_account' });
    }
    const response = await fetch(endpoint + '?on_conflict=user_id', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        user_id: context.user.id, account_holder_name: holder, bank_name: bank,
        card_number: card, iban, updated_at: new Date().toISOString()
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Object.assign(new Error('refund_account_write_failed'), { status: response.status });
    return send(res, 200, { success: true, account: {
      accountHolderName: holder, bankName: bank,
      cardNumberMasked: mask(card), ibanMasked: iban.slice(0, 4) + '••••••••••••••••' + iban.slice(-4)
    } });
  } catch (error) {
    const status = Number(error && error.status) || 502;
    return send(res, status, { error: status === 401 ? String(error.message || 'invalid_session') : 'refund_account_service_error' });
  }
};
