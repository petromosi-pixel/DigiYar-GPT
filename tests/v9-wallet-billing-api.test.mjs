import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const billingApi = require('../api/_lib/billing-handlers.js');
const membershipCheckout = require('../api/membership/checkout.js');

const envKeys = [
  'SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY',
  'DIGIYAR_BILLING_ADMIN_EMAILS','DIGIYAR_CARD_HOLDER','DIGIYAR_BANK_NAME',
  'DIGIYAR_CARD_NUMBER','ZARINPAL_MERCHANT_ID','ZARINPAL_SANDBOX','DIGIYAR_EARLY_ACCESS_FREE'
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
function req(method='GET', body={}, email=user.email, url='/api/billing/wallet') {
  return { method, body, headers:{
    cookie:'__Host-dy_access=preview-token',
    host:'digi-yar-core-preview123-digi-yar.vercel.app',
    origin:'https://digi-yar-core-preview123-digi-yar.vercel.app',
    'sec-fetch-site':'same-origin',
    'idempotency-key':'idempotency-key-1234567890'
  }, __email:email, url };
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

test('wallet summary uses the verified user token and a user-scoped RPC with no caller-supplied user id', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) {
      assert.equal(options.headers.Authorization,'Bearer preview-token');
      return {ok:true,json:async()=>user};
    }
    assert.equal(String(url),'https://sample.supabase.co/rest/v1/rpc/billing_wallet_summary');
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),{});
    assert.equal(options.headers.apikey,'anon-test');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    return {ok:true,json:async()=>({balance_toman:76500,entries:[{amount_toman:76500}]})};
  },async()=>{
    const res=responseRecorder(); await billingApi(req(),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.balanceToman,76500);
    assert.equal(res.body.entries.length,1); assert.match(res.headers['cache-control'],/no-store/);
  });
});

test('wallet summary rejects unauthenticated requests before calling the database', async()=>{
  await withEnv(async()=>{ throw new Error('database_must_not_be_called'); },async()=>{
    const request=req(); request.headers.cookie='';
    const res=responseRecorder(); await billingApi(request,res);
    assert.equal(res.statusCode,401);
    assert.equal(res.body.error,'authentication_required');
  });
});

test('card top-up request is sent to the verified user Edge Function and awaits manual review', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-user/card-transfer');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    const body=JSON.parse(options.body);
    assert.equal(body.requestType,'wallet_topup');
    assert.equal(body.amountToman,250000); assert.equal(body.planId,null);
    return {ok:true,status:202,json:async()=>({success:true,requestId:'req-1',status:'pending_review',amountToman:250000,requestType:'wallet_topup'})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{requestType:'wallet_topup',amountToman:250000,bankTrackingCode:'TRX123456',payerName:'Test User',transferredAt:'2026-12-04T10:00:00Z'},user.email,'/api/billing/card-transfer'),res);
    assert.equal(res.statusCode,202); assert.equal(res.body.status,'pending_review');
  });
});

test('direct card-transfer subscription sends plan data only to the server-authoritative Edge Function', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-user/card-transfer');
    const body=JSON.parse(options.body);
    assert.equal(body.requestType,'subscription'); assert.equal(body.amountToman,null);
    assert.equal(body.planId,'professional'); assert.equal(body.months,3);
    return {ok:true,status:202,json:async()=>({success:true,requestId:'req-2',status:'pending_review',amountToman:500000,requestType:'subscription'})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{requestType:'subscription',planId:'professional',months:3,amountToman:1,bankTrackingCode:'TRX654321',payerName:'Test User',transferredAt:'2026-12-04T10:00:00Z'},user.email,'/api/billing/card-transfer'),res);
    assert.equal(res.statusCode,202); assert.equal(res.body.amountToman,500000);
  });
});

test('wallet checkout delegates payment to the verified user Edge Function and reports insufficient funds', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-user/wallet-checkout');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    const body=JSON.parse(options.body);
    assert.equal(body.planId,'commercial'); assert.equal(body.months,6);
    return {ok:false,status:402,json:async()=>({success:false,insufficientFunds:true,orderId:'order-1',amountToman:900000,balanceToman:200000})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{planId:'commercial',months:6,amountToman:1},user.email,'/api/billing/wallet/checkout'),res);
    assert.equal(res.statusCode,402);
    assert.equal(res.body.insufficientFunds,true); assert.equal(res.body.balanceToman,200000);
  });
});

test('pricing admin rejects non-admin users before touching billing data', async()=>{
  await withEnv(authFetch(user),async()=>{
    const res=responseRecorder(); await billingApi(req('GET',{},user.email,'/api/billing/admin/pricing'),res);
    assert.equal(res.statusCode,403); assert.equal(res.body.error,'admin_access_required');
  });
});

test('pricing admin writes database pricing only for the allowlisted admin', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-admin/pricing');
    assert.equal(options.method,'POST');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    const body=JSON.parse(options.body);
    assert.equal(body.planId,'professional'); assert.equal(body.monthlyPriceToman,230000);
    assert.deepEqual(body.discountRules,{'1':0,'3':8,'6':15,'9':21,'12':28});
    return {ok:true,json:async()=>({success:true,result:{updated:true}})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{planId:'professional',monthlyPriceToman:230000,discountRules:{'1':0,'3':8,'6':15,'9':21,'12':28}},admin.email,'/api/billing/admin/pricing'),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.success,true);
  });
});

test('admin review GET returns pending requests and real audit events to allowlisted admins only', async()=>{
  await withEnv(async(url)=>{
    const value=String(url);
    if(value.endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(value,'https://sample.supabase.co/functions/v1/digiyar-billing-admin/review');
    assert.equal(value.includes('/rest/v1/'),false);
    return {ok:true,json:async()=>({requests:[{id:'pending-1',status:'pending_review'}],history:[{id:'event-1',event_type:'manual_transfer_rejected'}]})};
    throw new Error('unexpected_fetch:'+value);
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('GET',{},admin.email,'/api/billing/admin/review'),res);
    assert.equal(res.statusCode,200);
    assert.equal(res.body.requests.length,1);
    assert.equal(res.body.history.length,1);
    assert.equal(res.body.history[0].event_type,'manual_transfer_rejected');
    assert.match(res.headers['cache-control'],/no-store/);
  });
});

test('billing admin denies non-admin identity before requiring privileged backend key', async()=>{
  await withEnv(async(url)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    throw new Error('unexpected_fetch:'+url);
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('GET',{},user.email,'/api/billing/admin/review'),res);
    assert.equal(res.statusCode,403);
    assert.equal(res.body.error,'admin_access_required');
  },{SUPABASE_SERVICE_ROLE_KEY:''});
});

test('billing admin proxy no longer requires a Vercel service-role key because the Edge Function owns privileged access', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-admin/review');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    return {ok:true,json:async()=>({requests:[],history:[]})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('GET',{},admin.email,'/api/billing/admin/review'),res);
    assert.equal(res.statusCode,200);
    assert.deepEqual(res.body,{requests:[],history:[]});
  },{SUPABASE_SERVICE_ROLE_KEY:''});
});

test('billing admin requires a reason before rejecting a payment request', async()=>{
  await withEnv(authFetch(admin),async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{requestId:'33333333-3333-4333-8333-333333333333',approve:false},admin.email,'/api/billing/admin/review'),res);
    assert.equal(res.statusCode,400);
    assert.equal(res.body.error,'rejection_reason_required');
  });
});

test('admin review is tied to verified admin identity and calls the approval RPC', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>admin};
    assert.equal(String(url),'https://sample.supabase.co/functions/v1/digiyar-billing-admin/review');
    assert.equal(options.method,'POST');
    assert.equal(options.headers.Authorization,'Bearer preview-token');
    const body=JSON.parse(options.body);
    assert.equal(body.requestId,'33333333-3333-4333-8333-333333333333'); assert.equal(body.approve,true);
    return {ok:true,json:async()=>({success:true,result:{reviewed:true,approved:true}})};
  },async()=>{
    const res=responseRecorder();
    await billingApi(req('POST',{requestId:'33333333-3333-4333-8333-333333333333',approve:true},admin.email,'/api/billing/admin/review'),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.success,true);
  });
});

test('payment instructions use user-scoped pricing reads and require a valid 16-digit destination card', async()=>{
  await withEnv(async(url,options)=>{
    if(String(url).endsWith('/auth/v1/user')) return {ok:true,json:async()=>user};
    if(String(url).includes('/membership_plan_pricing?')) {
      assert.equal(options.headers.Authorization,'Bearer preview-token');
      return {ok:true,json:async()=>[{plan_id:'professional',enabled:true},{plan_id:'commercial',enabled:true}]};
    }
    if(String(url).includes('/membership_discount_rules?')) return {ok:true,json:async()=>[1,3,6,9,12].map(months=>({months}))};
    throw new Error('unexpected_fetch:'+url);
  },async()=>{
    const res=responseRecorder(); await billingApi(req('GET',{},user.email,'/api/billing/payment-instructions'),res);
    assert.equal(res.statusCode,200); assert.equal(res.body.available,true);
    assert.equal(res.body.submissionEnabled,true);
    assert.equal(res.body.instructions.cardNumber,'1234567812345678');
  });
});

test('public pricing endpoint returns only configured public price data', async()=>{
  await withEnv(async(url)=>{
    if(String(url).includes('/membership_plan_pricing?')) return {ok:true,json:async()=>[{plan_id:'professional',monthly_price_toman:230000,enabled:true},{plan_id:'commercial',monthly_price_toman:510000,enabled:true}]};
    if(String(url).includes('/membership_discount_rules?')) return {ok:true,json:async()=>[1,3,6,9,12].map(months=>({months,discount_percent:0}))};
    throw new Error('unexpected_fetch:'+url);
  },async()=>{
    const res=responseRecorder(); await billingApi({method:'GET',headers:{},url:'/api/billing/pricing'},res);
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
  },{DIGIYAR_EARLY_ACCESS_FREE:'false'});
});
