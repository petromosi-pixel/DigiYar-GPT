/* DigiYar V9 email/password authentication bridge. */
(function (root) {
  'use strict';
  var STORAGE_KEY = 'digiyar-auth-session-v1';
  var session = null;
  var recoveryMode = false;
  var refreshPending = null;
  var REFRESH_LOCK_KEY = STORAGE_KEY + ':refresh-lock';
  var tabId = String(Date.now()) + '-' + Math.random().toString(36).slice(2);
  var rendered = typeof WeakSet === 'function' ? new WeakSet() : null;

  function readSession() {
    try {
      var value = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || 'null');
      return value && value.access_token && value.refresh_token ? value : null;
    } catch (_) { return null; }
  }
  function saveSession(value) {
    if (!value || !value.access_token || !value.refresh_token) return clearSession();
    var next = {
      access_token: String(value.access_token),
      refresh_token: String(value.refresh_token),
      expires_at: Number(value.expires_at || (Math.floor(Date.now() / 1000) + Number(value.expires_in || 3600))),
      user: value.user || (session && session.user) || null
    };
    session = next;
    try { root.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
    publish();
  }
  function clearSession() {
    session = null;
    try { root.localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    publish();
  }
  function publish() {
    try { root.dispatchEvent(new root.CustomEvent('digiyar:auth-state-changed', { detail: getState() })); } catch (_) {}
  }
  function getState() {
    return {
      signedIn: !!(session && session.access_token),
      email: session && session.user && session.user.email || '',
      userId: session && session.user && session.user.id || '',
      recovery: recoveryMode
    };
  }
  async function request(action, body, token) {
    var headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    var response = await root.fetch('/api/auth/' + encodeURIComponent(action), {
      method: 'POST', cache: 'no-store', headers: headers, body: JSON.stringify(body || {})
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
  function sleep(ms) { return new Promise(function (resolve) { root.setTimeout(resolve, ms); }); }
  async function acquireRefreshLock() {
    var started = Date.now();
    while (Date.now() - started < 20000) {
      var now = Date.now();
      var current = null;
      try { current = JSON.parse(root.localStorage.getItem(REFRESH_LOCK_KEY) || 'null'); } catch (_) {}
      if (!current || Number(current.expiresAt) < now || current.owner === tabId) {
        var lease = { owner: tabId, expiresAt: now + 18000 };
        try {
          root.localStorage.setItem(REFRESH_LOCK_KEY, JSON.stringify(lease));
          var check = JSON.parse(root.localStorage.getItem(REFRESH_LOCK_KEY) || 'null');
          if (check && check.owner === tabId) return function () {
            try {
              var held = JSON.parse(root.localStorage.getItem(REFRESH_LOCK_KEY) || 'null');
              if (held && held.owner === tabId) root.localStorage.removeItem(REFRESH_LOCK_KEY);
            } catch (_) {}
          };
        } catch (_) { return function () {}; }
      }
      await sleep(60 + Math.floor(Math.random() * 60));
    }
    throw new Error('refresh_lock_timeout');
  }
  async function refreshSession() {
    var release = await acquireRefreshLock();
    try {
      var latest = readSession();
      if (latest) session = latest;
      if (!session) return null;
      if (Number(session.expires_at) > Math.floor(Date.now() / 1000) + 90) return session.access_token;
      try {
        var data = await request('refresh', { refreshToken: session.refresh_token });
        if (!data.access_token || !data.refresh_token) throw new Error('invalid_refresh_response');
        saveSession(data);
        return session.access_token;
      } catch (error) {
        if (error.code === 'invalid_or_expired_token' || error.status === 401 || error.status === 400) {
          clearSession();
          return null;
        }
        throw error;
      }
    } finally { release(); }
  }
  async function getAccessToken() {
    if (!session) session = readSession();
    if (!session) return null;
    var now = Math.floor(Date.now() / 1000);
    if (Number(session.expires_at) > now + 90) return session.access_token;
    if (refreshPending) return refreshPending;
    refreshPending = refreshSession();
    try { return await refreshPending; } finally { refreshPending = null; }
  }
  function consumeAuthHash() {
    var raw = String(root.location && root.location.hash || '');
    if (!raw || raw.length < 2) {
      if (/auth=recovery/.test(String(root.location && root.location.search || ''))) recoveryMode = true;
      return;
    }
    var params = new URLSearchParams(raw.slice(1));
    var access = params.get('access_token'), refresh = params.get('refresh_token');
    var type = params.get('type') || '';
    if (access && refresh) {
      saveSession({ access_token: access, refresh_token: refresh, expires_in: Number(params.get('expires_in') || 3600), user: null });
      if (type === 'recovery' || /auth=recovery/.test(String(root.location.search || ''))) recoveryMode = true;
      try { root.history.replaceState({}, root.document.title, root.location.pathname + root.location.search); } catch (_) {}
    } else if (/auth=recovery/.test(String(root.location.search || ''))) {
      recoveryMode = true;
    }
  }
  function addStyles() {
    if (root.document.getElementById('dyac-auth-style')) return;
    var style = root.document.createElement('style');
    style.id = 'dyac-auth-style';
    style.textContent = '.dyac-auth-form{display:grid;gap:12px;margin:12px 0}.dyac-auth-form label{display:grid;gap:7px;font-size:12px;font-weight:700}.dyac-auth-form input{width:100%;box-sizing:border-box;border:1px solid var(--dy-border,#d6dfec);border-radius:9px;padding:12px;background:var(--dy-control,#fff);color:var(--dy-text,#24334c);font:inherit;font-size:13px}.dyac-auth-form .dyac-primary{width:100%}.dyac-auth-actions{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.dyac-auth-link{border:0;background:transparent;color:var(--dy-primary,#2a4169);font:inherit;font-size:12px;padding:10px 0;cursor:pointer}.dyac-auth-status{min-height:22px;font-size:12px;line-height:1.8;color:var(--dy-primary,#2a4169)}.dyac-auth-status[data-error=true]{color:#c62828}.dyac-auth-form button:disabled{opacity:.6;cursor:wait}';
    root.document.head.appendChild(style);
  }
  async function init() {
    addStyles();
    consumeAuthHash();
    if (!session) session = readSession();
    if (session) await getAccessToken();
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
      origin_not_allowed: 'این دامنه هنوز برای احراز هویت مجاز نشده است.'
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
    if (!session) session = readSession();
    var state = getState();
    var view = container.getAttribute('data-auth-view') || 'login';
    if (recoveryMode && state.signedIn) {
      container.innerHTML = '<h2>تعیین رمز عبور جدید</h2><form class="dyac-auth-form" data-auth-form="update-password"><label>رمز عبور جدید<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><label>تکرار رمز عبور<input name="confirmPassword" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><button class="dyac-primary" type="submit">ذخیره رمز جدید</button></form><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (state.signedIn) {
      container.innerHTML = '<h2>حساب کاربری</h2><div class="dyac-card dyac-security"><strong>وضعیت ورود: فعال</strong><p>' + escapeHtml(state.email) + '</p><div class="dyac-row"><span>روش ورود</span><b>ایمیل و رمز عبور</b></div><button type="button" class="dyac-primary" data-auth-mode="logout">خروج از حساب</button></div><button type="button" class="dyac-auth-link" data-auth-mode="recovery">تغییر رمز عبور</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (recoveryMode) {
      container.innerHTML = '<h2>بازیابی رمز عبور</h2><p class="dyac-note">لینک بازیابی را از ایمیلت باز کن تا بتوانی رمز جدید تعیین کنی.</p><p class="dyac-auth-status" data-auth-status role="status"></p><button type="button" class="dyac-auth-link" data-auth-mode="login">بازگشت به ورود</button>';
    } else if (view === 'signup') {
      container.innerHTML = '<h2>ساخت حساب کاربری</h2><form class="dyac-auth-form" data-auth-form="signup"><label>نام و نام خانوادگی<input name="fullName" type="text" maxlength="100" autocomplete="name"></label><label>ایمیل<input name="email" type="email" autocomplete="email" required></label><label>رمز عبور<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label><button class="dyac-primary" type="submit">ثبت‌نام</button></form><button type="button" class="dyac-auth-link" data-auth-mode="login">قبلاً حساب ساخته‌ای؟ ورود</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else if (view === 'recover') {
      container.innerHTML = '<h2>بازیابی رمز عبور</h2><form class="dyac-auth-form" data-auth-form="recover"><label>ایمیل حساب<input name="email" type="email" autocomplete="email" required></label><button class="dyac-primary" type="submit">ارسال لینک بازیابی</button></form><button type="button" class="dyac-auth-link" data-auth-mode="login">بازگشت به ورود</button><p class="dyac-auth-status" data-auth-status role="status"></p>';
    } else {
      container.innerHTML = '<h2>ورود به حساب کاربری</h2><form class="dyac-auth-form" data-auth-form="login"><label>ایمیل<input name="email" type="email" autocomplete="email" required></label><label>رمز عبور<input name="password" type="password" minlength="8" maxlength="72" autocomplete="current-password" required></label><button class="dyac-primary" type="submit">ورود</button></form><div class="dyac-auth-actions"><button type="button" class="dyac-auth-link" data-auth-mode="signup">ساخت حساب جدید</button><button type="button" class="dyac-auth-link" data-auth-mode="recover">فراموشی رمز عبور</button></div><p class="dyac-auth-status" data-auth-status role="status"></p>';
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
          var login = await request('login', { email: data.get('email'), password: data.get('password') });
          saveSession(login);
          recoveryMode = false;
          paint(container);
          setStatus(container, 'با موفقیت وارد حساب شدی.', false);
        } else if (action === 'signup') {
          var signup = await request('signup', { email: data.get('email'), password: data.get('password'), fullName: data.get('fullName') });
          if (signup.access_token && signup.refresh_token) {
            saveSession(signup);
            recoveryMode = false;
            paint(container);
            setStatus(container, 'حساب ساخته شد و وارد شدی.', false);
          } else {
            setStatus(container, 'ثبت‌نام انجام شد. برای فعال‌سازی حساب، لینک تأیید را از ایمیلت باز کن.', false);
          }
        } else if (action === 'recover') {
          await request('recover', { email: data.get('email') });
          setStatus(container, 'اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی ارسال می‌شود.', false);
        } else if (action === 'update-password') {
          var password = String(data.get('password') || '');
          if (password !== String(data.get('confirmPassword') || '')) throw new Error('password_mismatch');
          var token = await getAccessToken();
          if (!token) throw new Error('invalid_or_expired_token');
          await request('update-password', { password: password }, token);
          recoveryMode = false;
          clearSession();
          paint(container);
          setStatus(container, 'رمز عبور تغییر کرد. اکنون با رمز جدید وارد شو.', false);
        }
      } catch (error) {
        setStatus(container, error.message === 'password_mismatch' ? 'تکرار رمز عبور با رمز اصلی یکسان نیست.' : messageFor(error.code || error.message), true);
      } finally {
        if (submit && submit.isConnected) submit.disabled = false;
      }
    });
    container.addEventListener('click', async function (event) {
      var mode = event.target.closest('[data-auth-mode]');
      if (!mode) return;
      var next = mode.getAttribute('data-auth-mode');
      if (next === 'logout') {
        try {
          var token = await getAccessToken();
          if (token) await request('logout', {}, token);
          clearSession();
          recoveryMode = false;
        } catch (error) {
          paint(container);
          setStatus(container, 'خروج از حساب در سرور انجام نشد؛ نشست محلی حفظ شد. ' + messageFor(error.code || error.message), true);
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

  if (root.addEventListener) root.addEventListener('storage', function (event) {
    if (event && event.key === STORAGE_KEY) {
      try { session = event.newValue ? JSON.parse(event.newValue) : null; } catch (_) { session = null; }
      publish();
    }
  });
  session = readSession();
  consumeAuthHash();
  root.DigiYarAuth = Object.freeze({
    init: init,
    render: render,
    getState: getState,
    getAccessToken: getAccessToken,
    signOut: async function () {
      var token = await getAccessToken();
      if (token) await request('logout', {}, token);
      clearSession();
      return true;
    }
  });
  if (root.document && root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(window);
