/* DigiYar PWA installation: use the browser's real install prompt when available. */
(function () {
  'use strict';
  var promptBox = document.getElementById('installPrompt');
  var installButton = document.getElementById('installBtn');
  var closeButton = document.getElementById('installDismiss');
  if (!promptBox || !installButton || promptBox.dataset.pwaBound === 'true') return;
  promptBox.dataset.pwaBound = 'true';

  var deferredPrompt = null;
  var manualMode = false;
  var appInstalled = false;
  var fallbackTimer = null;
  var originalDescription = 'دستیار خرید هوشمندت همیشه در دسترس تو';

  function isStandalone() {
    return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true ||
      document.referrer.indexOf('android-app://') === 0;
  }
  function show() {
    promptBox.classList.remove('hidden', 'hiding');
    promptBox.classList.add('show');
    promptBox.setAttribute('aria-hidden', 'false');
  }
  function hide() {
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    promptBox.classList.remove('show');
    promptBox.classList.add('hiding');
    promptBox.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () {
      if (promptBox.getAttribute('aria-hidden') === 'true') {
        promptBox.classList.add('hidden');
        promptBox.classList.remove('hiding');
      }
    }, 750);
  }
  function description() {
    return promptBox.querySelector('.install-prompt-content span');
  }
  function showManualGuide() {
    manualMode = true;
    var text = description();
    var ua = String(navigator.userAgent || '');
    if (text) {
      if (/iPad|iPhone|iPod/i.test(ua)) {
        text.textContent = 'در Safari دکمهٔ اشتراک‌گذاری و سپس «افزودن به صفحهٔ اصلی» را انتخاب کن.';
      } else if (/Android/i.test(ua)) {
        text.textContent = 'در منوی سه‌نقطهٔ Chrome گزینهٔ «Install app» یا «افزودن به صفحهٔ اصلی» را بزن.';
      } else {
        text.textContent = 'از منوی مرورگر گزینهٔ «Install app» یا «Add to Home Screen» را انتخاب کن.';
      }
    }
    installButton.textContent = 'راهنمای نصب';
    show();
  }

  if (isStandalone()) {
    hide();
    return;
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    manualMode = false;
    installButton.disabled = false;
    installButton.textContent = 'نصب';
    var text = description();
    if (text) text.textContent = originalDescription;
    show();
  });

  window.addEventListener('appinstalled', function () {
    appInstalled = true;
    deferredPrompt = null;
    hide();
  });

  installButton.addEventListener('click', async function () {
    if (manualMode || !deferredPrompt) {
      showManualGuide();
      return;
    }
    var installEvent = deferredPrompt;
    deferredPrompt = null;
    installButton.disabled = true;
    installButton.textContent = 'در حال نصب…';
    var text = description();
    if (text) text.textContent = 'درخواست نصب به مرورگر ارسال شد؛ پنجرهٔ تأیید را کامل کن.';
    try {
      await installEvent.prompt();
      var choice = await installEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        if (text) text.textContent = 'درخواست پذیرفته شد؛ در حال تکمیل نصب دیجی‌یار…';
        window.setTimeout(function () {
          if (!appInstalled && !isStandalone()) {
            installButton.disabled = false;
            showManualGuide();
          }
        }, 2500);
      } else {
        installButton.disabled = false;
        if (text) text.textContent = 'نصب لغو شد. برای راهنمای نصب دستی، دکمه را لمس کن.';
        manualMode = true;
        installButton.textContent = 'راهنمای نصب';
      }
    } catch (error) {
      installButton.disabled = false;
      manualMode = true;
      if (text) text.textContent = 'مرورگر نتوانست پنجرهٔ نصب را باز کند؛ راهنمای نصب را ببین.';
      installButton.textContent = 'راهنمای نصب';
    }
  });

  if (closeButton) closeButton.addEventListener('click', hide);

  fallbackTimer = window.setTimeout(function () {
    if (!deferredPrompt && !appInstalled && !isStandalone()) showManualGuide();
  }, 3500);
})();