import assert from 'node:assert/strict';
import fs from 'node:fs';

const index = fs.readFileSync('index.html', 'utf8');
const install = fs.readFileSync('js/v8-pwa-install.js', 'utf8');
const ui = fs.readFileSync('js/v8-ui.js', 'utf8');
const account = fs.readFileSync('js/v8-account-page.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));

assert.match(index, /js\/v8-pwa-install\.js\?v=1\.0\.0-pwa-install\.1/,
  'The native PWA install controller must be loaded by the app');
assert.match(install, /beforeinstallprompt/, 'The browser install event must be captured');
assert.match(install, /event\.preventDefault\(\)/, 'The browser prompt must be deferred for the in-app button');
assert.match(install, /installEvent\.prompt\(\)/, 'The in-app install button must invoke the real browser prompt');
assert.match(install, /installEvent\.userChoice/, 'The install result must be awaited');
assert.match(install, /appinstalled/, 'Successful installation must be detected');
assert.match(install, /Add to Home Screen|افزودن به صفحهٔ اصلی/, 'Unsupported browsers must receive honest manual instructions');
assert.match(install, /display-mode: standalone/, 'An installed standalone app must not show the install prompt');
assert.match(sw, /js\/v8-pwa-install\.js\?v=1\.0\.0-pwa-install\.1/,
  'The service worker shell must include the current install controller');
assert.equal(manifest.display, 'standalone');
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

const accountScriptVersion = index.match(/js\/v8-account-page\.js\?v=([^"'\\s]+)/)?.[1];
const workerAccountVersion = sw.match(/\.\/js\/v8-account-page\.js\?v=([^"'\\s]+)/)?.[1];
assert.ok(accountScriptVersion, 'The app must declare the current account page script version');
assert.equal(workerAccountVersion, accountScriptVersion,
  'The service-worker precache must not retain an older account page script');
assert.match(account, /open_account/);
assert.match(account, /digiyar:auth-state-changed/);
console.log('OAuth account-page return and cache-version contracts: PASS');
