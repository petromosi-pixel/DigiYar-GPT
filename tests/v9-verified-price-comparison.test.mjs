import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('js/v9-verified-price-comparison.js','utf8');
const context={window:{},URL,Date};
vm.runInNewContext(source,context);
const engine=context.window.DigiYarVerifiedPriceComparison;
assert.ok(engine);
const now=Date.now();
const offer=(id,store,price,model='Galaxy S25',extra={})=>({
 id,productId:id,retailerId:store,verifiedSource:true,brand:'Samsung',model,name:'Samsung '+model,
 priceToman:price,currency:'IRT',availability:'in_stock',
 productUrl:store==='digikala'?'https://www.digikala.com/product/dkp-'+id+'/':store==='snappshop'?'https://snappshop.ir/product/'+id+'/':'https://www.technolife.ir/product/'+id+'/',
 observedAt:new Date(now-60000).toISOString(),...extra
});
const result=engine.build([
 offer('d1','digikala',42000000),
 offer('s1','snappshop',39900000),
 offer('t1','technolife',41000000),
 offer('d2','digikala',1000000,'Galaxy S24'),
 offer('stale','snappshop',30000000,'Galaxy S25',{observedAt:'2020-01-01T00:00:00Z'}),
 offer('oos','technolife',25000000,'Galaxy S25',{availability:'out_of_stock'}),
 offer('unverified','digikala',20000000,'Galaxy S25',{verifiedSource:false}),
 offer('wrong-host','digikala',20000000,'Galaxy S25',{productUrl:'https://evil.example/product/1'})
],{now});
assert.equal(result.comparisonCount,1,'different model, stale, unavailable and unverified offers must not be mixed');
const c=result.comparisons[0];
assert.equal(c.offerCount,3);
assert.equal(c.lowestOffer.priceToman,39900000);
assert.equal(c.highestOffer.priceToman,42000000);
assert.equal(c.potentialSavingsToman,2100000);
assert.equal(c.savingsPercent,5);
assert.equal(c.lowestOffer.store,'اسنپ‌شاپ');
const variant=engine.build([
 offer('a','digikala',42000000,'Galaxy S25',{attributes:{'حافظه داخلی':'256GB','RAM':'12GB'}}),
 offer('b','snappshop',39000000,'Galaxy S25',{attributes:{'حافظه داخلی':'512GB','RAM':'12GB'}})
],{now});
assert.equal(variant.comparisonCount,0,'storage variants must not be compared as identical');
console.log('V9 verified price comparison tests passed.');
