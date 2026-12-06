/* DigiYar V9 — headless Hooshyar search coordinator.
   The authenticated quota gateway runs before local/partner results are produced. */
(function(root){
'use strict';
var VERSION='9.2.0-hooshyar-headless.3';
var state={query:'',normalizedQuery:'',concepts:[],task:'idle',stores:[],products:[],quotaAllowed:null,quota:null,quotaError:null,updatedAt:null};
function clean(v){return String(v==null?'':v).replace(/\s+/g,' ').trim();}
function norm(v){return clean(v).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\u200c]/g,' ').toLowerCase();}
function classify(q){
 q=norm(q);
 if(/پیگیری قیمت|شکارچی قیمت|قیمت هدف|ارزان شد/.test(q))return'price_tracking';
 if(/کدوم.*بهتر|کدام.*بهتر|چی بخرم|چه.*بخرم|ارزش خرید/.test(q))return'buying_advice';
 if(/خرید|بخر|می.?خوام|دنبال|نیاز دارم|قیمت|محصول|کالا|مقایسه/.test(q))return'shopping_search';
 return'shopping_search';
}
function storesFor(ids,q){
 var catalog=root.DigiYarStoreBusinessDomains&&root.DigiYarStoreBusinessDomains.catalog||{};
 var resolver=root.DigiYarStoreSearchUrl;
 return(ids||[]).slice(0,12).map(function(id){
  var store=catalog[id]||{},url='';
  try{url=resolver&&resolver.resolve?resolver.resolve(id,q):'';}catch(_){}
  return{id:id,name:store.name||id,url:url||store.homepage||''};
 });
}
function snapshot(){return JSON.parse(JSON.stringify(state));}
function publish(){try{root.dispatchEvent(new CustomEvent('digiyar:v9-assistant-results',{detail:snapshot()}));}catch(_){}}
async function handleSearch(query,context){
 var q=clean(query);if(!q)return null;
 var dictionary=root.DigiYarPersianDictionary,matches=dictionary&&typeof dictionary.resolve==='function'?dictionary.resolve(q):[];
 state={query:q,normalizedQuery:dictionary&&typeof dictionary.expand==='function'?dictionary.expand(q):q,concepts:matches.map(function(entry){return{id:entry.id,canonical:entry.canonical};}),task:classify(q),stores:storesFor(context&&context.storeIds||[],q),products:[],quotaAllowed:null,quota:null,quotaError:null,updatedAt:null};

 /* Consume quota first. Fail closed: no local product results are emitted if the
    authenticated quota boundary is unavailable or rejects the request. */
 try{
  var apiOrigin=root.location&&/\.vercel\.app$/.test(root.location.hostname)?root.location.origin:'https://digi-yar-core.vercel.app';
  var feedResponse=await root.fetch(apiOrigin+'/api/comparison/products',{
   method:'POST',credentials:'same-origin',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({query:q,limit:8})
  });
  var feed=await feedResponse.json().catch(function(){return{};});
  if(!feedResponse.ok||feed.allowed!==true){
   state.quotaAllowed=false;
   state.quota=feed.quota||null;
   state.quotaError=feed.error||(!feedResponse.ok?'quota_backend_unavailable':'quota_not_confirmed');
   state.stores=[];
   state.updatedAt=new Date().toISOString();
   publish();
   return snapshot();
  }
  state.quotaAllowed=true;
  state.quota=feed.quota||null;
  state.providerFeed=Array.isArray(feed.sources)?feed.sources:[];
  state.products=Array.isArray(feed.products)?feed.products:[];
 }catch(error){
  state.quotaAllowed=false;
  state.quotaError='quota_backend_unavailable';
  state.stores=[];
  state.updatedAt=new Date().toISOString();
  publish();
  return snapshot();
 }

 var producer=root.DigiYarV7ProductResultProducer;
 if(producer&&typeof producer.produce==='function'){
  try{state.products=await producer.produce(q,{limit:8}).then(function(local){return (Array.isArray(local)?local:[]).concat(state.products);});}
  catch(error){console.warn('[Hooshyar] local product search failed',error);}
 }
 state.updatedAt=new Date().toISOString();
 publish();
 return snapshot();
}
function clear(){
 state={query:'',normalizedQuery:'',concepts:[],task:'idle',stores:[],products:[],quotaAllowed:null,quota:null,quotaError:null,updatedAt:null};
 try{root.dispatchEvent(new CustomEvent('digiyar:v9-assistant-cleared',{detail:snapshot()}));}catch(_){}
 return snapshot();
}
root.DigiYarHooshyarAssistant={version:VERSION,classify:classify,handleSearch:handleSearch,getState:snapshot,clear:clear};
root.addEventListener('digiyar:v7-hooshyar-cleared',clear);
})(typeof window!=='undefined'?window:globalThis);
