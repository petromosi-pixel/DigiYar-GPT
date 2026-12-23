/* DigiYar V9 — strict identity matching and verified offer savings. */
(function(root){
'use strict';
var VERSION='9.0.0-verified-price-comparison.1';
var MAX_AGE_MS=24*60*60*1000;
var RETAILERS={
 digikala:{name:'دیجی‌کالا',hosts:['digikala.com']},
 snappshop:{name:'اسنپ‌شاپ',hosts:['snappshop.ir']},
 technolife:{name:'تکنولایف',hosts:['technolife.ir']}
};
function clean(v){return String(v==null?'':v).replace(/[۰-۹]/g,function(d){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}).replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));}).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim();}
function key(v){return clean(v).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g,'');}
function retailerFor(p){
 var id=clean(p&& (p.retailerId||p.storeId)).toLowerCase();
 if(RETAILERS[id])return {id:id,meta:RETAILERS[id]};
 var host='';try{host=new URL(String(p&&p.productUrl||'')).hostname.toLowerCase().replace(/^www\./,'');}catch(_){}
 var ids=Object.keys(RETAILERS);
 for(var i=0;i<ids.length;i++)if(RETAILERS[ids[i]].hosts.some(function(h){return host===h||host.endsWith('.'+h);}))return {id:ids[i],meta:RETAILERS[ids[i]]};
 return null;
}
function validProductUrl(value,retailer){
 try{var u=new URL(String(value||''));var host=u.hostname.toLowerCase().replace(/^www\./,'');return u.protocol==='https:'&&!u.username&&!u.password&&u.pathname!=='/'&&retailer.meta.hosts.some(function(h){return host===h||host.endsWith('.'+h);})?u.href:null;}catch(_){return null;}
}
function variant(p){
 var src=p&& (p.attributes||p.specifications||p.specs)||{},out=[];
 if(!src||typeof src!=='object'||Array.isArray(src))src={};
 var groups=[
  {id:'storage',re:/storage|حافظهداخلی|ظرفیتحافظه|فضایذخیره/},
  {id:'ram',re:/^ram$|حافظه.*رم|رم/},
  {id:'screen',re:/screensize|اندازهصفحه|سایزصفحه/},\n  {id:'color',re:/color|رنگ/},\n  {id:'processor',re:/processor|cpu|پردازنده/},\n  {id:'gpu',re:/gpu|گرافیک/}
 ];
 groups.forEach(function(g){
  var found='';
  Object.keys(src).some(function(k){if(g.re.test(key(k))){found=key(src[k]);return !!found;}return false;});
  var fromName=clean(p&&p.name);
  if(!found&&g.id==='storage'){var m=fromName.match(/\b(\d{2,4})\s*(?:gb|گیگ(?:ابایت)?)/i);if(m)found=m[1]+'gb';}
  if(!found&&g.id==='ram'){var r=fromName.match(/\b(\d{1,2})\s*(?:gb|گیگ(?:ابایت)?)\s*ram\b/i);if(r)found=r[1]+'gb';}
  if(found)out.push(g.id+':'+found);
 });
 return out.sort().join('|');
}
function normalizeOffer(p,now,maxAge){
 if(!p||typeof p!=='object'||p.verifiedSource!==true)return null;
 var retailer=retailerFor(p);if(!retailer)return null;
 var url=validProductUrl(p.productUrl,retailer);if(!url)return null;
 var brand=key(p.brand),model=key(p.model),name=clean(p.name||p.title);
 if(!brand||!model||!name)return null;
 var price=Number(p.priceToman!=null?p.priceToman:p.price);
 var currency=clean(p.currency).toUpperCase();
 if(currency==='IRR'||currency==='RIAL')price=price/10;
 else if(!['IRT','TOMAN','TOMANS'].includes(currency))return null;
 if(!Number.isFinite(price)||price<=0)return null;
 if(clean(p.availability).toLowerCase()!=='in_stock')return null;
 var timestamp=Date.parse(p.observedAt||p.updatedAt||'');
 if(!Number.isFinite(timestamp)||timestamp>now+300000||now-timestamp>maxAge)return null;
 return {id:clean(p.id||p.productId||retailer.id+':'+model),retailerId:retailer.id,store:retailer.meta.name,name:name,brand:clean(p.brand),model:clean(p.model),identity:brand+'|'+model+'|'+variant(p),variant:variant(p),priceToman:Math.round(price),productUrl:url,observedAt:new Date(timestamp).toISOString()};
}
function build(products,options){
 options=options||{};var now=Number(options.now)||Date.now(),maxAge=Number(options.maxAgeMs)||MAX_AGE_MS,groups=Object.create(null);
 (Array.isArray(products)?products:[]).forEach(function(raw){
  var p=normalizeOffer(raw,now,maxAge);if(!p)return;
  var g=groups[p.identity]||(groups[p.identity]={identity:p.identity,brand:p.brand,model:p.model,variant:p.variant,offers:[]});
  var old=g.offers.find(function(x){return x.retailerId===p.retailerId;});
  if(!old||p.priceToman<old.priceToman||(p.priceToman===old.priceToman&&Date.parse(p.observedAt)>Date.parse(old.observedAt))){
   if(old)g.offers.splice(g.offers.indexOf(old),1);
   g.offers.push(p);
  }
 });
 var comparisons=Object.keys(groups).map(function(id){
  var g=groups[id],offers=g.offers.slice().sort(function(a,b){return a.priceToman-b.priceToman;});
  if(offers.length<2)return null;
  var low=offers[0],high=offers[offers.length-1],saving=high.priceToman-low.priceToman;
  return {identity:g.identity,brand:g.brand,model:g.model,variant:g.variant,offerCount:offers.length,retailerCount:offers.length,lowestOffer:low,highestOffer:high,offers:offers,priceDifferenceToman:saving,potentialSavingsToman:saving,savingsPercent:high.priceToman?Math.round(saving/high.priceToman*10000)/100:0,observedAt:offers.map(function(x){return x.observedAt;}).sort().pop(),basis:'same-brand-model-variant;in-stock;verified-retailer;fresh-price',disclaimer:'اختلاف قیمت بر اساس قیمت ثبت‌شده فروشگاه‌هاست؛ هزینه ارسال، کارمزد و شرایط نهایی خرید محاسبه نشده است.'};
 }).filter(Boolean).sort(function(a,b){return b.potentialSavingsToman-a.potentialSavingsToman;});
 return {version:VERSION,available:comparisons.length>0,comparisonCount:comparisons.length,comparisons:comparisons,meta:{inputCount:Array.isArray(products)?products.length:0,eligibleRetailers:Object.keys(RETAILERS),maxAgeMs:maxAge,onlyVerifiedSources:true,requiresExactBrandModelAndVariant:true}};
}
root.DigiYarVerifiedPriceComparison={version:VERSION,build:build,normalizeOffer:normalizeOffer,retailers:RETAILERS};
if(typeof module!=='undefined'&&module.exports)module.exports=root.DigiYarVerifiedPriceComparison;
})(typeof window!=='undefined'?window:globalThis);
