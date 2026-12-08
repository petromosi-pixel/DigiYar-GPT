import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/comparison/products.js';
function response(){return{headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v;return this;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},end(){this.ended=true;return this;}};}
function authFetch(quotaStatus=200,quota={allowed:true,quota:{planId:'base',dailyUsed:1,dailyLimit:10,monthlyUsed:1,monthlyLimit:100}}){
 return async (url)=>{
  if(String(url).endsWith('/auth/v1/user'))return{ok:true,status:200,json:async()=>({id:'user-test-1'})};
  if(String(url).endsWith('/functions/v1/digiyar-search-quota/consume'))return{ok:quotaStatus>=200&&quotaStatus<300,status:quotaStatus,json:async()=>quota};
  throw new Error('unexpected_fetch_'+url);
 };
}
function request(remoteAddress){return{method:'POST',headers:{origin:'https://petromosi-pixel.github.io',authorization:'Bearer test-access-token'},body:{query:'گوشی سامسونگ'},socket:{remoteAddress}};}
test('gateway requires an authenticated user before returning partner search results',async()=>{
 const saved={url:process.env.SUPABASE_URL,anon:process.env.SUPABASE_ANON_KEY},oldFetch=global.fetch;
 process.env.SUPABASE_URL='https://quota-test.supabase.co';process.env.SUPABASE_ANON_KEY='test-anon';global.fetch=authFetch();
 try{const res=response();await handler({method:'POST',headers:{origin:'https://petromosi-pixel.github.io'},body:{query:'گوشی'},socket:{remoteAddress:'quota-no-auth'}},res);assert.equal(res.statusCode,401);assert.equal(res.body.error,'authentication_required');}
 finally{global.fetch=oldFetch;if(saved.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=saved.url;if(saved.anon===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=saved.anon;}
});
test('gateway consumes quota before partner feeds and reports approved usage',async()=>{
 const saved={url:process.env.SUPABASE_URL,anon:process.env.SUPABASE_ANON_KEY},oldFetch=global.fetch;
 const keys=Object.keys(process.env).filter(k=>k.startsWith('DIGIYAR_COMPARISON_')),env={};keys.forEach(k=>{env[k]=process.env[k];delete process.env[k];});
 process.env.SUPABASE_URL='https://quota-test.supabase.co';process.env.SUPABASE_ANON_KEY='test-anon';global.fetch=authFetch();
 try{const res=response();await handler(request('quota-allowed'),res);assert.equal(res.statusCode,200);assert.equal(res.body.allowed,true);assert.equal(res.body.quota.dailyUsed,1);assert.equal(res.body.products.length,0);assert.equal(res.body.comparisonReady,false);}
 finally{global.fetch=oldFetch;if(saved.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=saved.url;if(saved.anon===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=saved.anon;Object.keys(process.env).filter(k=>k.startsWith('DIGIYAR_COMPARISON_')).forEach(k=>delete process.env[k]);Object.assign(process.env,env);}
});
test('gateway blocks exhausted Base quota before accessing partner feeds',async()=>{
 const saved={url:process.env.SUPABASE_URL,anon:process.env.SUPABASE_ANON_KEY},oldFetch=global.fetch;
 process.env.SUPABASE_URL='https://quota-test.supabase.co';process.env.SUPABASE_ANON_KEY='test-anon';global.fetch=authFetch(429,{allowed:false,quota:{planId:'base',dailyUsed:10,dailyLimit:10,monthlyUsed:35,monthlyLimit:100}});
 try{const res=response();await handler(request('quota-exhausted'),res);assert.equal(res.statusCode,429);assert.equal(res.body.error,'search_quota_exceeded');assert.equal(res.body.quota.dailyUsed,10);}
 finally{global.fetch=oldFetch;if(saved.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=saved.url;if(saved.anon===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=saved.anon;}
});
test('gateway rejects untrusted origins and unsupported methods',async()=>{
 const denied=response();await handler({method:'POST',headers:{origin:'https://evil.example'},body:{query:'x'}},denied);assert.equal(denied.statusCode,403);
 const method=response();await handler({method:'GET',headers:{},body:{}},method);assert.equal(method.statusCode,405);
});
test('feed normalizer rejects search links, wrong domains, stale data and zero prices',()=>{
 const {normalizeProduct}=handler._test,now=Date.now(),valid={id:'123',name:'گوشی تست',price:10000000,currency:'IRT',availability:'in_stock',observedAt:new Date(now).toISOString(),productUrl:'https://www.digikala.com/product/dkp-123/'};
 assert.ok(normalizeProduct(valid,'digikala',now));
 for(const bad of [{...valid,productUrl:'https://www.digikala.com/search/?q=phone'},{...valid,productUrl:'https://evil.example/product/1'},{...valid,price:0},{...valid,observedAt:'2020-01-01T00:00:00Z'},{...valid,availability:'maybe'}])assert.equal(normalizeProduct(bad,'digikala',now),null);
});
