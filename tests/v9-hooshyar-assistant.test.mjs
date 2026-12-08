import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadAssistant({quotaResponse,producer}){
 const events=[],listeners={},order=[];
 const window={
  addEventListener(name,fn){listeners[name]=fn;},
  dispatchEvent(event){events.push(event);},
  location:{hostname:'digi-yar-core.vercel.app',origin:'https://digi-yar-core.vercel.app'},
  fetch:async(url,options)=>{order.push('quota');assert.match(String(url),/api\/comparison\/products$/);assert.equal(options.credentials,'same-origin');return{ok:quotaResponse.status<400,status:quotaResponse.status,json:async()=>quotaResponse.body};},
  DigiYarStoreBusinessDomains:{catalog:{digikala:{name:'دیجی‌کالا',homepage:'https://digikala.com'}}},
  DigiYarStoreSearchUrl:{resolve(){return'https://digikala.com/search/?q=گوشی';}},
  DigiYarV7ProductResultProducer:producer||{async produce(){order.push('local');return[
   {id:'p1',name:'گوشی سامسونگ A55',brand:'سامسونگ',priceToman:18000000},
   {id:'p2',name:'گوشی سامسونگ S23 FE',brand:'سامسونگ',priceToman:24000000}
  ];}}
 };
 const context={window,console,CustomEvent:function(type,init){this.type=type;this.detail=init&&init.detail;},Date,JSON};
 vm.runInNewContext(fs.readFileSync('js/v9-hooshyar-assistant.js','utf8'),context);
 return{assistant:window.DigiYarHooshyarAssistant,events,order,window,listeners};
}
const quota={planId:'base',dailyUsed:1,dailyLimit:10,monthlyUsed:1,monthlyLimit:100};
const loaded=loadAssistant({quotaResponse:{status:200,body:{allowed:true,quota,products:[],sources:[]}}});
const assistant=loaded.assistant;
assert.ok(assistant,'Hooshyar search coordinator must be exposed');
assert.equal(assistant.classify('برای عکاسی چه گوشی بخرم؟'),'buying_advice');
assert.equal(assistant.classify('قیمت هدف را پیگیری کن'),'price_tracking');
assert.equal(assistant.classify('این دو گوشی را مقایسه کن'),'shopping_search');
const result=await assistant.handleSearch('گوشی سامسونگ',{storeIds:['digikala']});
assert.equal(result.quotaAllowed,true);
assert.equal(result.quota.dailyUsed,1);
assert.deepEqual(loaded.order,['quota','local'],'quota must be consumed before local product results are produced');
assert.equal(result.products.length,2);
assert.equal(result.stores[0].name,'دیجی‌کالا');
assert.equal(loaded.events.filter(e=>e.type==='digiyar:v9-assistant-results').length,1);
assert.equal(typeof loaded.window.DigiYarV7ComparisonUI,'undefined');
assert.equal(typeof loaded.window.DigiYarComparisonEngine,'undefined');
assert.equal(typeof loaded.window.document,'undefined');
assert.equal(assistant.clear().products.length,0);

let localCalls=0;
const blocked=loadAssistant({
 quotaResponse:{status:429,body:{allowed:false,error:'search_quota_exceeded',quota:{planId:'base',dailyUsed:10,dailyLimit:10,monthlyUsed:40,monthlyLimit:100}}},
 producer:{async produce(){localCalls++;return[{id:'should-not-appear'}];}}
});
const denied=await blocked.assistant.handleSearch('گوشی سامسونگ',{storeIds:['digikala']});
assert.equal(denied.quotaAllowed,false);
assert.equal(denied.quotaError,'search_quota_exceeded');
assert.equal(denied.products.length,0);
assert.equal(denied.stores.length,0);
assert.equal(localCalls,0,'local product search must not run after quota rejection');
console.log('V9 headless Hooshyar search and quota contract: PASS');
