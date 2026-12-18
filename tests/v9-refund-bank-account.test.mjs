import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const handler=require('../api/account/profile.js');
const user={id:'11111111-1111-4111-8111-111111111111',email:'member@example.com'};
function response(){return {statusCode:200,headers:{},body:null,setHeader(k,v){this.headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},end(){return this;}};}
function req(method='GET',body={}){return {method,body,url:'/api/account/profile?resource=refund-bank-account',headers:{cookie:'__Host-dy_access=token',host:'digi-yar-core-preview123-digi-yar.vercel.app',origin:'https://digi-yar-core-preview123-digi-yar.vercel.app','sec-fetch-site':'same-origin'}};}
async function run(request,fetchImpl){
 const old={url:process.env.SUPABASE_URL,anon:process.env.SUPABASE_ANON_KEY};const oldFetch=global.fetch;
 process.env.SUPABASE_URL='https://sample.supabase.co';process.env.SUPABASE_ANON_KEY='anon';
 global.fetch=fetchImpl;
 try{const res=response();await handler(request,res);return res;}
 finally{global.fetch=oldFetch;if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;if(old.anon===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=old.anon;}
}
test('refund account GET validates session and returns only masked bank details',async()=>{
 const res=await run(req(),async(url,options)=>{
  if(String(url).endsWith('/auth/v1/user')){assert.equal(options.headers.Authorization,'Bearer token');return {ok:true,status:200,json:async()=>user};}
  assert.match(String(url),/refund_bank_accounts\\?/);
  assert.equal(options.headers.Authorization,'Bearer token');
  return {ok:true,status:200,json:async()=>[{account_holder_name:'Test User',bank_name:'Test Bank',card_number:'1234567812345678',iban:'IR123456789012345678901234'}]};
 });
 assert.equal(res.statusCode,200);assert.equal(res.body.configured,true);
 assert.equal(res.body.account.cardNumberMasked,'••••••••••••5678');
 assert.equal(res.body.account.ibanMasked,'IR12••••••••••••••••1234');
 assert.equal(JSON.stringify(res.body).includes('1234567812345678'),false);
});
test('refund account PUT binds the row to the authenticated user and never returns full card or IBAN',async()=>{
 let stored;
 const res=await run(req('PUT',{accountHolderName:'Test User',bankName:'Test Bank',cardNumber:'1234 5678 1234 5678',iban:'ir123456789012345678901234'}),async(url,options)=>{
  if(String(url).endsWith('/auth/v1/user'))return {ok:true,status:200,json:async()=>user};
  assert.match(String(url),/refund_bank_accounts\\?on_conflict=user_id/);
  assert.equal(options.method,'POST');
  stored=JSON.parse(options.body);
  return {ok:true,status:201,json:async()=>[]};
 });
 assert.equal(res.statusCode,200);assert.equal(stored.user_id,user.id);
 assert.equal(stored.card_number,'1234567812345678');assert.equal(stored.iban,'IR123456789012345678901234');
 assert.equal(JSON.stringify(res.body).includes('1234567812345678'),false);
});
test('refund account rejects malformed bank details before writing',async()=>{
 let writes=0;
 const res=await run(req('PUT',{accountHolderName:'Test User',bankName:'Test Bank',cardNumber:'1234',iban:'IR123'}),async(url)=>{
  if(String(url).endsWith('/auth/v1/user'))return {ok:true,status:200,json:async()=>user};
  writes++;throw new Error('must_not_write');
 });
 assert.equal(res.statusCode,400);assert.equal(writes,0);
});
