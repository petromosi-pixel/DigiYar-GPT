/* DigiYar membership page + selectable plans, duration and results promotion. */
(function(){
'use strict';
var CATALOG=window.DigiYarMembershipCatalog;
if(!CATALOG)throw new Error('membership_catalog_not_loaded');
var API_BASE=/vercel\.app$/i.test(window.location.hostname)?window.location.origin:'https://digi-yar-core.vercel.app';
var CONFIG={version:'2.3.0',pricingStatus:'unconfigured',pricingReady:false,paymentEnabled:false,paymentMethods:{wallet:false,cardTransfer:false,zarinpal:false},discounts:{},durations:[],plans:JSON.parse(JSON.stringify(CATALOG.plans))};
/* Catalog prices are display-only until the live database is configured. */
var root=document.getElementById('v8MembershipPlans'),page=document.getElementById('dyMembershipPage');if(!root||!page)return;
var fmt=new Intl.NumberFormat('fa-IR'),selectedPlan=null,selectedMonths=null;
var durationToggle=root.querySelector('#v8MembershipDurationToggle'),durationPanel=root.querySelector('#v8MembershipDurations'),durationWrap=root.querySelector('#v8MembershipDurationWrap');
var costValue=root.querySelector('#v8MembershipCostValue'),costDetail=root.querySelector('#v8MembershipCostDetail'),durationHint=root.querySelector('#v8MembershipDurationHint');
var paymentTrigger=root.querySelector('#v8MembershipPayTrigger'),paymentPanel=root.querySelector('#v8MembershipPaymentMethods'),paymentNote=root.querySelector('#v8MembershipPaymentNote'),checkoutButton=root.querySelector('#v8MembershipCheckoutButton');
var featureRows=root.querySelector('#v8MembershipFeatureRows');
var quotaSummary=root.querySelector('#v8MembershipQuotaSummary'),pricingOverview=root.querySelector('#v8MembershipPricingOverview');
var walletPanel=root.querySelector('#v8MembershipWalletPanel'),walletBalance=root.querySelector('#v8MembershipWalletBalance'),walletCheckoutButton=root.querySelector('#v8MembershipWalletCheckout');
var cardTransferPanel=root.querySelector('#v8MembershipCardTransferPanel'),cardInstructions=root.querySelector('#v8MembershipCardInstructions'),cardTransferForm=root.querySelector('#v8MembershipCardTransferForm'),cardTransferSubmit=root.querySelector('#v8MembershipCardTransferSubmit');
var transferReference=root.querySelector('#v8MembershipTransferReference'),transferPayer=root.querySelector('#v8MembershipTransferPayer'),transferDate=root.querySelector('#v8MembershipTransferDate'),transferNote=root.querySelector('#v8MembershipTransferNote'),topupAmountWrap=root.querySelector('#v8MembershipTopupAmountWrap'),topupAmount=root.querySelector('#v8MembershipTopupAmount');
var cardTransferPurpose='subscription';
function renderFeatureMatrix(){
 if(!featureRows)return;
 featureRows.innerHTML=Object.keys(CATALOG.features).map(function(id){
  var feature=CATALOG.features[id],base=CATALOG.plans.base.features.indexOf(id)!==-1,pro=CATALOG.plans.professional.features.indexOf(id)!==-1,commercial=CATALOG.plans.commercial.features.indexOf(id)!==-1;
  function cell(enabled){return '<span class="v8-membership-state '+(enabled?(feature.group==='core'?'':'is-planned'):'is-off')+'" role="cell" aria-label="'+(enabled?'ارائه می‌شود':'ارائه نمی‌شود')+'">'+(enabled?'✓':'−')+'</span>'}
  return '<div class="v8-membership-feature-row" role="row" data-membership-feature-row="'+id+'"><span class="v8-membership-feature-name" role="rowheader">'+feature.label+'</span>'+cell(base)+cell(pro)+cell(commercial)+'</div>';
 }).join('');
}
renderFeatureMatrix();
/* Hide failed logo images cleanly; the adjacent payment-method text remains the fallback. */
root.querySelectorAll('.v8-payment-logo').forEach(function(img){
 function hideBrokenLogo(){img.hidden=true;img.setAttribute('aria-hidden','true');}
 img.addEventListener('error',hideBrokenLogo,{once:true});
 if(img.complete&&img.naturalWidth===0)hideBrokenLogo();
});
function money(value){return fmt.format(Math.round(value))+' تومان';}
function renderPricingOverview(){
 if(!pricingOverview)return;
 var discounts=CONFIG.pricingReady?CONFIG.discounts:CATALOG.discounts;
 var months=Object.keys(discounts).map(Number).sort(function(a,b){return a-b});
 var displayOnly=!CONFIG.pricingReady;
 var plans=['professional','commercial'];
 var cards=plans.map(function(id){
  var plan=CONFIG.plans[id],title=CATALOG.planLabels[id]||plan.title;
  var rows=months.map(function(period){
   var discount=Number(discounts[period]||0),original=Number(plan.monthlyPrice)*period,total=Math.round(original*(1-discount/100));
   return '<div class="v8-membership-price-row"><span class="v8-membership-price-period">'+fmt.format(period)+' ماه</span><span class="v8-membership-price-values">'+(discount?'<s>'+money(original)+'</s>':'')+'<strong>'+money(total)+'</strong></span><span class="v8-membership-price-discount">'+(discount?fmt.format(discount)+'٪ تخفیف':'بدون تخفیف')+'</span></div>';
  }).join('');
  return '<article class="v8-membership-price-card '+(id==='commercial'?'is-commercial':'is-professional')+'"><header><strong>'+title+'</strong><span>ماهانه '+money(plan.monthlyPrice)+'</span></header><div class="v8-membership-price-rows">'+rows+'</div></article>';
 }).join('');
 pricingOverview.innerHTML='<div class="v8-membership-pricing-heading"><strong>قیمت و تخفیف همهٔ دوره‌ها</strong><span>'+(displayOnly?'قیمت‌های نمایشی':'قیمت‌های ثبت‌شده')+'</span></div><div class="v8-membership-price-base"><strong>پایه: رایگان و بدون انقضا</strong><span>۱۰ جست‌وجو در روز · ۱۰۰ جست‌وجو در ماه</span></div><div class="v8-membership-price-grid">'+cards+'</div><p class="v8-membership-pricing-note">'+(displayOnly?'این مبالغ و تخفیف‌ها برای اطلاع و مقایسه‌اند؛ قیمت‌گذاری رسمی هنوز در سرور ثبت نشده و هیچ پرداختی با این ارقام انجام نمی‌شود.':'قیمت‌ها از تنظیمات قیمت‌گذاری سرور دریافت شده‌اند. فعال‌بودن پرداخت تابع وضعیت درگاه است.')+'</p>';
}
function renderQuotaSummary(quota,allowed){
 if(!quotaSummary||!quota)return;
 var plan=quota.planId||'base';
 if(quota.unlimited||plan==='professional'||plan==='commercial'){
  quotaSummary.innerHTML='<strong>وضعیت سهمیه جست‌وجو</strong><p>اشتراک '+(plan==='commercial'?'تجاری':'حرفه‌ای')+' فعال است؛ جست‌وجو بدون محدودیت سهمیه انجام می‌شود.</p>';
  quotaSummary.classList.add('is-unlimited');return;
 }
 quotaSummary.classList.remove('is-unlimited');
 var daily=Number(quota.dailyUsed||0),monthly=Number(quota.monthlyUsed||0);
 var dailyLimit=Number(quota.dailyLimit||10),monthlyLimit=Number(quota.monthlyLimit||100);
 var dailyPercent=Math.min(100,Math.round(daily/dailyLimit*100)),monthlyPercent=Math.min(100,Math.round(monthly/monthlyLimit*100));
 quotaSummary.innerHTML='<div class="v8-membership-quota-head"><strong>سهمیه جست‌وجوی پایه</strong><span>'+(allowed===false?'سهمیه تکمیل شده':'رایگان، بدون تاریخ انقضا')+'</span></div><div class="v8-membership-quota-meters"><div><span>امروز: '+fmt.format(daily)+' از '+fmt.format(dailyLimit)+'</span><i><b style="width:'+dailyPercent+'%"></b></i></div><div><span>این ماه: '+fmt.format(monthly)+' از '+fmt.format(monthlyLimit)+'</span><i><b style="width:'+monthlyPercent+'%"></b></i></div></div><p>پس از پایان سهمیه، حساب قطع نمی‌شود؛ برای ادامهٔ جست‌وجو می‌توانی اشتراک حرفه‌ای یا تجاری را انتخاب کنی.</p>';
}
function setPaymentReady(ready,amount){if(!paymentTrigger)return;paymentTrigger.hidden=!ready;if(ready){paymentTrigger.textContent='پرداخت '+amount}else{paymentTrigger.setAttribute('aria-expanded','false');if(paymentPanel)paymentPanel.hidden=true}}
function setDurationOptions(){
 if(!durationPanel)return;
 if(selectedPlan==='base'){durationPanel.innerHTML='<button type="button" data-membership-duration="lifetime" aria-pressed="false">بدون محدودیت زمانی</button>';if(durationHint)durationHint.textContent='سطح پایه رایگان است و نیازی به تمدید دوره‌ای ندارد.'}
 else if(!CONFIG.pricingReady){durationPanel.innerHTML=Object.keys(CATALOG.discounts).map(function(months){return '<button type="button" data-membership-duration="'+months+'" aria-pressed="false">'+fmt.format(Number(months))+' ماه'+(CATALOG.discounts[months]?' · '+fmt.format(CATALOG.discounts[months])+'٪ تخفیف':'')+'</button>'}).join('');if(durationHint)durationHint.textContent='مبالغ این بخش صرفاً نمایشی و غیرقابل پرداخت‌اند؛ قیمت قطعی پس از اتصال سامانه اعلام می‌شود.'}
 else{durationPanel.innerHTML=CONFIG.durations.map(function(item){return '<button type="button" data-membership-duration="'+item.months+'" aria-pressed="false">'+fmt.format(item.months)+' ماه'+(item.discount?' · '+fmt.format(item.discount)+'٪ تخفیف':'')+'</button>'}).join('');if(durationHint)durationHint.textContent='مدت موردنظر را انتخاب کنید تا هزینهٔ نهایی بر اساس قیمت روز محاسبه شود.'}
}
function updateCost(){
 if(costValue)costValue.hidden=false;
 if(!selectedPlan){setPaymentReady(false);costValue.textContent='ابتدا سطح اشتراک را انتخاب کنید';costDetail.textContent='مبلغ نهایی پس از انتخاب سطح و مدت اشتراک نمایش داده می‌شود.';return}
 if(selectedPlan==='base'){setPaymentReady(false);costValue.textContent='رایگان';costDetail.textContent='سطح پایه بدون محدودیت زمانی است.';return}
 if(!CONFIG.pricingReady){if(!selectedMonths){setPaymentReady(false);costValue.textContent='مدت اشتراک را انتخاب کنید';costDetail.textContent='مبالغ نمایشی‌اند و امکان پرداخت ندارند.';return}var demoMonths=Number(selectedMonths),demoDiscount=Number(CATALOG.discounts[demoMonths]||0),demoOriginal=Number(CATALOG.plans[selectedPlan].monthlyPrice)*demoMonths,demoTotal=Math.round(demoOriginal*(1-demoDiscount/100));setPaymentReady(false);if(paymentTrigger){paymentTrigger.hidden=false;paymentTrigger.textContent='انتخاب روش پرداخت';}costValue.textContent=money(demoTotal)+' (نمایشی)';costDetail.textContent=fmt.format(demoMonths)+' ماه · '+(demoDiscount?fmt.format(demoDiscount)+'٪ تخفیف · ':'بدون تخفیف · ')+'مبلغ پایه '+money(demoOriginal)+' · غیرقابل پرداخت تا اتصال قیمت‌گذاری رسمی';return}
 if(!selectedMonths){setPaymentReady(false);costValue.textContent='مدت اشتراک را انتخاب کنید';costDetail.textContent='پس از انتخاب مدت، مبلغ نهایی با تخفیف همان دوره محاسبه می‌شود.';return}
 var plan=CONFIG.plans[selectedPlan],duration=CONFIG.durations.find(function(x){return x.months===selectedMonths});if(!duration){setPaymentReady(false);return}var original=plan.monthlyPrice*duration.months,total=Math.round(original*(1-duration.discount/100));
 costValue.textContent=money(total);setPaymentReady(total>0,money(total));costDetail.textContent=fmt.format(duration.months)+' ماه · '+(duration.discount?fmt.format(duration.discount)+'٪ تخفیف · ':'بدون تخفیف · ')+'مبلغ پایه '+money(original);
}
function openDurationStep(){
 if(durationPanel)durationPanel.hidden=false;if(durationToggle)durationToggle.setAttribute('aria-expanded','true');
 if(durationWrap){durationWrap.classList.remove('is-attention');void durationWrap.offsetWidth;durationWrap.classList.add('is-attention');setTimeout(function(){durationWrap.scrollIntoView({behavior:'smooth',block:'center'})},80)}
}
function choosePlan(button){
 selectedPlan=button.getAttribute('data-membership-plan');selectedMonths=null;
 root.querySelectorAll('[data-membership-plan]').forEach(function(item){item.setAttribute('aria-pressed',String(item===button))});
 setDurationOptions();updateCost();openDurationStep();
}
root.querySelectorAll('[data-membership-plan]').forEach(function(button){button.addEventListener('click',function(){choosePlan(button)})});
if(durationToggle&&durationPanel)durationToggle.addEventListener('click',function(){var expanded=durationToggle.getAttribute('aria-expanded')==='true';durationToggle.setAttribute('aria-expanded',String(!expanded));durationPanel.hidden=expanded});
if(durationPanel)durationPanel.addEventListener('click',function(event){
 var button=event.target.closest('[data-membership-duration]');if(!button||!selectedPlan)return;
 var value=button.getAttribute('data-membership-duration');selectedMonths=value==='lifetime'?'lifetime':Number(value);
 durationPanel.querySelectorAll('[data-membership-duration]').forEach(function(item){item.setAttribute('aria-pressed',String(item===button))});
 durationWrap.classList.remove('is-attention');updateCost();
});
if(paymentTrigger&&paymentPanel)paymentTrigger.addEventListener('click',function(){var expanded=paymentTrigger.getAttribute('aria-expanded')==='true';paymentTrigger.setAttribute('aria-expanded',String(!expanded));paymentPanel.hidden=expanded});
function hideBillingPanels(){if(walletPanel)walletPanel.hidden=true;if(cardTransferPanel)cardTransferPanel.hidden=true;if(checkoutButton)checkoutButton.hidden=true}
if(paymentPanel)paymentPanel.addEventListener('click',function(event){
 var option=event.target.closest('[data-payment-method]');if(!option)return;
 paymentPanel.querySelectorAll('[data-payment-method]').forEach(function(item){item.setAttribute('aria-pressed',String(item===option))});
 hideBillingPanels();
 var method=option.getAttribute('data-payment-method');
 if(method==='shaparak'){
  if(checkoutButton)checkoutButton.hidden=!CONFIG.paymentMethods.zarinpal;
  if(paymentNote)paymentNote.textContent=CONFIG.paymentMethods.zarinpal?'پرداخت از درگاه زرین‌پال انجام می‌شود. مبلغ از تنظیمات معتبر سرور محاسبه خواهد شد.':'درگاه زرین‌پال هنوز در محیط پرداخت پیکربندی نشده است.';
 }else if(method==='wallet'){
  if(walletPanel)walletPanel.hidden=false;
  if(paymentNote)paymentNote.textContent=CONFIG.paymentMethods.wallet?'موجودی کیف پول اختصاصی حساب در حال بررسی است.':'بستر کیف پول هنوز آمادهٔ استفاده نیست.';
  loadWalletBalance();
 }else if(method==='card-transfer'){
  if(cardTransferPanel)cardTransferPanel.hidden=false;
  if(paymentNote)paymentNote.textContent='مشخصات مقصد برای بررسی نمایش داده می‌شود؛ تا فعال‌شدن ثبت امن درخواست، وجهی انتقال ندهید.';
  loadCardTransferInstructions();
 }else if(paymentNote){paymentNote.textContent='این روش پرداخت هنوز به سرویس پذیرنده متصل نشده است.';}
});
async function getMembershipAccessToken(){
 var auth=window.DigiYarAuth;
 if(!auth||typeof auth.getState!=='function')return false;
 try{if(typeof auth.refresh==='function')await auth.refresh();return auth.getState().signedIn===true}catch(_){return false}
}
async function loadDynamicPricing(){
 try{
  var response=await fetch(API_BASE+'/api/billing/pricing',{method:'GET',cache:'no-store',credentials:'omit',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('pricing_unavailable');
  var data=await response.json();
  if(!data||!data.configured||!Array.isArray(data.plans)||!Array.isArray(data.discounts))throw new Error('pricing_not_configured');
  data.plans.forEach(function(item){if(CONFIG.plans[item.planId]&&Number.isSafeInteger(Number(item.monthlyPriceToman))&&Number(item.monthlyPriceToman)>0)CONFIG.plans[item.planId].monthlyPrice=Number(item.monthlyPriceToman)});
  CONFIG.discounts={};
  data.discounts.forEach(function(item){CONFIG.discounts[Number(item.months)]=Number(item.discountPercent)});
  CONFIG.durations=Object.keys(CONFIG.discounts).map(function(months){return{months:Number(months),discount:CONFIG.discounts[months]}}).sort(function(a,b){return a.months-b.months});
  CONFIG.paymentMethods=Object.assign({wallet:false,cardTransfer:false,zarinpal:false},data.paymentMethods||{});
  CONFIG.paymentEnabled=!!CONFIG.paymentMethods.zarinpal;
  CONFIG.pricingReady=CONFIG.durations.length===5&&!!CONFIG.plans.professional.monthlyPrice&&!!CONFIG.plans.commercial.monthlyPrice;
  CONFIG.pricingStatus=CONFIG.pricingReady?'database':'unconfigured';
  if(selectedPlan&&selectedPlan!=='base')setDurationOptions();
  renderPricingOverview();
  updateCost();
 }catch(_){
  CONFIG.pricingReady=false;CONFIG.paymentEnabled=false;CONFIG.pricingStatus='unconfigured';
  renderPricingOverview();
  updateCost();
 }
}
async function loadWalletBalance(){
 if(!walletBalance)return;
 if(!CONFIG.paymentMethods.wallet){walletBalance.textContent='بستر کیف پول هنوز آمادهٔ استفاده نیست.';if(walletCheckoutButton)walletCheckoutButton.hidden=true;return}
 try{
  var token=await getMembershipAccessToken();
  if(!token){walletBalance.textContent='برای مشاهده و استفاده از کیف پول ابتدا وارد حساب کاربری شوید.';if(walletCheckoutButton)walletCheckoutButton.hidden=true;return}
  var response=await fetch(API_BASE+'/api/billing/wallet',{method:'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
  var data=await response.json().catch(function(){return{}});
  if(!response.ok)throw new Error(data.error||'wallet_unavailable');
  walletBalance.textContent='موجودی کیف پول: '+money(Number(data.balanceToman||0));
  if(walletCheckoutButton)walletCheckoutButton.hidden=!(selectedPlan&&selectedPlan!=='base'&&typeof selectedMonths==='number');
 }catch(_){walletBalance.textContent='دریافت موجودی کیف پول انجام نشد؛ ورود و اتصال حساب را بررسی کنید.';if(walletCheckoutButton)walletCheckoutButton.hidden=true}
}
async function loadCardTransferInstructions(){
 if(!cardInstructions)return;
 try{
  var token=await getMembershipAccessToken();
  if(!token){cardInstructions.textContent='برای دریافت اطلاعات کارت مقصد و ثبت انتقال، ابتدا وارد حساب کاربری شوید.';if(cardTransferForm)cardTransferForm.hidden=true;return}
  var response=await fetch(API_BASE+'/api/billing/payment-instructions',{method:'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
  var data=await response.json().catch(function(){return{}});
  if(!response.ok||!data.available||!data.instructions)throw new Error('card_transfer_not_configured');
  cardInstructions.textContent='بانک: '+data.instructions.bankName+' · به نام: '+data.instructions.cardHolder+' · شماره کارت: '+data.instructions.cardNumber;
  if(cardTransferForm)cardTransferForm.hidden=!data.submissionEnabled;
  if(!data.submissionEnabled)cardInstructions.textContent+=' · ثبت درخواست هنوز فعال نیست؛ فعلاً وجهی انتقال ندهید.';
 }catch(_){cardInstructions.textContent='اطلاعات کارت مقصد در دسترس نیست. تا زمان تکمیل تنظیمات، انتقال وجه انجام ندهید.';if(cardTransferForm)cardTransferForm.hidden=true}
}
if(walletCheckoutButton)walletCheckoutButton.addEventListener('click',async function(){
 if(!CONFIG.pricingReady||!selectedPlan||selectedPlan==='base'||typeof selectedMonths!=='number')return;
 walletCheckoutButton.disabled=true;walletCheckoutButton.textContent='در حال بررسی موجودی…';
 try{
  var token=await getMembershipAccessToken();if(!token)throw new Error('authentication_required');
  var key=(window.crypto&&typeof window.crypto.randomUUID==='function')?window.crypto.randomUUID():'dy-wallet-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  var response=await fetch(API_BASE+'/api/billing/wallet/checkout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({planId:selectedPlan,months:selectedMonths})});
  var result=await response.json().catch(function(){return{}});
  if(response.status===402&&result.insufficientFunds){if(paymentNote)paymentNote.textContent='موجودی کافی نیست. هزینه: '+money(result.amountToman)+' · موجودی: '+money(result.balanceToman)+'. کیف پول را شارژ کنید.';return}
  if(!response.ok||!result.success)throw new Error(result.error||'wallet_checkout_failed');
  if(paymentNote)paymentNote.textContent='اشتراک با موفقیت از کیف پول پرداخت و فعال شد.';
  if(window.DigiYarMembershipAccess&&typeof window.DigiYarMembershipAccess.refresh==='function')await window.DigiYarMembershipAccess.refresh();
  await loadWalletBalance();
 }catch(_){if(paymentNote)paymentNote.textContent='پرداخت از کیف پول انجام نشد. وضعیت حساب و اتصال سرور را بررسی کنید.'}
 finally{walletCheckoutButton.disabled=false;walletCheckoutButton.textContent='پرداخت اشتراک از کیف پول'}
});
if(cardTransferPanel)cardTransferPanel.addEventListener('click',function(event){
 var button=event.target.closest('[data-card-transfer-purpose]');if(!button)return;
 cardTransferPurpose=button.getAttribute('data-card-transfer-purpose');
 cardTransferPanel.querySelectorAll('[data-card-transfer-purpose]').forEach(function(item){item.setAttribute('aria-pressed',String(item===button))});
 if(topupAmountWrap)topupAmountWrap.hidden=cardTransferPurpose!=='wallet_topup';
 if(topupAmount)topupAmount.required=cardTransferPurpose==='wallet_topup';
 if(cardTransferSubmit)cardTransferSubmit.textContent=cardTransferPurpose==='wallet_topup'?'ثبت درخواست شارژ کیف پول':'ثبت درخواست بررسی انتقال';
});
if(cardTransferForm)cardTransferForm.addEventListener('submit',async function(event){
 event.preventDefault();
 if(!CONFIG.paymentMethods.cardTransfer)return;
 if(cardTransferPurpose==='subscription'&&(!selectedPlan||selectedPlan==='base'||typeof selectedMonths!=='number'))return;
 var transferredAt=new Date(transferDate&&transferDate.value||'');
 if(!Number.isFinite(transferredAt.getTime())){if(paymentNote)paymentNote.textContent='تاریخ و ساعت انتقال را درست وارد کنید.';return}
 var amount=cardTransferPurpose==='wallet_topup'?Number(topupAmount&&topupAmount.value):null;
 if(cardTransferPurpose==='wallet_topup'&&(!Number.isSafeInteger(amount)||amount<10000||amount>1000000000)){if(paymentNote)paymentNote.textContent='مبلغ شارژ باید بین ۱۰ هزار تا یک میلیارد تومان باشد.';return}
 if(cardTransferSubmit){cardTransferSubmit.disabled=true;cardTransferSubmit.textContent='در حال ثبت درخواست…'}
 try{
  var token=await getMembershipAccessToken();if(!token)throw new Error('authentication_required');
  var key=(window.crypto&&typeof window.crypto.randomUUID==='function')?window.crypto.randomUUID():'dy-transfer-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  var body={requestType:cardTransferPurpose,amountToman:amount,planId:cardTransferPurpose==='subscription'?selectedPlan:null,months:cardTransferPurpose==='subscription'?selectedMonths:null,bankTrackingCode:String(transferReference.value||'').trim(),payerName:String(transferPayer.value||'').trim(),transferredAt:transferredAt.toISOString(),note:String(transferNote&&transferNote.value||'').slice(0,500)};
  var response=await fetch(API_BASE+'/api/billing/card-transfer',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(body)});
  var result=await response.json().catch(function(){return{}});
  if(!response.ok||!result.success)throw new Error(result.error||'transfer_request_failed');
  if(paymentNote)paymentNote.textContent='درخواست با موفقیت ثبت شد و در انتظار بررسی دستی است. تا تأیید مدیر، موجودی یا اشتراک تغییر نمی‌کند.';
  cardTransferForm.reset();cardTransferPurpose='subscription';
  if(topupAmountWrap)topupAmountWrap.hidden=true;
  cardTransferPanel.querySelectorAll('[data-card-transfer-purpose]').forEach(function(item){item.setAttribute('aria-pressed',String(item.getAttribute('data-card-transfer-purpose')==='subscription'))});
 }catch(_){if(paymentNote)paymentNote.textContent='ثبت درخواست انتقال انجام نشد. اطلاعات واردشده و اتصال حساب را بررسی کنید.'}
 finally{if(cardTransferSubmit){cardTransferSubmit.disabled=false;cardTransferSubmit.textContent=cardTransferPurpose==='wallet_topup'?'ثبت درخواست شارژ کیف پول':'ثبت درخواست بررسی انتقال'}}
});
if(checkoutButton)checkoutButton.addEventListener('click',async function(){
 if(!CONFIG.paymentEnabled){if(paymentNote)paymentNote.textContent='پرداخت و فعال‌سازی اشتراک تا تکمیل احراز هویت و اتصال امن سرور غیرفعال است.';return;}
 if(!selectedPlan||selectedPlan==='base'||!selectedMonths||typeof selectedMonths!=='number')return;
 checkoutButton.disabled=true;checkoutButton.textContent='در حال آماده‌سازی پرداخت…';
 try{
  var token=await getMembershipAccessToken();
  if(!token){if(paymentNote)paymentNote.textContent='برای پرداخت باید ابتدا وارد حساب کاربری تأییدشده شوی. اتصال ورود و احراز هویت هنوز در این نسخه فعال نشده است.';return;}
  var key=(window.crypto&&typeof window.crypto.randomUUID==='function')?window.crypto.randomUUID():'dy-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  var response=await fetch(API_BASE+'/api/membership/checkout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({planId:selectedPlan,months:selectedMonths})});
  var result=await response.json().catch(function(){return{}});
  if(!response.ok||!result.checkoutUrl)throw new Error(result.error||'checkout_failed');
  var url=new URL(result.checkoutUrl);
  if(!['www.zarinpal.com','sandbox.zarinpal.com'].includes(url.hostname)||!url.pathname.startsWith('/pg/StartPay/'))throw new Error('invalid_checkout_url');
  window.location.assign(url.href);
 }catch(error){if(paymentNote)paymentNote.textContent='آغاز پرداخت انجام نشد. وضعیت اتصال حساب، سرویس پرداخت و تنظیمات سرور باید بررسی شود.';}
 finally{checkoutButton.disabled=false;checkoutButton.textContent='ادامه و ورود به درگاه زرین‌پال';}
});

function open(){page.hidden=false;page.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';var content=page.querySelector('.dy-membership-page-content');if(content)content.scrollTop=0;var back=page.querySelector('[data-membership-back]');if(back)back.focus({preventScroll:true})}
function close(){page.hidden=true;page.setAttribute('aria-hidden','true');document.body.style.overflow=''}
page.addEventListener('click',function(e){if(e.target.closest('[data-membership-back]'))close()});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!page.hidden)close()});
function popupMarkup(){return '<div class="dy-membership-popup-backdrop" data-membership-popup><section class="dy-membership-popup" role="dialog" aria-modal="true" aria-label="ارتقای حساب کاربری"><button type="button" class="dy-membership-popup-close" data-membership-popup-close aria-label="بستن پیشنهاد">×</button><span class="dy-membership-popup-icon" aria-hidden="true">✦</span><strong>خرید هوشمند، یک قدم جلوتر!</strong><small>قدرت امکانات حرفه‌ای و تجاری دیجی‌یار رو تجربه کن</small><button type="button" class="dy-membership-popup-action" data-open-membership>ارتقای حساب من ‹</button></section></div>'}
var promoTimer=0,popupTimer=0,lastTarget=null;
function closePromo(){if(popupTimer)clearTimeout(popupTimer);popupTimer=0;var popup=document.querySelector('.dy-membership-popup-backdrop');if(popup)popup.remove()}
function showPromo(){closePromo();document.body.insertAdjacentHTML('beforeend',popupMarkup());popupTimer=setTimeout(closePromo,10000)}
var lastQuotaPopupAt=0;
function quotaPopupMarkup(detail){
 var quota=detail.quota||{},plan=quota.planId||'base',unlimited=!!quota.unlimited||plan==='professional'||plan==='commercial';
 var daily=Number(quota.dailyUsed||0),monthly=Number(quota.monthlyUsed||0);
 var body=unlimited?'اشتراک '+(plan==='commercial'?'تجاری':'حرفه‌ای')+' فعال است؛ جست‌وجوی تو بدون محدودیت سهمیه ادامه دارد.':
  (detail.quotaAllowed===false?'سهمیه جست‌وجوی پایه تکمیل شده است.':'مصرف سهمیه پایه پس از این جست‌وجو:');
 var stats=unlimited?'':('<div class="dy-quota-popup-stats"><span>امروز <b>'+fmt.format(daily)+' از ۱۰</b></span><span>این ماه <b>'+fmt.format(monthly)+' از ۱۰۰</b></span></div>');
 return '<div class="dy-membership-popup-backdrop" data-membership-popup><section class="dy-membership-popup dy-quota-popup" role="dialog" aria-modal="true" aria-label="وضعیت سهمیه جست‌وجو"><button type="button" class="dy-membership-popup-close" data-membership-popup-close aria-label="بستن">×</button><span class="dy-membership-popup-icon" aria-hidden="true">⌕</span><strong>وضعیت سهمیه جست‌وجوی تو</strong><small>'+body+'</small>'+stats+'<button type="button" class="dy-membership-popup-action" data-open-membership>'+(unlimited?'مشاهده جزئیات اشتراک':'مشاهده و ارتقای اشتراک')+' ‹</button></section></div>';
}
function showQuotaPopup(detail){
 if(!detail||!detail.quota)return;
 closePromo();lastQuotaPopupAt=Date.now();
 document.body.insertAdjacentHTML('beforeend',quotaPopupMarkup(detail));
 popupTimer=setTimeout(closePromo,9000);
}
function schedulePromo(target){if(!target||!target.isConnected)return;lastTarget=target;if(promoTimer)clearTimeout(promoTimer);closePromo();promoTimer=setTimeout(function(){if(lastTarget&&lastTarget.isConnected)showPromo()},3000)}
function isVisible(el){return !!(el&&!el.hidden&&el.getClientRects().length)}
function hasResultData(detail){
 if(detail&&((Array.isArray(detail.products)&&detail.products.length)||(Array.isArray(detail.stores)&&detail.stores.length)))return true;
 var assistant=window.DigiYarHooshyarAssistant;if(assistant&&typeof assistant.getState==='function'){try{var state=assistant.getState();if(state&&((state.products&&state.products.length)||(state.stores&&state.stores.length)))return true}catch(_){}}
 var selectors='.digiyar-product-card,.product-card,.recommendation,.recommendations > *,[data-product-id],.v9-assistant-result,.store-result,.v8-store-result,.v7-store-card';return Array.from(document.querySelectorAll(selectors)).some(function(el){return isVisible(el)});
}
function handleHooshyarResults(event){var detail=event&&event.detail;if(event&&event.type==='digiyar:v9-assistant-results'&&detail&&detail.quota){renderQuotaSummary(detail.quota,detail.quotaAllowed);showQuotaPopup(detail);return}if(Date.now()-lastQuotaPopupAt<12000)return;if(!hasResultData(detail))return;schedulePromo(document.body)}
document.addEventListener('click',function(e){if(e.target.closest('[data-membership-popup-close]')){closePromo();return}if(e.target.closest('[data-open-membership]')){closePromo();open()}});
['digiyar:hooshyar-results-ready','digiyar:v9-assistant-results','digiyar:v7-product-results-ready','digiyar:v7-product-results','digiyar:product-results-ready'].forEach(function(name){window.addEventListener(name,handleHooshyarResults)});
updateCost();
renderPricingOverview();
loadDynamicPricing();
var returnStatus=new URLSearchParams(window.location.search).get('membership_payment');
if(returnStatus){
 open();
 var returnMessages={success:'پرداخت با موفقیت تأیید شد و اشتراک در حساب ثبت شده است.',cancelled:'پرداخت توسط کاربر لغو شد؛ اشتراکی فعال نشد.',failed:'پرداخت ناموفق بود؛ اشتراکی فعال نشد.',expired:'مهلت پرداخت پایان یافته است.',verification_error:'تأیید تراکنش با خطا روبه‌رو شد؛ وضعیت پرداخت باید از سرور بررسی شود.',unavailable:'سرویس پرداخت موقتاً در دسترس نیست.',not_found:'سفارش پرداخت پیدا نشد.'};
 if(paymentNote)paymentNote.textContent=returnMessages[returnStatus]||'نتیجهٔ بازگشت از درگاه دریافت شد.';
}
window.DigiYarMembershipOpen=open;window.DigiYarMembershipClose=close;
window.DigiYarMembershipPlans=Object.freeze({version:CONFIG.version,pricingStatus:CONFIG.pricingStatus,paymentEnabled:CONFIG.paymentEnabled,getPlans:function(){return JSON.parse(JSON.stringify(CONFIG.plans))},getSelectedPlan:function(){return selectedPlan},getSelectedDuration:function(){return selectedMonths}});
})();
