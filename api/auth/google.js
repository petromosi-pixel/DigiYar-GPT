'use strict';

const PRODUCTION_ORIGIN = 'https://digi-yar-core.vercel.app';

module.exports = function googleOAuth(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !apiKey) return res.status(503).json({ error: 'auth_backend_not_configured' });

  const origin = String(req.headers.origin || '');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  let originHost = '';
  try { originHost = new URL(origin).hostname.toLowerCase(); } catch (_) {}
  const isProduction = host === 'digi-yar-core.vercel.app' || originHost === 'digi-yar-core.vercel.app';
  const isPreview = /^digi-yar-core-[a-z0-9-]+-digi-yar\\.vercel\\.app$/i.test(host) ||
    /^digi-yar-core-[a-z0-9-]+-digi-yar\\.vercel\\.app$/i.test(originHost);
  if (!isProduction && !isPreview) return res.status(403).json({ error: 'origin_not_allowed' });

  const callback = PRODUCTION_ORIGIN + '/';
  const url = new URL(base + '/auth/v1/authorize');
  url.searchParams.set('provider', 'google');
  url.searchParams.set('redirect_to', callback);
  url.searchParams.set('scopes', 'openid email profile');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return res.redirect(302, url.toString());
};
