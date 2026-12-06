import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const sql=fs.readFileSync('supabase/sql/membership-search-quota.sql','utf8');
const edge=fs.readFileSync('supabase/functions/digiyar-search-quota/index.ts','utf8');
const api=fs.readFileSync('api/comparison/products.js','utf8');
const assistant=fs.readFileSync('js/v9-hooshyar-assistant.js','utf8');

test('Base quota is 10 per UTC day and 100 per UTC month with atomic row locking',()=>{
 assert.match(sql,/daily_count\s*>=\s*0/);
 assert.match(sql,/monthly_count\s*>=\s*0/);
 assert.match(sql,/v_daily\s*>=\s*10\s+or\s+v_monthly\s*>=\s*100/);
 assert.match(sql,/for update/i);
 assert.match(sql,/on conflict \(user_id\) do nothing/i);
 assert.match(sql,/security invoker/i);
 assert.match(sql,/revoke all on function public\.consume_membership_search_quota\(uuid\) from public, anon, authenticated/i);
 assert.match(sql,/grant execute on function public\.consume_membership_search_quota\(uuid\) to service_role/i);
});
test('Edge Function validates the user and keeps service-role access server-side',()=>{
 assert.match(edge,/auth\/v1\/user/);
 assert.match(edge,/SUPABASE_SERVICE_ROLE_KEY/);
 assert.match(edge,/rest\/v1\/rpc\/consume_membership_search_quota/);
 assert.doesNotMatch(edge,/Deno\.env\.get\(['"]SUPABASE_SERVICE_ROLE_KEY['"]\).*return json/i);
});
test('comparison gateway consumes quota before partner-feed requests and fails closed',()=>{
 const consume=api.indexOf('/functions/v1/digiyar-search-quota/consume');
 const feed=api.indexOf('Promise.all(Object.keys(STORES).map');
 assert.ok(consume>=0&&feed>consume);
 assert.match(api,/getAuthenticatedUser\(req,process\.env,\{requireServiceKey:false\}\)/);
 assert.match(api,/search_quota_exceeded/);
 assert.match(api,/quota_backend_unavailable/);
});
test('Hooshyar consumes quota before local results and blocks local search when quota is denied',()=>{
 const consume=assistant.indexOf('/api/comparison/products');
 const local=assistant.indexOf('producer.produce');
 assert.ok(consume>=0&&local>consume);
 assert.match(assistant,/state\.quotaAllowed=false/);
 assert.match(assistant,/quota_backend_unavailable/);
});
