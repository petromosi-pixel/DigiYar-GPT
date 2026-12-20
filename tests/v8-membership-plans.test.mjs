import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const entitlements=require('../api/_lib/membership-entitlements.js');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../js/v8-membership-plans.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/v8-membership-plans.css',import.meta.url),'utf8');
const catalog=readFileSync(new URL('../js/v8-membership-catalog.js',import.meta.url),'utf8');
const now=Date.parse('2026-11-13T12:00:00.000Z');
test('membership page is a single comparison matrix with feature names on the right',()=>{
 assert.match(html,/v8-membership-matrix/);
 assert.match(html,/مقایسهٔ امکانات اشتراک/);
 assert.match(js,/v8-membership-feature-name/);
 assert.match(html,/data-membership-plan="base"/);
 assert.match(html,/data-membership-plan="professional"/);
 assert.match(html,/data-membership-plan="commercial"/);
 assert.doesNotMatch(html,/data-plan-price/);
 assert.match(html,/v8MembershipCost/);
 for(const id of ['base','professional','commercial'])assert.match(html,new RegExp('>'+({base:'پایه',professional:'حرفه‌ای',commercial:'تجاری'}[id])+'<'));
 assert.doesNotMatch(html,/پیشنهاد محبوب|برای خرید هوشمندتر|سه سطح هوشمندی/);
});
test('subscription duration selector expands and collapses from its own heading',()=>{
 assert.match(html,/انتخاب مدت زمان اشتراک/);
 assert.match(html,/aria-expanded="false"/);
 assert.match(js,/durationToggle&&durationPanel\)durationToggle\.addEventListener\('click'/);
 assert.match(js,/CONFIG\.durations\.map\(function\(item\)/);
 assert.match(js,/data-membership-duration="\x27\+item\.months\+\x27"/);
 assert.match(js,/data-membership-duration="lifetime"/);
});
test('selecting a tier guides the user to the highlighted duration step and total cost',()=>{
 assert.match(js,/function choosePlan\(button\)/);
 assert.match(js,/openDurationStep\(\)/);
 assert.match(js,/durationWrap\.classList\.add\('is-attention'\)/);
 assert.match(js,/scrollIntoView\(\{behavior:'smooth',block:'center'\}\)/);
 assert.match(js,/function updateCost\(\)/);
 assert.match(js,/data-membership-duration="lifetime"/);
 assert.match(css,/dyMembershipGreenPulse/);
});
test('duration pricing keeps the agreed plan prices and discounts',()=>{
 assert.match(js,/window\.DigiYarMembershipCatalog/);
 assert.match(catalog,/professional:\{title:'حرفه‌ای',monthlyPrice:99000/);
 assert.match(catalog,/commercial:\{title:'تجاری',monthlyPrice:159000/);
 for(const [months,discount] of [[1,0],[3,5],[6,12],[9,15],[12,20]])assert.match(catalog,new RegExp(months+':'+discount));
});
test('free early access grants all defined features without marking a paid subscription active',()=>{\n const access=entitlements.resolveEntitlements(null,now);\n assert.equal(access.planId,'commercial');\n assert.equal(access.planLabel,'دسترسی کامل رایگان');\n assert.equal(access.isActive,false);\n assert.equal(access.earlyAccessFree,true);\n for(const id of Object.keys(entitlements.FEATURES))assert.equal(entitlements.canAccess(access,id),true,id);\n});\ntest('paid entitlement validation remains available when early access is explicitly disabled',()=>{
 for(const sub of [null,{plan_id:'professional',status:'pending',starts_at:'2026-11-01T00:00:00Z',ends_at:'2026-12-01T00:00:00Z'},{plan_id:'professional',status:'active',starts_at:'2026-12-01T00:00:00Z',ends_at:'2027-01-01T00:00:00Z'},{plan_id:'professional',status:'active',starts_at:'2026-10-01T00:00:00Z',ends_at:'2026-11-01T00:00:00Z'},{plan_id:'unknown',status:'active',starts_at:'2026-10-01T00:00:00Z',ends_at:'2026-12-01T00:00:00Z'}]){
  const access=entitlements.resolveEntitlements(sub,now);
  assert.equal(access.planId,'base');
  assert.equal(access.isActive,false);
  assert.equal(entitlements.canAccess(access,'semantic_product_search'),false);
 }
});
test('professional and commercial subscription feature sets remain defined for the future paid launch',()=>{
 const professional=entitlements.resolveEntitlements({plan_id:'professional',status:'active',starts_at:'2026-11-01T00:00:00Z',ends_at:'2026-12-01T00:00:00Z'},now);
 assert.equal(entitlements.canAccess(professional,'semantic_product_search'),true);
 assert.equal(entitlements.canAccess(professional,'price_stock_alerts'),false);
 const commercial=entitlements.resolveEntitlements({plan_id:'commercial',status:'active',starts_at:'2026-11-01T00:00:00Z',ends_at:'2026-12-01T00:00:00Z'},now);
 assert.equal(entitlements.canAccess(commercial,'price_stock_alerts'),true);
});
test('API authorization is server-side through the shared cookie/Bearer auth layer and fails closed when Supabase is not configured',()=>{
 const api=readFileSync(new URL('../api/membership/access.js',import.meta.url),'utf8');
 const shared=readFileSync(new URL('../api/_lib/membership-http.js',import.meta.url),'utf8');
 assert.match(api,/getAuthenticatedUser\(req, process\.env, \{ requireServiceKey: false \}\)/);
 assert.match(shared,/auth\/v1\/user/);
 assert.match(api,/Authorization: 'Bearer ' \+ token/);
 assert.match(api,/context\.anonKey/);
 assert.doesNotMatch(api,/SUPABASE_SERVICE_ROLE_KEY/);
 assert.match(api,/membership_backend_unavailable/);
 assert.doesNotMatch(api,/localStorage|user_metadata|paymentEnabled:true/);
});
test('unified card remains responsive and supports dark mode',()=>{
 assert.match(css,/@media\(max-width:380px\)/);
 assert.match(css,/body\.v6-dark \.v8-membership/);
 assert.match(html,/aria-live="polite"/);
});

test('comparison rows are rendered from the shared catalog, not duplicated HTML labels',()=>{
 assert.match(html,/id="v8MembershipFeatureRows"/);
 assert.doesNotMatch(html,/v8-membership-feature-row/);
 assert.match(js,/function renderFeatureMatrix\(\)/);
 assert.match(js,/Object\.keys\(CATALOG\.features\)/);
 assert.match(js,/data-membership-feature-row/);
});


test('free early access is clearly announced and all payment entry points are hidden',()=>{\n assert.match(js,/دسترسی رایگان به امکانات حرفه‌ای و تجاری/);\n assert.match(js,/تا اطلاع ثانوی می‌توانید از امکانات حرفه‌ای و تجاری دیجی‌یار به‌صورت کاملاً رایگان استفاده کنید/);\n assert.match(js,/durationWrap.hidden=true/);\n assert.match(js,/cost.hidden=true/);\n assert.match(js,/earlyAccessFree:true,paymentEnabled:false/);\n assert.match(js,/pricingStatus:'free_early_access'/);\n});\ntest('live pricing API overrides clearly marked catalog display prices',()=>{
 assert.match(js,/loadDynamicPricing/);
 assert.ok(js.includes('/api/billing/pricing'));
 assert.ok(js.includes('CONFIG.pricingReady'));
 assert.match(js,/غیرقابل پرداخت تا اتصال قیمت‌گذاری رسمی/);
 assert.doesNotMatch(js,/199000|499000/);
});

test('membership UI exposes wallet checkout and manual card-transfer submission without auto-activation',()=>{
 assert.match(html,/v8MembershipWalletPanel/);
 assert.match(html,/v8MembershipWalletCheckout/);
 assert.match(html,/v8MembershipCardTransferForm/);
 assert.ok(js.includes('/api/billing/wallet/checkout'));
 assert.ok(js.includes('/api/billing/card-transfer'));
 assert.match(js,/در انتظار بررسی دستی/);
});

test('membership and billing browser requests use same-origin HttpOnly cookies, not bearer tokens',()=>{
 assert.match(js,/getState\(\)\.signedIn===true/);
 assert.match(js,/credentials:'same-origin'/);
 assert.doesNotMatch(js,/Authorization:\s*['"]Bearer/);
 assert.doesNotMatch(js,/getAccessToken\(\)/);
});

test('display-only catalog prices and durations remain visible when live pricing is unavailable, without enabling payment',()=>{
 assert.match(js,/Catalog prices are display-only/);
 assert.match(js,/CATALOG\.discounts/);
 assert.match(js,/غیرقابل پرداخت تا اتصال قیمت‌گذاری رسمی/);
 assert.match(js,/paymentTrigger\.textContent='پرداخت '\+money\(demoTotal\)/);
});
test('card transfer instructions can be shown to an authenticated user without service-role access, but submission stays disabled until pricing is configured',()=>{
 const shared=readFileSync(new URL('../api/_lib/membership-http.js',import.meta.url),'utf8');
 const billing=readFileSync(new URL('../api/_lib/billing-handlers.js',import.meta.url),'utf8');
 assert.match(shared,/options\.requireServiceKey !== false/);
 assert.match(billing,/requireServiceKey: false/);
 assert.match(billing,/submissionEnabled: configured && pricingReady/);
 assert.match(js,/if\(cardTransferForm\)cardTransferForm\.hidden=!data\.submissionEnabled/);
});

test('membership page keeps quota usage visible without a separate discount preview',()=>{
 assert.match(html,/id="v8MembershipQuotaSummary"/);
 assert.doesNotMatch(html,/v8MembershipPricingOverview/);
 assert.match(js,/function renderQuotaSummary\(quota,allowed\)/);
 assert.doesNotMatch(js,/renderPricingOverview|pricingOverview/);
 assert.match(js,/سهمیه جست‌وجوی پایه/);
 assert.match(css,/v8-membership-quota-meters/);
});
test('each Hooshyar quota response opens one unified usage and upgrade popup',()=>{
 assert.match(js,/function quotaPopupMarkup\(detail\)/);
 assert.match(js,/function showQuotaPopup\(detail\)/);
 assert.match(js,/renderQuotaSummary\(detail\.quota,detail\.quotaAllowed\);\s*showQuotaPopup\(detail\)/);
 assert.match(js,/if\(!detail\)return;[\s\S]*?document\.body\.insertAdjacentHTML/);
 assert.match(js,/جزئیات سهمیه از سرور دریافت نشد/);
 assert.match(js,/dailyRemaining/);
 assert.match(js,/monthlyRemaining/);
 assert.match(js,/dy-quota-popup-plans/);
 assert.match(js,/مشاهده و ارتقای حساب کاربری/);
 assert.match(js,/حرفه‌ای/);
 assert.match(js,/تجاری/);
 assert.doesNotMatch(js,/function showPromo|function schedulePromo|lastQuotaPopupAt<12000/);
 assert.match(js,/data-membership-popup-close/);
 assert.match(css,/dy-quota-popup-stats/);
 assert.match(css,/dy-quota-popup-upgrade/);
});

test('display-only total is moved into the centered blue amount control with a single payment notice',()=>{
 assert.match(js,/paymentTrigger\.textContent='پرداخت '\+money\(demoTotal\)/);
 assert.match(js,/costDetail\.textContent='غیرقابل پرداخت تا اتصال قیمت‌گذاری رسمی'/);
 assert.match(js,/paymentTrigger\.textContent='پرداخت '\+amount/);
 assert.match(css,/v8-membership-pay-trigger\{[^}]*width:fit-content;min-width:min\(220px,100%\);[^}]*margin:0 auto/);
});

test('membership comparison follows the authenticated active tier and shows only current or higher plans',()=>{
 assert.ok(js.includes('function applyMembershipPlanView(planId)'));
 assert.ok(js.includes('digiyar:membership-access-updated'));
 assert.ok(js.includes('DigiYarMembershipAccess.refresh()'));
 assert.ok(js.includes('data-membership-column'));
 assert.ok(html.includes('data-membership-column="base"'));
 assert.ok(html.includes('data-membership-column="professional"'));
 assert.ok(html.includes('data-membership-column="commercial"'));
 assert.ok(css.includes('data-active-plan="professional"'));
 assert.ok(css.includes('data-active-plan="commercial"'));
});
