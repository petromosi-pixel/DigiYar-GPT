import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const handler=require('../api/auth/[action].js');
function response(){return {statusCode:200,headers:{},body:null,setHeader(k,v){this.headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},redirect(n,url){this.statusCode=n;this.location=url;return this;}};}
test('Google OAuth route redirects to Supabase Google provider with production callback',()=>{
 const old={url:process.env.SUPABASE_URL,key:process.env.SUPABASE_ANON_KEY};
 process.env.SUPABASE_URL='https://sample.supabase.co/';process.env.SUPABASE_ANON_KEY='test-key';
 try{
  const res=response();handler({method:'GET',query:{action:'google'},headers:{host:'digi-yar-core.vercel.app',origin:'https://digi-yar-core.vercel.app'}},res);
  assert.equal(res.statusCode,302);
  const target=new URL(res.location);
  assert.equal(target.origin,'https://sample.supabase.co');
  assert.equal(target.pathname,'/auth/v1/authorize');
  assert.equal(target.searchParams.get('provider'),'google');
  assert.equal(target.searchParams.get('redirect_to'),'https://digi-yar-core.vercel.app/');
  assert.match(res.headers['referrer-policy'],/no-referrer/);
 }finally{if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;if(old.key===undefined)delete process.env.SUPABASE_ANON_KEY;else process.env.SUPABASE_ANON_KEY=old.key;}
});
test('Google OAuth route rejects unknown hosts',()=>{
 const res=response();handler({method:'GET',query:{action:'google'},headers:{host:'evil.example',origin:'https://evil.example'}},res);
 assert.equal(res.statusCode,403);
});

