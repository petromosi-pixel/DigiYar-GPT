import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../js/v8-store-catalog.js');
await import('../js/v8-store-search-url.js');
const kb = window.DigiYarStoreBusinessDomains;
const resolver = window.DigiYarStoreSearchUrl;

const ids = kb.ids();
assert.equal(ids.length, 116, 'The canonical catalog includes the 17 newly registered merchants and excludes Daru24');
assert.ok(kb.domainTitles.digital && kb.domainTitles.education && kb.domainTitles.auto_service,
  'The canonical taxonomy must cover product and service domains');
assert.ok(kb.byDomain.education.storeIds.includes('maktabkhooneh'));
assert.ok(kb.byDomain.travel_ticket.storeIds.includes('safarme'));
assert.ok(kb.byDomain.auto_service.storeIds.includes('karnameh'));
assert.ok(kb.byDomain.auto.storeIds.includes('parsghate'));
assert.ok(kb.byDomain.supermarket.storeIds.includes('snappmarket'));
assert.ok(kb.byDomain.food_delivery.storeIds.includes('snappfood'));
assert.ok(kb.byDomain.affiliate_network.storeIds.includes('jooyeshgar'));
assert.ok(kb.byType.general.storeIds.includes('tapsishop'));
assert.equal(kb.catalog.snappshop.homepage, 'https://snappshop.ir/', 'SnappShop must use its current domain');
assert.equal(kb.catalog.hyperstar.homepage, 'https://www.hyperstariran.com/');
assert.equal(kb.catalog.whalemarket.homepage, 'https://www.whalemarket.ir/');
const { readFile } = await import('node:fs/promises');
const hooshyarSource = await readFile(new URL('../js/v8-hooshyar-engine.js', import.meta.url), 'utf8');
const otherStoresSource = await readFile(new URL('../js/v8-ui.js', import.meta.url), 'utf8');
const pickerSource = await readFile(new URL('../js/v8-multi-store-picker.js', import.meta.url), 'utf8');
assert.ok(hooshyarSource.includes("food_delivery:{title:'سفارش غذا و رستوران'"), 'Hooshyar discovery must expose the food-delivery domain');
assert.ok(!pickerSource.includes('!resolver)return false'), 'The multi-store picker must not depend on the optional search URL resolver to render');
for (const [id, file] of Object.entries({
  tapsishop:'تپسی شاپ.webp', parsghate:'پارس قطعه.webp', mashinkhan:'ماشین خان.webp',
  badaneshargh:'بدنه شرق.webp', snappmarket:'اسنپ مارکت.webp', tapsimarket:'تپسی مارکت.webp',
  digikalajet:'دیجی کالا جت.webp', amiran:'امیران.webp', sorena:'سورنا.webp',
  etkala:'اتکالا.webp', etkaline:'اتکالاین.webp', dailymarket:'دیلی مارکت.webp',
  hyperstar:'هایپر استار.webp', whalemarket:'وال مارکت.webp', snappfood:'اسنپ فود.webp',
  tapsifood:'تپسی فود.webp', jooyeshgar:'جویشگر.webp'
})) {
  assert.ok(hooshyarSource.includes(id+':\\''+file+'\\''), `Hooshyar must map the logo for ${id}`);
  assert.ok(otherStoresSource.includes(file), `Other-stores directory must include the logo for ${id}`);
}
assert.ok(kb.byType.general.storeIds.includes('digikala'));
assert.deepEqual(['divar','sheypoor','esam'].filter(id => kb.byType.general.storeIds.includes(id)), [],
  'Resale marketplaces must not be classified as general stores');
assert.deepEqual(['divar','sheypoor','esam'].filter(id => kb.byType.portal.storeIds.includes(id)).sort(), ['divar','esam','sheypoor'],
  'Divar, Sheypoor and Esam must be grouped as resale marketplaces');
assert.equal(kb.byType.portal.subtitle, 'کالاهای نو و دست دوم در همه حوزه‌ها');
assert.ok(kb.byType.specialist.storeIds.includes('meghdadit'));
assert.equal(resolver.hasSearchHandler('meghdadit'), false, 'Meghdad IT stays homepage-only until its search endpoint is reachable');
assert.equal(resolver.hasHandler('shab'), true);
const configured = ids.filter(id => resolver.hasSearchHandler(id));
const fallback = ids.filter(id => resolver.hasHandler(id) && !resolver.hasSearchHandler(id));
const missing = ids.filter(id => !resolver.hasHandler(id));
assert.equal(configured.length + fallback.length + missing.length, ids.length,
  'Every catalog entry must be accounted for by direct-search, homepage fallback, or missing route');
assert.ok(configured.length > 0, 'Known query-specific search handlers must remain available');
assert.equal(missing.length, 0, 'Every catalog store should have a routable official homepage fallback');
assert.ok(fallback.length > 0, 'Fallback routes must remain visible as a separate coverage class');
console.log('V8 catalog taxonomy and route-coverage contract: PASS');
