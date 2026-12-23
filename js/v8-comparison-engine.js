/* =========================================================
   DigiYar V7 — Comparison Engine
   Existing Result Set only. No network, API, resolver or store re-query.
   ========================================================= */
(function(window){
'use strict';
const VERSION='9.0.0-comparison.4';
const MAX_RESULTS=20;
function text(v){return String(v==null?'':v).trim();}
function number(v){const n=Number(v);return Number.isFinite(n)?n:0;}
function clone(v){try{return JSON.parse(JSON.stringify(v));}catch(e){return v;}}
function firstValue(){for(let i=0;i<arguments.length;i++){const v=arguments[i];if(v!==undefined&&v!==null&&text(v)!=='')return v;}return '';}
function normalizeKey(v){return text(v).toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/[\s_-]+/g,' ').trim();}
function displayValue(v){if(v==null||v==='')return '';if(Array.isArray(v))return v.map(displayValue).filter(Boolean).join('، ');if(typeof v==='object'){if(v.value!==undefined)return displayValue(v.value);if(v.name!==undefined)return displayValue(v.name);return '';}return text(v);}
function extractSpecs(product){const sources=[product&&product.attributes,product&&product.specifications,product&&product.specs,product&&product.technicalSpecs,product&&product.features];const out={};sources.forEach(source=>{if(!source||typeof source!=='object'||Array.isArray(source))return;Object.keys(source).forEach(key=>{const value=displayValue(source[key]),normalized=normalizeKey(key);if(normalized&&value&&out[normalized]===undefined)out[normalized]={key:text(key),value:value};});});return out;}
function priceOf(product){const offer=product&&product.bestOffer&&typeof product.bestOffer==='object'?product.bestOffer:null;const offers=product&&Array.isArray(product.offers)?product.offers:[];const candidates=[offer&&offer.priceToman,offer&&offer.price,product&&product.priceToman,product&&product.price];for(let i=0;i<candidates.length;i++){const n=number(candidates[i]);if(n>0)return n;}for(let i=0;i<offers.length;i++){const n=number(offers[i]&&(offers[i].priceToman||offers[i].price));if(n>0)return n;}return 0;}
function storeOf(product){const offer=product&&product.bestOffer&&typeof product.bestOffer==='object'?product.bestOffer:null;return text(firstValue(offer&&offer.storeName,offer&&offer.store,product&&product.storeName,product&&product.store,product&&product.sourceName,product&&product.sourceId,product&&product.source));}
function urlOf(product){const offer=product&&product.bestOffer&&typeof product.bestOffer==='object'?product.bestOffer:null;return text(firstValue(product&&product.comparisonUrl,offer&&offer.comparisonUrl,product&&product.productUrl,offer&&offer.productUrl,product&&product.sourceUrl,product&&product.url,product&&product.affiliateUrl,offer&&offer.affiliateUrl));}
function normalizeProduct(product,index){product=product&&typeof product==='object'?product:{};const price=priceOf(product),scoreCandidate=firstValue(product.matchScore,product.fitScore,product.relevanceScore,product.score),rawScore=scoreCandidate===''?null:number(scoreCandidate);return {index:index,id:text(firstValue(product.id,product.productId,'compare-'+(index+1))),name:text(firstValue(product.name,product.title,product.productName,'محصول بدون نام')),brand:text(firstValue(product.brand,product.brandName)),model:text(firstValue(product.model,product.modelName)),store:storeOf(product),priceToman:price,currency:text(firstValue(product.currency,product.bestOffer&&product.bestOffer.currency,'IRT')),availability:text(firstValue(product.availability,product.bestOffer&&product.bestOffer.availability)),productUrl:urlOf(product),image:text(firstValue(product.image,product.imageUrl)),matchScore:rawScore,rank:number(product.rank)||null,specs:extractSpecs(product),original:product};}
function comparable(results){return Array.isArray(results)?results.filter(x=>x&&typeof x==='object').slice(0,MAX_RESULTS):[];}
function dedupe(products){const seen={};return products.filter(p=>{const key=normalizeKey((p.name||'')+'|'+(p.model||'')+'|'+(p.store||''));if(!key||seen[key])return false;seen[key]=true;return true;});}
function priceComparison(products){const priced=products.filter(p=>p.priceToman>0);if(!priced.length)return {available:false,min:null,max:null,difference:null,cheapestIds:[],mostExpensiveIds:[]};const values=priced.map(p=>p.priceToman),min=Math.min(...values),max=Math.max(...values);return {available:true,min,max,difference:max-min,cheapestIds:priced.filter(p=>p.priceToman===min).map(p=>p.id),mostExpensiveIds:priced.filter(p=>p.priceToman===max).map(p=>p.id)};}
function specificationComparison(products){const keys={};products.forEach(product=>Object.keys(product.specs||{}).forEach(key=>{if(!keys[key])keys[key]={key:product.specs[key].key,values:[]};const value=product.specs[key].value;if(!keys[key].values.some(v=>normalizeKey(v)===normalizeKey(value)))keys[key].values.push(value);}));return Object.keys(keys).map(key=>{const row=keys[key],presentCount=products.filter(p=>!!(p.specs&&p.specs[key]&&p.specs[key].value)).length;return {field:key,label:row.key,comparable:row.values.length>1,valuesByProduct:products.map(p=>({productId:p.id,value:p.specs&&p.specs[key]?p.specs[key].value:''})),presentCount,distinctValueCount:row.values.length};}).filter(row=>row.presentCount>=2);}
function storeComparison(products){const stores={};products.forEach(p=>{const key=normalizeKey(p.store);if(!key)return;if(!stores[key])stores[key]={name:p.store,productIds:[]};stores[key].productIds.push(p.id);});return Object.keys(stores).map(k=>stores[k]);}
function matchComparison(products){const available=products.filter(p=>p.matchScore!==null);return {available:available.length>0,values:products.map(p=>({productId:p.id,score:p.matchScore,rank:p.rank})),note:available.length?'امتیاز تطابق از مجموعه نتایج فعلی خوانده شده و امتیاز جدیدی از داده بیرونی ساخته نشده است.':'در مجموعه نتایج فعلی امتیاز تطابق قابل اتکا وجود ندارد.'};}
function expertReview(products,price,stores,match,specs){
if(products.length<2)return {available:false,items:[]};
const items=[],count=products.length;
items.push('مقایسه شامل '+(count===2?'دو':'سه')+' محصول است و نقد و بررسی زیر فقط بر پایه اطلاعات ثبت‌شده برای همین محصولات انجام می‌شود.');
const priced=products.filter(p=>p.priceToman>0);
if(priced.length>=2){
 const min=Math.min(...priced.map(p=>p.priceToman)),max=Math.max(...priced.map(p=>p.priceToman));
 items.push('قیمت: '+priced.map(p=>p.name+' '+p.priceToman.toLocaleString('fa-IR')+' تومان').join('، ')+'؛ اختلاف بیشینه و کمینه '+(max-min).toLocaleString('fa-IR')+' تومان است.');
 if(price.cheapestIds.length)items.push('از نظر قیمت، محصول یا محصولات کم‌هزینه‌تر در جدول با علامت ✓ مشخص شده‌اند؛ این علامت فقط مقایسه قیمت است و به معنی بهتر بودن محصول نیست.');
}else items.push('قیمت: برای حداقل دو محصول قیمت قابل مقایسه در داده فعلی ثبت نشده است.');
const comparableSpecs=specs.filter(s=>s.comparable);
if(comparableSpecs.length){
 const names=comparableSpecs.slice(0,8).map(s=>s.label);
 items.push('مشخصات کلیدی: '+names.join('، ')+' بین محصولات قابل مقایسه‌اند و هر ویژگی در ردیف اختصاصی خودش روبه‌روی محصولات قرار گرفته است.');
}else items.push('مشخصات کلیدی: داده مشترک و قابل مقایسه کافی در اطلاعات فعلی ثبت نشده است.');
items.push(stores.length>1?'فروشگاه: محصولات از '+stores.length+' فروشگاه یا منبع مختلف در مجموعه نتایج فعلی دیده می‌شوند.':'فروشگاه: محصولات در یک فروشگاه یا منبع ثبت شده‌اند.');
if(match.available){
 const valid=products.filter(p=>p.matchScore!==null),best=Math.max(...valid.map(p=>p.matchScore));
 const names=valid.filter(p=>p.matchScore===best).map(p=>p.name);
 items.push('تطابق با نیاز: بر اساس امتیاز ثبت‌شده در مجموعه نتایج فعلی، بیشترین تطابق به '+names.join('، ')+' تعلق دارد؛ این شاخص کیفیت کلی محصول را اندازه‌گیری نمی‌کند.');
}else items.push('تطابق با نیاز: امتیاز تطابق قابل اتکا در داده فعلی وجود ندارد و امتیاز جدیدی ساخته نشده است.');
items.push('جمع‌بندی: این نقد و بررسی برای مقایسه '+(count===2?'دو':'سه')+' محصول، تفاوت‌های قیمت، مشخصات، فروشگاه و تطابق را کنار هم بیان می‌کند و از اعلام برنده یا امتیاز کیفیت ساختگی خودداری می‌کند.');
return {available:true,items};
}function compare(results,options){const opts=options&&typeof options==='object'?options:{};const source=comparable(results),raw=source.map(normalizeProduct),products=dedupe(raw),price=priceComparison(products),specs=specificationComparison(products),stores=storeComparison(products),match=matchComparison(products),verified=window.DigiYarVerifiedPriceComparison&&typeof window.DigiYarVerifiedPriceComparison.build==='function'?window.DigiYarVerifiedPriceComparison.build(source):{available:false,comparisonCount:0,comparisons:[],meta:{onlyVerifiedSources:true}};return clone({version:VERSION,status:products.length>=2?'comparison_ready':'not_enough_results',count:products.length,products,priceComparison:price,verifiedPriceComparison:verified,specificationComparison:specs,storeComparison:stores,matchComparison:match,expertReview:expertReview(products,price,stores,match,specs),meta:{source:'existing-result-set',networkCalls:0,catalogLookup:false,resolverCall:false,storeQuery:false,deduplicated:true,maxResults:MAX_RESULTS,requestedLimit:opts.limit||null}});}
function toTable(comparison){if(!comparison||!Array.isArray(comparison.products))return [];return comparison.products.map(p=>({id:p.id,name:p.name,brand:p.brand,model:p.model,store:p.store,priceToman:p.priceToman||null,availability:p.availability,matchScore:p.matchScore,productUrl:p.productUrl}));}
const api={version:VERSION,normalizeProduct,compare,build:compare,toTable};window.DigiYarComparisonEngine=api;window.DigiYarV7Comparison=api;
})(window);