import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../js/v8-store-catalog.js');
await import('../js/v8-store-search-url.js');

const kb = window.DigiYarStoreBusinessDomains;
const resolver = window.DigiYarStoreSearchUrl;
assert.ok(kb && kb.catalog, 'The unified merchant catalog must load');
assert.ok(resolver && typeof resolver.resolve === 'function', 'The active URL resolver must load');
assert.ok(kb.catalog.meghdadit.domains.includes('digital'));
assert.ok(kb.catalog.meghdadit.domains.includes('accessories'));
assert.ok(kb.catalog.meghdadit.products.some(x => /لوازم جانبی دیجیتال/.test(x)),
  'Meghdad IT must be represented in the digital-accessories inventory');

for (const id of ["tapsishop","parsghate","mashinkhan","badaneshargh","snappmarket","tapsimarket","digikalajet","amiran","sorena","etkala","etkaline","dailymarket","hyperstar","whalemarket","snappfood","tapsifood","jooyeshgar"]) {
  assert.equal(resolver.hasHandler(id), true, `New merchant must have a safe canonical route: ${id}`);
  assert.equal(resolver.resolveRoute(id, 'نمونه کالا').kind, 'homepage_fallback');
}
const digikala = resolver.resolve('digikala', 'گوشی موبایل');
assert.match(digikala, /^https:\/\/www\.digikala\.com\/search\/\?q=/);
assert.match(decodeURIComponent(digikala), /گوشی موبایل/);
const descriptive = resolver.resolve('digikala', 'دنبال دستگاه تصفیه هوای مناسب اتاق خواب هستم');
assert.match(decodeURIComponent(descriptive), /اتاق خواب/);
assert.match(decodeURIComponent(descriptive), /مناسب/);
const descriptiveTorob = resolver.resolve('torob', 'کیف اداری برای محل کارم می‌خوام');
assert.match(decodeURIComponent(descriptiveTorob), /محل کارم/);
const basalamAccessories = resolver.resolve('basalam', 'لوازم جانبی موبایل');
assert.match(decodeURIComponent(basalamAccessories), /لوازم جانبی موبایل/);
const basalamSamsung = resolver.resolve('basalam', 'لوازم جانبی گوشی سامسونگ');
assert.match(decodeURIComponent(basalamSamsung), /سامسونگ/);
assert.equal(resolver.resolveRoute('meghdadit','لوازم جانبی دیجیتال').kind,'homepage_fallback');
assert.equal(resolver.resolveSearchRoute('meghdadit','لوازم جانبی دیجیتال'),null);
assert.equal(resolver.resolveRoute('dayan', 'کیف اداری').kind, 'homepage_fallback',
  'Dayan must use its canonical homepage until a verified product-search route exists');
assert.equal(resolver.resolveRoute('memarket', 'تصفیه هوا').kind, 'homepage_fallback',
  'MiMarket must use its canonical homepage until a verified product-search route exists');
assert.equal(new URL(resolver.resolveRoute('memarket', 'تصفیه هوا').url).hostname, 'memarket24.ir');
assert.equal(new URL(resolver.resolveRoute('dayan', 'کیف اداری').url).hostname, 'dayanshop.com');
assert.equal(resolver.hasSearchHandler('dayan'), false, 'Do not invent a Dayan product-search route');
assert.equal(resolver.hasSearchHandler('memarket'), false, 'Do not invent a MiMarket product-search route');
assert.equal(resolver.resolveRoute('iranmiz', 'میز اداری').kind, 'homepage_fallback',
  'Relevant specialist stores without a direct search route must remain visible via their canonical homepage');
const modiseh = resolver.resolve('modiseh', 'کیف اداری');
assert.ok(modiseh.startsWith('https://www.modiseh.com/catalogsearch/result/?q='));
assert.match(decodeURIComponent(modiseh), /کیف اداری/);
const solokala = resolver.resolve('solokala', 'ضد آفتاب برای پوست خشک');
assert.ok(solokala.startsWith('https://solokala.com/?s='));
assert.match(solokala, /post_type=product/);
assert.match(decodeURIComponent(solokala), /ضد آفتاب برای پوست خشک/);
assert.equal(resolver.hasHandler('meghdadit'), true);
assert.equal(resolver.hasSearchHandler('meghdadit'), false);
assert.equal(resolver.hasHandler('iranmiz'), true);
assert.equal(resolver.hasSearchHandler('iranmiz'), false);

assert.equal(typeof resolver.resolveSearchRoute,'function','Resolver must expose a verified-search-only API');
assert.ok(resolver.resolveSearchRoute('digikala','نمکدان سرامیکی'),'General marketplace must expose a verified direct search');
assert.equal(resolver.resolveSearchRoute('dayan','کیف اداری'),null,'Homepage fallback must never qualify as product search');
assert.equal(resolver.resolveSearchRoute('memarket','تصفیه هوا'),null,'Homepage fallback must never qualify as product search');
assert.equal(resolver.resolveSearchRoute('snappshop','تصفیه هوا'),null,'SnappShop must remain hidden until its search host is verified');
assert.equal(new URL(resolver.resolveRoute('snappshop','تصفیه هوا').url).hostname,'snappshop.ir', 'SnappShop entry links must use the official snappshop.ir domain');
assert.equal(new URL(kb.catalog.snappshop.homepage).hostname,'snappshop.ir', 'SnappShop catalog homepage must use the official snappshop.ir domain');
assert.equal(resolver.resolveSearchRoute('meghdadit','لوازم جانبی دیجیتال'),null,'Meghdad IT must remain hidden until its search route is reachable');
assert.equal(resolver.resolveSearchRoute('iranmiz','میز اداری'),null,'A relevant merchant without a verified query URL must not qualify');

const audited = resolver.auditRoutes('نمونه کالا');
assert.equal(audited.invalidCount, 0, `Merchant route audit found invalid routes: ${JSON.stringify(audited.invalid)}`);
assert.equal(audited.validCount, audited.total, 'Every catalog merchant must have a validated direct-search or canonical-homepage route');
const digikalaRoute = resolver.resolveRoute('digikala', 'گوشی موبایل');
assert.equal(resolver.validateRoute('digikala', digikalaRoute, 'گوشی موبایل').valid, true);
assert.equal(resolver.validateRoute('digikala', { ...digikalaRoute, url: 'http://example.com/?q=test' }, 'گوشی موبایل').valid, false, 'Non-HTTPS external destinations must be rejected');
for (const id of kb.ids()) {
  const route = resolver.resolveRoute(id, 'نمونه کالا');
  assert.ok(route && /^https:\/\//.test(route.url), `Every catalog store must have a safe route: ${id}`);
  assert.ok(['search', 'homepage_fallback'].includes(route.kind), `Route kind must be explicit: ${id}`);
  assert.equal(resolver.hasHandler(id), true, `Every catalog store must be routable: ${id}`);
}

const { readFile } = await import('node:fs/promises');
const hooshyarSource = await readFile(new URL('../js/v8-hooshyar-engine.js', import.meta.url), 'utf8');
const otherStoresSource = await readFile(new URL('../js/v8-ui.js', import.meta.url), 'utf8');
for (const [id, file] of Object.entries({"tapsishop":"تپسی شاپ.webp","parsghate":"پارس قطعه.webp","mashinkhan":"ماشین خان.webp","badaneshargh":"بدنه شرق.webp","snappmarket":"اسنپ مارکت.webp","tapsimarket":"تپسی مارکت.webp","digikalajet":"دیجی کالا جت.webp","amiran":"امیران.webp","sorena":"سورنا.webp","etkala":"اتکالا.webp","etkaline":"اتکالاین.webp","dailymarket":"دیلی مارکت.webp","hyperstar":"هایپر استار.webp","whalemarket":"وال مارکت.webp","snappfood":"اسنپ فود.webp","tapsifood":"تپسی فود.webp","jooyeshgar":"جویشگر.webp"})) {
  assert.ok(hooshyarSource.includes(id+":'"+file+"'"), `Hooshyar must map the logo for ${id}`);
  assert.ok(otherStoresSource.includes("'"+file+"'"), `Store directory must include the logo for ${id}`);
}

console.log('V8 active search resolver contract: PASS');
