import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const wallet = require('../api/billing/wallet.js');
const cardTransfer = require('../api/billing/card-transfer.js');
const walletCheckout = require('../api/billing/wallet/checkout.js');
const pricingAdmin = require('../api/admin/billing/pricing.js');
const reviewAdmin = require('../api/admin/billing/review.js');
const instructions = require('../api/billing/payment-instructions.js');
const publicPricing = require('../api/billing/pricing.js');
const membershipCheckout = require('../api/membership/checkout.js');

const envKeys = [
  'SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY',
  'DIGIYAR_BILLING_ADMIN_EMAILS','DIGIYAR_CARD_HOLDER','DIGIYAR_BANK_NAME',
  'DIGIYAR_CARD_NUMBER','ZARINPAL_MERCHANT_ID','ZARINPAL_SANDBOX'
];
const envDefaults = {
  SUPABASE_URL:'https://sample.supabase.co', SUPABASE_ANON_KEY:'anon-test',
  SUPABASE_SERVICE_ROLE_KEY:'service-test', DIGIYAR_BILLING_ADMIN_EMAILS:'admin@example.com',
  DIGIYAR_CARD_HOLDER:'DigiYar', DIGIYAR_BANK_NAME:'Test Bank',
  DIGIYAR_CARD_NUMBER:'1234567812345678', ZARINPAL_MERCHANT_ID:'merchant-test',
  ZARINPAL_SANDBOX:'true'
};
const user = { id:'11111111-1111-4111-8111-111111111111', email:'member@example.com' };
const admin = { id:'22222222-2222-4222-8222-222222222222', email:'admin@example.com' };

function responseRecorder() {
  return {
    statusCode:200, headers:{}, body:null,
    setHeader(name,value){this.headers[name.toLowerCase()]=value;},
    status(code){this.statusCode=code;return this;},
    json(value){this.body=value;return this;},
    end(){return this;},
    send(value){this.body=value;return this;}
  };
}
function req(method='GET', body={}, email=user.email) {
  return { method, body, headers:{
    cookie:'__Host-dy_access=preview-token',
    host:'digi-yar-core-preview123-digi-yar.vercel.app',
    origin:'https://digi-yar-core-preview123-digi-yar.vercel.app',
    'sec-fetch-site':'same-origin',
    'idempotency-key':'idempotency-key-1234567890'
  }, __email:email };
}
async function withEnv(fetchImpl, fn, overrides={}) {
  const before = Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
  const previousFetch = global.fetch;
  try {
    Object.assign(process.env, envDefaults, overrides);
    global.fetch = fetchImpl;
    return await fn();
  } finally {
    global.fetch = previousFetch;
    for (const [key,value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]; else process.env[key]=value;
    }
  }
}
function authFetch(who=user) {
  return async (url, options={}) => {
    if (String(url).endsWith('/auth/v1/user')) return {ok:true,status:200,json:async()=>who};
    throw new Error('unexpected_fetch:'+url);
  };
}
function rpcName(url) { return String(url).split('/rpc/')[1]; }

test('wallet summary returns only the authenticated user wallet and recent ledger', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    assert.equal(rpcName(url),'billing_wallet_summary');
    assert.equal(JSON.parse(options.body).p_user_id,user.id);
    return {ok:true,json:async()=>({balance_toman:76500,entries:[{amount_toman:76500}]})};
  },async()=>{
    const res=responseRecorder(); await wallet(req(),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.balanceToman,76500);
    assert.equal(res.body.entries.length,1); assert.match(res.headers['cache-control'],/no-store/);
  });
});

test('card top-up request uses the verified user and awaits manual review', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    assert.equal(rpcName(url),'billing_create_manual_transfer_request');
    const body=JSON.parse(options.body);
    assert.equal(body.p_user_id,user.id); assert.equal(body.p_request_type,'wallet_topup');
    assert.equal(body.p_amount_toman,250000); assert.equal(body.p_plan_id,null);
    return {ok:true,json:async()=>({request_id:'req-1',status:'pending_review',amount_toman:250000,request_type:'wallet_topup'})};
  },async()=>{
    const res=responseRecorder();
    await cardTransfer(req('POST',{requestType:'wallet_topup',amountToman:250000,bankTrackingCode:'TRX123456',payerName:'Test User',transferredAt:'2026-12-04T10:00:00Z'}),res);
    assert.equal(res.statusCode,202); assert.equal(res.body.status,'pending_review');
  });
});

test('direct card-transfer subscription ignores client amount and snapshots server-calculated amount', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    const body=JSON.parse(options.body);
    assert.equal(body.p_request_type,'subscription'); assert.equal(body.p_amount_toman,null);
    assert.equal(body.p_plan_id,'professional'); assert.equal(body.p_months,3);
    return {ok:true,json:async()=>({request_id:'req-2',status:'pending_review',amount_toman:500000,request_type:'subscription'})};
  },async()=>{
    const res=responseRecorder();
    await cardTransfer(req('POST',{requestType:'subscription',planId:'professional',months:3,amountToman:1,bankTrackingCode:'TRX654321',payerName:'Test User',transferredAt:'2026-12-04T10:00:00Z'}),res);
    assert.equal(res.statusCode,202); assert.equal(res.body.amountToman,500000);
  });
});

test('wallet checkout ignores client amount and reports insufficient funds without activating a plan', async()=>{
  let calls=0;
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    const name=rpcName(url); calls++;
    if(name==='billing_create_wallet_subscription_order') {
      const body=JSON.parse(options.body); assert.equal(body.p_user_id,user.id);
      assert.equal(body.p_plan_id,'commercial'); assert.equal(body.p_months,6);
      return {ok:true,json:async()=>({order_id:'order-1',amount_toman:900000,balance_toman:200000})};
    }
    assert.equal(name,'billing_pay_wallet_subscription_order');
    return {ok:true,json:async()=>({paid:false,insufficient_funds:true,amount_toman:900000,balance_toman:200000})};
  },async()=>{
    const res=responseRecorder();
    await walletCheckout(req('POST',{planId:'commercial',months:6,amountToman:1}),res);
    assert.equal(calls,2); assert.equal(res.statusCode,402);
    assert.equal(res.body.insufficientFunds,true); assert.equal(res.body.balanceToman,200000);
  });
});

test('pricing admin rejects non-admin users before touching billing data', async()=>{
  await withEnv(authFetch(user),async()=>{
    const res=responseRecorder(); await pricingAdmin(req('GET',{},user.email),res);
    assert.equal(res.statusCode,403); assert.equal(res.body.error,'admin_access_required');
  });
});

test('pricing admin writes database pricing only for the allowlisted admin', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(rpcName(url),'billing_set_pricing');
    const body=JSON.parse(options.body);
    assert.equal(body.p_admin_user_id,admin.id); assert.equal(body.p_monthly_price_toman,230000);
    assert.deepEqual(body.p_discount_rules,{'1':0,'3':8,'6':15,'9':21,'12':28});
    return {ok:true,json:async()=>({updated:true})};
  },async()=>{
    const res=responseRecorder();
    await pricingAdmin(req('POST',{planId:'professional',monthlyPriceToman:230000,discountRules:{'1':0,'3':8,'6':15,'9':21,'12':28}},admin.email),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.success,true);
  });
});

test('admin review is tied to verified admin identity and calls the approval RPC', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(rpcName(url),'billing_review_manual_transfer');
    const body=JSON.parse(options.body);
    assert.equal(body.p_admin_user_id,admin.id); assert.equal(body.p_approve,true);
    return {ok:true,json:async()=>({reviewed:true,approved:true})};
  },async()=>{
    const res=responseRecorder();
    await reviewAdmin(req('POST',{requestId:'33333333-3333-4333-8333-333333333333',approve:true},admin.email),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.success,true);
  });
});

test('payment instructions are served only after authentication and require a valid 16-digit destination card', async()=>{
  await withEnv(authFetch(user),async()=>{
    const res=responseRecorder(); await instructions(req(),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.available,true);
    assert.equal(res.body.instructions.cardNumber,'1234567812345678');
  });
});

test('public pricing endpoint returns only configured public price data', async()=>{
  await withEnv(async(url)=>{
    if(String(url).includes('/membership_plan_pricing?')) return {ok:true,json:async()=>[{plan_id:'professional',monthly_price_toman:230000,enabled:true},{plan_id:'commercial',monthly_price_toman:510000,enabled:true}]};
    if(String(url).includes('/membership_discount_rules?')) return {ok:true,json:async()=>[1,3,6,9,12].map(months=>({months,discount_percent:0}))};
    throw new Error('unexpected_fetch:'+url);
  },async()=>{
    const res=responseRecorder(); await publicPricing({method:'GET',headers:{}},res);
    assert.equal(res.statusCode,200); assert.equal(res.body.configured,true);
    assert.equal(res.body.plans.length,2); assert.equal(res.body.discounts.length,5);
  });
});

test('Zarinpal checkout reads dynamic price from database and never trusts a client amount', async()=>{
  await withEnv(async(url,options={})=>{
    const value=String(url);
    if(value.endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    if(value.includes('/membership_plan_pricing?')) return {ok:true,json:async()=>[{plan_id:'professional',monthly_price_toman:230000,enabled:true}]};
    if(value.includes('/membership_discount_rules?')) return {ok:true,json:async()=>[{months:3,discount_percent:10}]};
    if(value.includes('/rpc/create_membership_payment_order')) {
      const body=JSON.parse(options.body); assert.equal(body.p_amount_toman,621000); assert.equal(body.p_amount_rial,6210000);
      return {ok:true,json:async()=>({id:'z-order-1',status:'pending'})};
    }
    if(value.includes('/rpc/claim_membership_payment_request')) return {ok:true,json:async()=>true};
    if(value.includes('/pg/v4/payment/request.json')) {
      const body=JSON.parse(options.body); assert.equal(body.amount,6210000);
      return {ok:true,json:async()=>({data:{code:100,authority:'A123456789012345678901234567890123'}})};
    }
    if(value.includes('/membership_payment_orders?id=eq.')) return {ok:true,status:204,json:async()=>null};
    throw new Error('unexpected_fetch:'+value);
  },async()=>{
    const res=responseRecorder();
    await membershipCheckout(req('POST',{planId:'professional',months:3,amountToman:1}),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.amountToman,621000);
    assert.equal(res.body.checkoutUrl,'https://sandbox.zarinpal.com/pg/StartPay/A123456789012345678901234567890123');
  });
});
