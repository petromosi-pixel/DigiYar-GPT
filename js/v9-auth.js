/* DigiYar V9 same-origin HttpOnly cookie authentication. */
(function (root) {
  'use strict';
  var SESSION_API = '/api/auth/session';
  var state = { signedIn: false, user: null };
  var recoveryMode = false;
  var rendered = typeof WeakSet === 'function' ? new WeakSet() : null;
  var channel = null;
  var statusPending = null;
  var refreshPending = null;
  var oauthPopup = null;

  function publish() {
    var snapshot = getState();
    try { root.dispatchEvent(new root.CustomEvent('digiyar:auth-state-changed', { detail: snapshot })); } catch (_) {}
    try { if (channel) channel.postMessage({ type: 'auth-state-changed' }); } catch (_) {}
    try { root.localStorage.setItem('digiyar-auth-state-event', String(Date.now())); } catch (_) {}
  }
  function getState() {
    return {
      signedIn: state.signedIn,
      email: state.user && state.user.email || '',
      userId: state.user && state.user.id || '',
      provider: state.user && state.user.provider || 'email',
      recovery: recoveryMode
    };
  }
  function setState(data) {
    var next = {
      signedIn: !!(data && data.signedIn && data.user && data.user.id),
      user: data && data.user && typeof data.user.id === 'string'
        ? { id: data.user.id, email: data.user.email || null, phone: data.user.phone || null, provider: data.user.provider || 'email' }
        : null
    };
    var changed = state.signedIn !== next.signedIn ||
      (state.user && state.user.id || '') !== (next.user && next.user.id || '') ||
      (state.user && state.user.email || '') !== (next.user && next.user.email || '') ||
      (state.user && state.user.phone || '') !== (next.user && next.user.phone || '') ||
      (state.user && state.user.provider || 'email') !== (next.user && next.user.provider || 'email');
    if (state.signedIn && !next.signedIn) clearAccountLocalData();
    state = next;
    if (changed) publish();
    return getState();
  }
  function clearAccountLocalData() {
    var keys = ['digiyar-account-profile-v1','digiyar-v5-profile','digiyar-account-addresses-v1'];
    var currentUserId = state.user && state.user.id ? String(state.user.id) : '';
    if (currentUserId) { keys.push('digiyar-account-profile-v1:' + currentUserId, 'digiyar-account-addresses-v1:' + currentUserId); }
    keys.forEach(function (key) { try { root.localStorage.removeItem(key); } catch (_) {} });
    try { root.dispatchEvent(new root.CustomEvent('digiyar:account-data-cleared')); } catch (_) {}
    try { if (typeof root.syncFooterAccountAvatar === 'function') root.syncFooterAccountAvatar(); } catch (_) {}
  }
  function apiUrl(action) { return SESSION_API + '?action=' + encodeURIComponent(action); }
  function googleAuthOrigin() {
    var hostname = String(root.location && root.location.hostname || '').toLowerCase();
    if (hostname === 'digi-yar-core.vercel.app') return 'https://digi-yar-core.vercel.app';
    if (/^digi-yar-core-[a-z0-9-]+-digi-yar\.vercel\.app$/i.test(hostname)) {
      return String(root.location.origin || ('https://' + hostname)).replace(/\/$/, '');
    }
    return 'https://digi-yar-core.vercel.app';
  }
  async function request(action, body, method) {
    var hostname = String(root.location && root.location.hostname || '').toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' ||
        /(^|\.)(github\.io|pages\.dev)$/.test(hostname)) {
      var current = root.location || {};
      var currentPath = String(current.pathname || '/');
      var target = 'https://digi-yar-core.vercel.app' +
        (currentPath.charAt(0) === '/' ? currentPath : '/' + currentPath) +
        (String(current.search || '').replace(/^\?/, '?')) +
        (String(current.hash || '').replace(/^#/, '#'));
      if (typeof current.replace === 'function') current.replace(target);
      else current.href = target;
      var redirecting = new Error('auth_redirecting');
      redirecting.code = redirecting.message;
      throw redirecting;
    }
    var verb = method || 'POST';
    var response = await root.fetch(apiUrl(action), {
      method: verb,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: verb === 'GET' ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      ...(verb === 'GET' ? {} : { body: JSON.stringify(body || {}) })
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var error = new Error(String(data.error || 'auth_request_failed'));
      error.code = String(data.error || 'auth_request_failed');
      error.status = response.status;
      throw error;
    }
    return data;
  }
  async function refreshSession() {
    if (refreshPending) return refreshPending;
    var run = async function () {
      var locks = root.navigator && root.navigator.locks;
      if (locks && typeof locks.request === 'function') {
        return locks.request('digiyar-auth-cookie-refresh', async function () {
          var data = await request('refresh', {});
          if (data.signedIn && data.user) setState(data);
          return data;
        });
      }
      /* Without Web Locks, do not race rotating refresh tokens across tabs. */
      throw Object.assign(new Error('refresh_coordination_unavailable'), { code: 'refresh_coordination_unavailable' });
    };
    refreshPending = run();
    try { return await refreshPending; } finally { refreshPending = null; }
  }
  async function loadStatus(options) {
    if (statusPending) return statusPending;
    statusPending = (async function () {
      try {
        var locks = root.navigator && root.navigator.locks;
        var data = locks && typeof locks.request === 'function'
          ? await locks.request('digiyar-auth-cookie-refresh', function () { return request('status', null, 'GET'); })
          : await request('status', null, 'GET');
        if (data.signedIn && data.user) return setState(data);
        if (options && options.allowRefresh) {
          if (root.navigator && root.navigator.locks && typeof root.navigator.locks.request === 'function') {
            try {
              await refreshSession();
              data = await request('status', null, 'GET');
              if (data.signedIn && data.user) return setState(data);
            } catch (_) {
              if (state.signedIn) throw _;
            }
          } else if (state.signedIn) {
            throw Object.assign(new Error('refresh_coordination_unavailable'), { code: 'refresh_coordination_unavailable' });
          }
        }
        return setState({ signedIn: false, user: null });
      } catch (_) {
        /* A transient outage must not be interpreted as a confirmed logout. */
        throw _;
      }
    })();
    try { return await statusPending; } finally { statusPending = null; }
  }
  async function consumeAuthHash() {
    var raw = String(root.location && root.location.hash || '');
    if (/auth=recovery/.test(String(root.location && root.location.search || ''))) recoveryMode = true;
    if (!raw || raw.length < 2) return;
    var params = new URLSearchParams(raw.slice(1));
    var access = params.get('access_token'), refresh = params.get('refresh_token');
    var type = params.get('type') || '';
    if (!access || !refresh) return;
    var established = await request('establish', { accessToken: access, refreshToken: refresh });
    if (!established || !established.signedIn || !established.user) {
      throw Object.assign(new Error('invalid_session_payload'), { code: 'invalid_or_expired_token' });
    }
    setState(established);
    var popupCallback = !!(root.opener && !root.opener.closed);
    var popupFlow = /(?:^|&)oauth_popup=1(?:&|$)/.test(String(root.location && root.location.search || '').replace(/^\?/, ''));
    if (popupCallback) {
      try { root.opener.postMessage({ type: 'digiyar:oauth-complete' }, root.location.origin); } catch (_) {}
    }
    if (popupCallback || popupFlow) {
      root.setTimeout(function () { try { root.close(); } catch (_) {} }, 250);
    }
    if (type === 'recovery') recoveryMode = true;
    /* Remove OAuth credentials from the URL only after the server confirms the session. */
    try { root.history.replaceState({}, root.document.title, root.location.pathname + root.location.search); } catch (_) {}
  }
  function addStyles() {
    if (root.document.getElementById('dyac-auth-style')) return;
    var style = root.document.createElement('style');
    style.id = 'dyac-auth-style';
    style.textContent = '.dyac-auth-form{display:grid;gap:12px;margin:12px 0}.dyac-auth-form label{display:grid;gap:7px;font-size:12px;font-weight:700}.dyac-auth-form input{width:100%;box-sizing:border-box;border:1px solid var(--dy-border,#d6dfec);border-radius:9px;padding:12px;background:var(--dy-control,#fff);color:var(--dy-text,#24334c);font:inherit;font-size:13px}.dyac-auth-form .dyac-primary{width:100%}.dyac-auth-actions{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:-8px}.dyac-auth-link{border:0;background:transparent;color:#1769d2;font:inherit;font-size:12px;padding:10px 0;cursor:pointer}.dyac-auth-status{min-height:22px;font-size:12px;line-height:1.8;color:var(--dy-primary,#2a4169)}.dyac-auth-status[data-error=true]{color:#c62828}.dyac-auth-form button:disabled{opacity:.6;cursor:wait}.dyac-login-methods{display:flex;gap:10px;width:100%;margin:12px 0}.dyac-login-methods>button{flex:1;min-width:0;min-height:46px;margin:0!important;font-size:13px;white-space:nowrap}.dyac-login-methods .dyac-google-button,.dyac-login-methods .dyac-username-button{background:#fff!important;color:#263e65!important;border:1px solid #d6dfec!important;box-shadow:0 1px 2px #00000012!important}.dyac-login-methods .dyac-google-button:hover,.dyac-login-methods .dyac-username-button:hover{background:#f8faff!important}.dyac-login-methods .dyac-google-mark{display:inline-block;width:22px;height:22px;margin-right:7px;vertical-align:middle}.dyac-login-methods .dyac-username-button{font-size:15px!important}@media(max-width:420px){.dyac-login-methods{gap:7px}.dyac-login-methods>button{font-size:11px;padding:9px 5px}}';
    root.document.head.appendChild(style);
  }
  async function init() {
    addStyles();
    try {
      await consumeAuthHash();
      await loadStatus({ allowRefresh: true });
    } catch (_) {
      /* Keep the last in-memory state if the auth service is temporarily unavailable. */
    }
    publish();
    return getState();
  }
  function messageFor(code) {
    var messages = {
      invalid_credentials: 'ایمیل یا رمز عبور درست نیست.',
      email_not_confirmed: 'ابتدا ایمیلت را از طریق لینک تأیید ارسال‌شده تأیید کن.',
      already_registered: 'این ایمیل قبلاً ثبت‌نام شده است. وارد حساب شو.',
      weak_password: 'رمز عبور باید حداقل ۸ نویسه داشته باشد.',
      invalid_email: 'یک نشانی ایمیل معتبر وارد کن.',
      rate_limited: 'درخواست‌های زیادی ارسال شده؛ کمی بعد دوباره تلاش کن.',
      invalid_or_expired_token: 'لینک یا نشست معتبر نیست یا منقضی شده است.',
      auth_backend_not_configured: 'تنظیمات اتصال احراز هویت هنوز در Vercel تکمیل نشده است.',
      auth_service_unavailable: 'سرویس احراز هویت فعلاً پاسخ‌گو نیست.',
      origin_not_allowed: 'این دامنه هنوز برای احراز هویت مجاز نشده است.',
      auth_redirecting: '',
      refresh_coordination_unavailable: 'مرورگر امکان هماهنگی امن تمدید نشست را ندارد؛ صفحه را دوباره بارگذاری کن.'
    };
    return messages[code] || 'انجام درخواست ناموفق بود. دوباره تلاش کن.';
  }
  function setStatus(container, text, isError) {
    var node = container.querySelector('[data-auth-status]');
    if (!node) return;
    node.textContent = text || '';
    node.setAttribute('data-error', isError ? 'true' : 'false');
  }
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }
  function paint(container) {
    if (!container) return;
    var current = getState();
    var view = container.getAttribute('data-auth-view') || 'login';
    if (recoveryMode && current.signedIn) {
      container.innerHTML = '<h2>تعیین رمز عبور جدید</h2><form class="dyac-auth-form" data-auth-form="update-password"><label>رمز عبور جدید<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><label>تکرار رمز عبور<input name="confirmPassword" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><button class="dyac-primary" type="submit">ذخیره رمز جدید</button></form><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (current.signedIn) {
      container.innerHTML = '<h2>حساب کاربری</h2><div class="dyac-card dyac-security"><strong>وضعیت ورود: فعال</strong><p>' + escapeHtml(current.email) + '</p><div class="dyac-row"><span>روش ورود</span><b>' + (current.provider === 'google' ? 'حساب گوگل' : 'ایمیل و رمز عبور') + '</b></div><button type="button" class="dyac-primary" data-auth-mode="logout">خروج از حساب</button></div><button type="button" class="dyac-auth-link" data-auth-mode="recovery">تغییر رمز عبور</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (recoveryMode) {
      container.innerHTML = '<h2>بازیابی رمز عبور</h2><p class="dyac-note">لینک بازیابی را از ایمیلت باز کن تا بتوانی رمز جدید تعیین کنی.</p><p class="dyac-auth-status" data-auth-status role="status"></p><button type="button" class="dyac-auth-link" data-auth-mode="login">بازگشت به ورود</button>';
    } else if (view === 'signup') {
      container.innerHTML = '<h2>ساخت حساب کاربری</h2><button type="button" class="dyac-primary" data-auth-google>ثبت‌نام با حساب Google</button><form class="dyac-auth-form" data-auth-form="signup"><label>نام و نام خانوادگی<input name="fullName" type="text" maxlength="100" autocomplete="name" required></label><label>شماره موبایل<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required></label><label>تاریخ تولد<input name="birthDate" type="text" placeholder="مثلاً ۱۳۷۰/۰۵/۱۲" autocomplete="bday"></label><label>ایمیل<input name="email" type="email" autocomplete="email" required></label><label>رمز عبور<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><button class="dyac-primary" type="submit">ثبت‌نام با ایمیل</button></form><button type="button" class="dyac-auth-link" data-auth-mode="login">قبلاً حساب ساخته‌ای؟ ورود</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (view === 'recover') {
      container.innerHTML = '<h2>بازیابی رمز عبور</h2><form class="dyac-auth-form" data-auth-form="recover"><label>ایمیل حساب<input name="email" type="email" autocomplete="email" required></label><button class="dyac-primary" type="submit">ارسال لینک بازیابی</button></form><button type="button" class="dyac-auth-link" data-auth-mode="login">بازگشت به ورود</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else {
      container.innerHTML = '<h2>ورود به حساب کاربری</h2><form class="dyac-auth-form" data-auth-form="login"><label>نام کاربری (ایمیل)<input name="username" type="email" autocomplete="username" required></label><label>رمز عبور<input name="password" type="password" minlength="8" maxlength="72" autocomplete="current-password" required></label><div class="dyac-login-methods"><button class="dyac-primary dyac-username-button" type="submit">ورود با نام کاربری 👤</button><button type="button" class="dyac-primary dyac-google-button" data-auth-google>ورود با حساب گوگل <svg class="dyac-google-mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.66 5.94c4.48-4.14 7.11-10.24 7.11-17.59z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.86l-7.66-5.94c-2.13 1.43-4.86 2.28-8.24 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></button></div></form><div class="dyac-auth-actions"><button type="button" class="dyac-auth-link" data-auth-mode="signup">ایجاد حساب</button><button type="button" class="dyac-auth-link" data-auth-mode="recover">بازیابی رمز عبور</button></div><p class="dyac-auth-status" data-auth-status role="status"></p>';
    }
  }
  function render(container) {
    if (!container) return;
    if (rendered && rendered.has(container)) { paint(container); return; }
    if (rendered) rendered.add(container);
    container.addEventListener('submit', async function (event) {
      var form = event.target.closest('[data-auth-form]');
      if (!form || !container.contains(form)) return;
      event.preventDefault();
      var action = form.getAttribute('data-auth-form');
      var data = new FormData(form);
      var submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      setStatus(container, 'در حال انجام…', false);
      try {
        if (action === 'login') {
          var login = await request('login', { email: data.get('username'), password: data.get('password') });
          if (!login.signedIn) throw Object.assign(new Error('invalid_login_response'), { code: 'invalid_login_response' });
          setState(login); recoveryMode = false; paint(container); setStatus(container, 'با موفقیت وارد حساب شدی.', false);
        } else if (action === 'signup') {
          var signup = await request('signup', { email: data.get('email'), password: data.get('password'), fullName: data.get('fullName'), phone: data.get('phone'), birthDate: data.get('birthDate') });
          if (signup.signedIn && signup.user) {
            setState(signup); recoveryMode = false; paint(container); setStatus(container, 'حساب ساخته شد و وارد شدی.', false);
          } else {
            setStatus(container, 'ثبت‌نام انجام شد. برای فعال‌سازی حساب، لینک تأیید را از ایمیلت باز کن.', false);
          }
        } else if (action === 'recover') {
          await request('recover', { email: data.get('email') });
          setStatus(container, 'اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی ارسال می‌شود.', false);
        } else if (action === 'update-password') {
          var password = String(data.get('password') || '');
          if (password !== String(data.get('confirmPassword') || '')) throw Object.assign(new Error('password_mismatch'), { code: 'password_mismatch' });
          await request('update-password', { password: password });
          recoveryMode = false; setState({ signedIn: false, user: null }); paint(container);
          setStatus(container, 'رمز عبور تغییر کرد. اکنون با رمز جدید وارد شو.', false);
        }
      } catch (error) {
        var errorMessage = error.code === 'password_mismatch' ? 'تکرار رمز عبور با رمز اصلی یکسان نیست.' : messageFor(error.code || error.message);
        if (errorMessage) setStatus(container, errorMessage, true);
      } finally {
        if (submit && submit.isConnected) submit.disabled = false;
      }
    });
    container.addEventListener('click', async function (event) {
      var googleButton = event.target.closest('[data-auth-google]');
      if (googleButton) {
        googleButton.disabled = true;
        googleButton.textContent = 'در انتظار تأیید گوگل…';
        setStatus(container, 'ورود گوگل در پنجرهٔ جداگانه انجام می‌شود؛ این صفحه باز می‌ماند.', false);
        try {
          var popup = root.open(googleAuthOrigin() + '/api/auth/google?popup=1', 'digiyar-google-oauth',
            'popup=yes,width=520,height=680,resizable=yes,scrollbars=yes');
          if (!popup) throw new Error('oauth_popup_blocked');
          oauthPopup = popup;
          try { popup.focus(); } catch (_) {}
        } catch (_) {
          googleButton.disabled = false;
          googleButton.textContent = 'ورود با حساب گوگل';
          setStatus(container, 'مرورگر پنجرهٔ ورود گوگل را مسدود کرد. اجازهٔ بازشدن پنجره‌ها را فعال کن و دوباره تلاش کن.', true);
        }
        return;
      }
      var mode = event.target.closest('[data-auth-mode]');
      if (!mode) return;
      var next = mode.getAttribute('data-auth-mode');
      if (next === 'signup') {
        try { root.dispatchEvent(new root.CustomEvent('digiyar:open-signup')); } catch (_) {}
        return;
      }
      if (next === 'logout') {
        try {
          await request('logout', {});
          clearAccountLocalData();
          setState({ signedIn: false, user: null }); recoveryMode = false;
        } catch (error) {
          paint(container);
          setStatus(container, 'خروج از حساب در سرور انجام نشد؛ نشست حفظ شد. ' + messageFor(error.code || error.message), true);
          return;
        }
      } else if (next === 'recovery') {
        recoveryMode = true;
      } else {
        recoveryMode = false;
        container.setAttribute('data-auth-view', next);
      }
      paint(container);
    });
    root.addEventListener('digiyar:auth-state-changed', function () { paint(container); });
    paint(container);
  }

  if (root.addEventListener) {
    root.addEventListener('message', function (event) {
      if (!event || event.origin !== root.location.origin || !event.data || event.data.type !== 'digiyar:oauth-complete') return;
      if (!oauthPopup || event.source !== oauthPopup) return;
      oauthPopup = null;
      loadStatus({ allowRefresh: true }).then(function (data) {
        if (data && data.signedIn) setState(data);
        publish();
      }).catch(function () {});
    });
  }

  if (typeof root.BroadcastChannel === 'function') {
    try {
      channel = new root.BroadcastChannel('digiyar-auth-state');
      channel.addEventListener('message', function (event) {
        if (event && event.data && event.data.type === 'auth-state-changed') loadStatus({ allowRefresh: true }).then(function () { publish(); }).catch(function () {});
      });
    } catch (_) { channel = null; }
  }
  if (root.addEventListener) {
    root.addEventListener('storage', function (event) {
      if (event && event.key === 'digiyar-auth-state-event') loadStatus({ allowRefresh: true }).catch(function () {});
    });
    root.addEventListener('focus', function () { loadStatus({ allowRefresh: true }).catch(function () {}); });
  }
  root.DigiYarAuth = Object.freeze({
    init: init,
    render: render,
    getState: getState,
    refresh: function () { return loadStatus({ allowRefresh: true }); },
    signOut: async function () {
      await request('logout', {});
      clearAccountLocalData();
      setState({ signedIn: false, user: null });
      return true;
    }
  });
  if (root.document && root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(window);
