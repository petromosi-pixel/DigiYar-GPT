/* DigiYar PWA installation: keep native install and manual help as separate actions. */
(function () {
  'use strict';

  var promptBox = document.getElementById('installPrompt');
  var installButton = document.getElementById('installBtn');
  var guideToggle = document.getElementById('installGuideToggle');
  var guidePanel = document.getElementById('installGuide');
  var guideText = document.getElementById('installGuideText');
  var statusText = document.getElementById('installPromptStatus');
  if (!promptBox || !installButton || !guideToggle || !guidePanel || promptBox.dataset.pwaBound === 'true') return;
  promptBox.dataset.pwaBound = 'true';

  var deferredPrompt = null;
  var appInstalled = false;
  var displayTimer = null;
  var hideTimer = null;

  function scheduleDisplay() {
    if (displayTimer !== null) window.clearTimeout(displayTimer);
    displayTimer = window.setTimeout(show, 5000);
  }

  function isStandalone() {
    return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true ||
      document.referrer.indexOf('android-app://') === 0;
  }

  function show() {
    if (appInstalled || isStandalone()) return;
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    promptBox.classList.remove('hidden', 'hiding');
    promptBox.setAttribute('aria-hidden', 'false');
    // Commit the hidden starting state before toggling the visible state so CSS transition always runs.
    void promptBox.offsetWidth;
    window.requestAnimationFrame(function () {
      if (!appInstalled && !isStandalone()) promptBox.classList.add('show');
    });
  }

  function hide() {
    if (hideTimer !== null) window.clearTimeout(hideTimer);
    promptBox.classList.remove('show');
    promptBox.classList.add('hiding');
    promptBox.setAttribute('aria-hidden', 'true');
    setGuide(false);
    hideTimer = window.setTimeout(function () {
      promptBox.classList.remove('hiding');
      promptBox.classList.add('hidden');
      hideTimer = null;
    }, 700);
  }

  function setGuide(open) {
    guidePanel.hidden = !open;
    guideToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function getInstallGuide() {
    return 'اگر نصب از طریق دکمه نصب انجام نشد، در مرورگر خود، منو را باز کن؛ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزن و نصب را تأیید کن.';
  }

  function openGuide() {
    if (guideText) guideText.textContent = getInstallGuide();
    setGuide(true);
  }

  if (isStandalone()) {
    hide();
    return;
  }

  if (guideText) guideText.textContent = getInstallGuide();
  var splash = document.getElementById('splashScreen');
  if (document.documentElement.classList.contains('dy-session-resume') || !splash || splash.getAttribute('data-dismissed') === 'true' || splash.classList.contains('splash-hidden')) {
    scheduleDisplay();
  } else {
    window.addEventListener('digiyar:app-ready', scheduleDisplay, { once: true });
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    installButton.disabled = false;
    installButton.textContent = 'نصب دیجی‌یار';
    if (statusText) statusText.textContent = 'نسخهٔ قابل نصب آماده است؛ برای نصب، دکمه را بزن.';
  });

  window.addEventListener('appinstalled', function () {
    appInstalled = true;
    if (displayTimer !== null) window.clearTimeout(displayTimer);
    deferredPrompt = null;
    if (statusText) statusText.textContent = 'دیجی‌یار با موفقیت نصب شد.';
    hide();
  });

  installButton.addEventListener('click', async function () {
    if (!deferredPrompt) {
      if (statusText) statusText.textContent = 'این مرورگر فعلاً پنجرهٔ نصب خودکار را ارائه نکرده است؛ راهنمای نصب را ببین.';
      openGuide();
      return;
    }

    var installEvent = deferredPrompt;
    deferredPrompt = null;
    installButton.disabled = true;
    installButton.textContent = 'در انتظار تأیید…';
    if (statusText) statusText.textContent = 'درخواست نصب به مرورگر ارسال شد؛ پنجرهٔ مرورگر را تأیید کن.';

    try {
      await installEvent.prompt();
      var choice = await installEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        installButton.textContent = 'در حال تکمیل نصب…';
        if (statusText) statusText.textContent = 'درخواست پذیرفته شد؛ تکمیل نصب را در پنجرهٔ مرورگر دنبال کن.';
      } else {
        installButton.disabled = false;
        installButton.textContent = 'نصب دیجی‌یار';
        if (statusText) statusText.textContent = 'درخواست نصب لغو شد. برای نصب دستی، راهنما را باز کن.';
      }
    } catch (error) {
      installButton.disabled = false;
      installButton.textContent = 'نصب دیجی‌یار';
      if (statusText) statusText.textContent = 'مرورگر نتوانست پنجرهٔ نصب را باز کند؛ راهنمای نصب را ببین.';
      openGuide();
    }
  });

  guideToggle.addEventListener('click', function () {
    var shouldOpen = guidePanel.hidden;
    if (shouldOpen) openGuide();
    else setGuide(false);
  });

  if (window.matchMedia) {
    var standaloneQuery = window.matchMedia('(display-mode: standalone)');
    var onDisplayModeChange = function (event) {
      if (event.matches) hide();
    };
    if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', onDisplayModeChange);
    else if (standaloneQuery.addListener) standaloneQuery.addListener(onDisplayModeChange);
  }

  window.addEventListener('pageshow', function () {
    if (isStandalone()) hide();
  });
})();
