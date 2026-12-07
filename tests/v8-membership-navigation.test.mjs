import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const menu=readFileSync(new URL('../js/v8-menu-page.js',import.meta.url),'utf8');
const js=readFileSync(new URL('../js/v8-membership-plans.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/v8-membership-plans.css',import.meta.url),'utf8');
const homeCss=readFileSync(new URL('../css/v8-home-concept.css',import.meta.url),'utf8');
test('membership is hosted on a separate page, not in the home flow',()=>{
 assert.match(html,/<section id="dyMembershipPage"[^>]*hidden/);
 assert.match(html,/<header class="dy-membership-page-head">[\s\S]*?ارتقای حساب کاربری/);
 assert.ok(html.indexOf('id="dyMembershipPage"')<html.indexOf('id="v7DealsHost"'));
});
test('membership entry is above price hunter in hamburger menu',()=>{
 const entry=menu.indexOf('data-page="membership"'),price=menu.indexOf('data-page="pricewatch"');
 assert.ok(entry>=0&&price>entry);
 assert.match(menu,/key==='membership'[\s\S]*?DigiYarMembershipOpen/);
});
test('unified quota popup listens to the V9 assistant quota event and has no separate results promotion',()=>{
 assert.match(js,/digiyar:v9-assistant-results/);
 assert.match(js,/detail&&detail\.query/);
 assert.doesNotMatch(js,/if\(!detail\|\|!detail\.quota\)return/);
 assert.doesNotMatch(js,/digiyar:hooshyar-results-ready|digiyar:v7-product-results-ready|digiyar:v7-product-results|hasResultData|schedulePromo|showPromo/);
 assert.match(js,/setTimeout\(dismissQuotaPopup,10000\)/);
 assert.match(js,/data-membership-popup-close/);
 assert.match(js,/data-open-membership/);
});
test('membership menu entry cycles through five colors and popup is centered',()=>{
 assert.match(menu,/dym-membership-item[\s\S]*?dymMembershipColorFlow/);
 assert.match(css,/\.dy-membership-popup-backdrop\{position:fixed;inset:0;z-index:9998/);
 assert.match(css,/dyMembershipPopupIn/);
});
test('live pricing is required and payment stays disabled until server configuration',()=>{
 assert.match(js,/paymentEnabled:false/);
 assert.match(js,/pricingStatus:'unconfigured'/);
 assert.match(js,/loadDynamicPricing/);
 assert.ok(js.includes('/api/billing/pricing'));
 assert.doesNotMatch(js,/199000|499000/);
});

test('quota popup rises from behind the bottom navigation and exits in reverse after ten seconds',()=>{
 assert.match(homeCss,/\.v8-bottom-nav\{position:fixed;z-index:10000/);
 assert.match(css,/\.dy-membership-popup-backdrop\{[^}]*z-index:9998/);
 assert.match(css,/dyQuotaPopupRise/);
 assert.match(css,/dyQuotaPopupSink/);
 assert.match(js,/setTimeout\(dismissQuotaPopup,10000\)/);
 assert.match(js,/popup\.classList\.add\('is-leaving'\)/);
});
test('quota popup content follows the active subscription plan',()=>{
 assert.match(js,/quota\.planId\|\|detail\.planId\|\|'base'/);
 assert.match(js,/plan==='commercial'\?'commercial':plan==='professional'\?'professional':'base'/);
 assert.match(js,/حساب تجاری شما فعال است/);
 assert.match(js,/امکانات تجاری دیجی‌یار/);
});

test('quota popup handler cannot fail on an undeclared timestamp variable',()=>{
 assert.doesNotMatch(js,/lastQuotaPopupAt/);
 assert.match(js,/function showQuotaPopup[\s\S]*?insertAdjacentHTML/);
});

test('quota popup is compact, centered and uses animated menu membership gradient action',()=>{
 assert.doesNotMatch(js,/dy-membership-popup-icon|وضعیت استفاده از جست‌وجو/);
 assert.ok(js.includes('گزارش مصرف جست‌وجو'));
 assert.ok(js.includes('تجربه‌ای کامل‌تر با ارتقای حساب'));
 assert.doesNotMatch(js,/با ارتقا، محدودیت سهمیه/);
 assert.doesNotMatch(js,/مشاهده و ارتقای حساب کاربری[^<]*‹/);
 assert.match(js,/dy-quota-popup-stats[\s\S]*?style="width:'\+dailyPercent/);
 assert.match(css,/dy-quota-popup-stats i em/);
 assert.ok(css.includes('.dy-quota-popup-stats>div{display:flex;align-items:center;justify-content:center'));
 assert.match(css,/animation:dymMembershipColorFlow 13s ease-in-out infinite/);
 assert.match(css,/dy-quota-popup-upgrade\{[^}]*text-align:center/);
 assert.match(css,/dy-quota-popup-plans>span\{[^}]*text-align:center/);
 assert.match(css,/dy-quota-popup-action\{width:100%/);
 assert.match(css,/linear-gradient\(110deg,#1769d2,#7047d8,#d83f91,#e58a25,#079b91,#1769d2\)/);
 assert.match(css,/padding:12px 15px calc\(84px/);
});
