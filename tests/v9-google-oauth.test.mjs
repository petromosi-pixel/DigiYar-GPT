import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const handler=require('../api/auth/[action].js');
function response(){return {statusCode:200,headers:{},body:null,setHeader(k,v){this.headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},end(){return this;}};}
function withSupabaseEnv(run){
 const old={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_ANON_KEY};
 process.env.SUPABASE_URL='https://sample.supabase.co/';process.env.SUPABASE_ANON_KEY='test-key';
 try{return run();}finally{if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;if(old.key===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=old.key;}
}
test('Google OAuth route returns production logins to production',()=>{
 withSupabaseEnv(()=>{
  const res=response();handler({method:'GET',query:{action:'google'},headers:{host:'digi-yar-core.vercel.app',origin:'https://digi-yar-core.vercel.app'}},res);
  assert.equal(res.statusCode,302);
  const target=new URL(res.headers.location);
  assert.equal(target.origin,'https://sample.supabase.co');
  assert.equal(target.pathname,'/auth/v1/authorize');
  assert.equal(target.searchParams.get('provider'),'google');
  assert.equal(target.searchParams.get('redirect_to'),'https://digi-yar-core.vercel.app/');
  assert.match(res.headers['referrer-policy'],/no-referrer/);
 });
});
test('Google OAuth route returns Preview logins to the same Preview deployment',()=>{
 withSupabaseEnv(()=>{
  const preview='digi-yar-core-679tg0ai5-digi-yar.vercel.app';
  const res=response();handler({method:'GET',query:{action:'google'},headers:{host:preview,origin:'https://'+preview}},res);
  const target=new URL(res.headers.location);
  assert.equal(res.statusCode,302);
  assert.equal(target.searchParams.get('redirect_to'),'https://'+preview+'/');
 });
});
test('Google OAuth route supports forwarded Preview host when Origin is absent',()=>{
 withSupabaseEnv(()=>{
  const preview='digi-yar-core-679tg0ai5-digi-yar.vercel.app';
  const res=response();handler({method:'GET',query:{action:'google'},headers:{'x-forwarded-host':preview}},res);
  const target=new URL(res.headers.location);
  assert.equal(target.searchParams.get('redirect_to'),'https://'+preview+'/');
 });
});
test('Google OAuth route rejects unknown hosts',()=>{
 const res=response();handler({method:'GET',query:{action:'google'},headers:{host:'evil.example',origin:'https://evil.example'}},res);
 assert.equal(res.statusCode,403);
});

test('Google OAuth popup callback returns to the canonical app with popup marker',()=>{
 withSupabaseEnv(()=>{
  const res=response();handler({method:'GET',query:{action:'google',popup:'1'},headers:{host:'digi-yar-core.vercel.app',origin:'https://digi-yar-core.vercel.app'}},res);
  const target=new URL(res.headers.location);
  assert.equal(target.searchParams.get('redirect_to'),'https://digi-yar-core.vercel.app/?oauth_popup=1');
 });
});

test('Google OAuth popup callback is never built from a localhost development origin',()=>{
 withSupabaseEnv(()=>{
  const res=response();handler({method:'GET',query:{action:'google',popup:'1'},headers:{host:'digi-yar-core.vercel.app',origin:'https://digi-yar-core.vercel.app'}},res);
  const target=new URL(res.headers.location);
  assert.equal(target.searchParams.get('redirect_to'),'https://digi-yar-core.vercel.app/?oauth_popup=1');
  assert.doesNotMatch(target.searchParams.get('redirect_to'),/localhost:3000/i);
 });
});
