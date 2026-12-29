import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = fs.readFileSync('index.html', 'utf8');
const install = fs.readFileSync('js/v8-pwa-install.js', 'utf8');
const ui = fs.readFileSync('js/v8-ui.js', 'utf8');
const account = fs.readFileSync('js/v8-account-page.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const splash = fs.readFileSync('js/v8-splash.js', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const css = fs.readFileSync('css/v8-pwa-install.css', 'utf8');

assert.ok(index.includes('js/v8-pwa-install.js?v=1.0.0-pwa-install.5'),
  'The native PWA install controller must be loaded by the app');
assert.match(index, /id="installGuideToggle"/, 'The install guide must have a separate control');
assert.match(index, /id="installGuide" class="install-guide" hidden/, 'The install guide must open as a collapsible panel');
assert.match(index, /دیجی‌یار رو نصب کن[\s\S]*نصب/, 'The install prompt must show the requested title and install action');
assert.ok(index.indexOf('install-prompt-icon') < index.indexOf('دیجی‌یار رو نصب کن') && index.indexOf('دیجی‌یار رو نصب کن') < index.indexOf('id="installBtn"') && index.indexOf('id="installBtn"') < index.indexOf('راهنمای نصب ›'), 'Install prompt elements must follow the requested order');
assert.ok(install.includes('setTimeout(show, 5000)'), 'Install prompt must appear five seconds after app entry');
assert.ok(install.includes('void promptBox.offsetWidth;'), 'The hidden starting layout must be committed before the entrance transition');
assert.ok(index.includes('id="installBtn" class="install-prompt-button" type="button">نصب دیجی‌یار</button>'), 'The install action must be labeled نصب دیجی‌یار');
assert.ok(install.includes("installButton.textContent = 'نصب دیجی‌یار';"), 'The native install button must retain the requested label after browser responses');
assert.ok(splash.includes("window.dispatchEvent(new CustomEvent('digiyar:app-ready'))"), 'Splash dismissal must signal app entry');
assert.match(install, /beforeinstallprompt/, 'The browser install event must be captured');
assert.ok(install.includes('event.preventDefault()'), 'The browser prompt must be deferred for the in-app button');
assert.ok(install.includes('installEvent.prompt()'), 'The in-app install button must invoke the real browser prompt');
assert.ok(install.includes("promptBox.classList.add('hiding')") && install.includes('window.requestAnimationFrame'), 'The install prompt must animate smoothly in and out');
assert.ok(css.includes('var(--dy-surface') && css.includes('var(--dy-text') && css.includes('var(--dy-border'), 'The install bar must follow the selected global theme');
assert.ok(install.includes('installEvent.userChoice'), 'The install result must be awaited');
assert.match(install, /appinstalled/, 'Successful installation must be detected');
assert.ok(install.includes('اگر نصب از طریق دکمه نصب انجام نشد، در مرورگر خود، منو را باز کن؛ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزن و نصب را تأیید کن.'), 'The manual guide must use the exact requested instruction');
assert.match(install, /display-mode: standalone/, 'An installed standalone app must not show the install prompt');
assert.ok(!install.includes('fallbackTimer') && install.includes('setTimeout(show, 5000)'), 'The prompt must use only the intentional five-second post-entry delay');
assert.ok(install.includes('guideToggle.addEventListener'), 'The guide action must toggle its own collapsible panel');
assert.ok(install.includes('if (!deferredPrompt)'), 'Manual guidance must not be mistaken for a native install prompt');
assert.ok(sw.includes('v8-pwa-install.js?v=1.0.0-pwa-install.5'),
  'The service worker shell must include the current install controller');
assert.ok(sw.includes('v8-pwa-install.css?v=1.0.0-pwa-install.3'),
  'The service worker shell must include the unified install bar styles');
assert.ok(sw.includes('shell.143'), 'The service worker cache must be refreshed for the new install UI');
assert.equal(manifest.display, 'standalone');
assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'), 'Chrome installability requires a 192x192 app icon');
assert.ok(manifest.icons.some(icon => icon.sizes === '256x256'));
assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));

assert.match(ui, /digiyar-account-profile-v1:'\+id/,
  'The navigation avatar must read the signed-in user-scoped profile');
assert.match(ui, /url\.protocol==='https:'/,
  'The navigation avatar must accept a secure server-hosted image URL');
assert.match(ui, /window\.syncFooterAccountAvatar=syncFooterAccountAvatar/,
  'Avatar synchronization must be exposed to auth and account flows');
assert.match(ui, /digiyar:auth-state-changed/,
  'The navigation avatar must refresh after auth-state changes');
assert.match(account, /if\(typeof window\.syncFooterAccountAvatar==='function'\)window\.syncFooterAccountAvatar\(\)/,
  'Server profile hydration must refresh the navigation avatar');

console.log('PWA install flow and account navigation avatar contracts: PASS');

assert.match(index, /dy-app-session-active/,
  'Returning to an existing tab must reuse the current app session instead of replaying the splash');
assert.ok(index.includes('dy-session-resume #splashScreen{display:none!important}'),
  'The splash must stay hidden when resuming an existing tab');
assert.ok(!sw.includes('skipWaiting('),
  'A new service worker must wait until the current app session is closed');
assert.ok(!sw.includes('clients.claim('),
  'A new service worker must not take over a running app session');
console.log('Resume-without-restart lifecycle contracts: PASS');

const indexAuthVersion = index.match(/js\/v9-auth\.js\?v=([^"'\s]+)/)?.[1];
const workerAuthVersion = sw.match(/\.\/js\/v9-auth\.js\?v=([^"'\s]+)/)?.[1];
assert.ok(indexAuthVersion, 'The app shell must declare the current auth script version');
assert.equal(workerAuthVersion, indexAuthVersion,
  'The service-worker precache must not retain an older OAuth script than the app HTML');
console.log('Auth script cache-version consistency: PASS');
