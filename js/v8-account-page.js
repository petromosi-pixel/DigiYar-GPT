/* DigiYar V8 Account Page — full-screen account experience */
(function(){
'use strict';
const PROFILE_KEYS=['digiyar-account-profile-v1','digiyar-v5-profile'];
const ADDRESS_KEY='digiyar-account-addresses-v1';
function activeUserId(){const s=window.DigiYarAuth&&window.DigiYarAuth.getState?window.DigiYarAuth.getState():null;return s&&s.signedIn&&s.userId?String(s.userId):'';}
function scopedKey(key){const id=activeUserId();return id?key+':'+id:key;}
const $=(s,r=document)=>r.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function readProfile(){if(!activeUserId())return{};for(const k of PROFILE_KEYS){try{const p=JSON.parse(localStorage.getItem(scopedKey(k))||'null');if(p&&typeof p==='object')return p}catch(e){}}return{}}
function saveProfile(p){if(!activeUserId())return;PROFILE_KEYS.forEach(k=>localStorage.setItem(scopedKey(k),JSON.stringify(p)))}
function readAddresses(){if(!activeUserId())return[];try{const a=JSON.parse(localStorage.getItem(scopedKey(ADDRESS_KEY))||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function saveAddresses(a){if(activeUserId())localStorage.setItem(scopedKey(ADDRESS_KEY),JSON.stringify(a))}
function mount(){
 if($('#dyAccountPage'))return;
 const main=$('main.app-shell'),nav=$('#v6FooterNav'),sheet=$('.v6-nav-sheet'),backdrop=$('.v6-nav-backdrop');
 if(!main)return;
 const p=readProfile();
 const style=document.createElement('style');style.id='dyac-style';style.textContent=`
#dyAccountPage{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;overflow:hidden;background:var(--dy-page,#fff);color:var(--dy-text,#24334c);font-family:inherit;direction:rtl}
#dyAccountPage[hidden]{display:none!important}.dyac-top{height:58px;flex:0 0 58px;display:flex;align-items:center;gap:12px;padding:0 14px;border-bottom:1px solid var(--dy-border,#e3e9f2);background:var(--dy-surface,#fff)}
.dyac-top strong{font-size:15px;flex:1}.dyac-top strong b{color:#e31850}.dyac-back,.dyac-support{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}.dyac-back{font-size:25px}.dyac-support{font-size:12px;color:var(--dy-primary,#2a4169)}
.dyac-profilebar{display:flex;align-items:center;gap:11px;padding:14px 16px;border-bottom:1px solid var(--dy-border,#e3e9f2)}.dyac-avatar{width:48px;height:48px;flex:0 0 48px;border-radius:50%;overflow:hidden;background:var(--dy-control,#edf2fa);display:grid;place-items:center;font-size:25px}.dyac-avatar img{width:100%;height:100%;object-fit:cover}.dyac-identity{display:grid;gap:4px;flex:1;min-width:0}.dyac-identity strong{font-size:14px}.dyac-identity small{font-size:11px;color:var(--dy-muted,#718096);overflow:hidden;text-overflow:ellipsis}.dyac-profilebar>button{border:0;background:transparent;color:var(--dy-text,#24334c);font-size:18px;padding:8px}
.dyac-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border-bottom:1px solid var(--dy-border,#e3e9f2);background:var(--dy-surface,#fff)}.dyac-tabs button{min-width:0;padding:13px 2px 11px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dy-muted,#667085);font:inherit;font-size:11px;white-space:nowrap}.dyac-tabs button.active{color:var(--dy-text,#24334c);font-weight:800;border-bottom-color:var(--dy-primary,#2a4169)}
.dyac-content{flex:1;overflow:auto;overscroll-behavior:contain;padding:18px 16px calc(28px + env(safe-area-inset-bottom));}.dyac-content h2{font-size:15px;margin:0 0 12px}.dyac-content h2:not(:first-child){margin-top:22px}
.dyac-card{border:1px solid var(--dy-border,#e3e9f2);border-radius:13px;background:var(--dy-surface,#fff);padding:13px;margin-bottom:12px}.dyac-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}.dyac-form label{display:grid;gap:6px;font-size:12px;font-weight:700;min-width:0}.dyac-form input,.dyac-form textarea{width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--dy-border,#d6dfec);border-radius:9px;padding:11px;background:var(--dy-control,#fff);color:var(--dy-text,#24334c);font:inherit;font-size:12px}.dyac-form .wide{grid-column:1/-1}.dyac-primary{grid-column:1/-1;border:0;border-radius:9px;background:#e31850;color:#fff;padding:12px;font:inherit;font-size:13px;font-weight:800;cursor:pointer}.dyac-note{padding:12px;border-radius:11px;background:var(--dy-control,#f4f6fa);font-size:11px;line-height:1.9;color:var(--dy-muted,#667085)}
.dyac-empty{min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:24px;border:1px solid var(--dy-border,#e3e9f2);border-radius:13px}.dyac-empty>span{font-size:48px;color:#aab4c3}.dyac-empty strong{font-size:14px}.dyac-empty small{font-size:11px;line-height:1.9;color:var(--dy-muted,#718096);max-width:320px}
.dyac-add{width:100%;margin:12px 0}.dyac-address>p{font-size:12px;line-height:1.9}.dyac-address small{font-size:11px;color:var(--dy-muted,#718096)}.dyac-danger{display:block;margin-top:10px;border:0;background:transparent;color:#c62828;font:inherit;font-size:12px}
.dyac-security p{font-size:12px;line-height:1.9;color:var(--dy-muted,#667085)}.dyac-row{display:flex;justify-content:space-between;gap:8px;padding:11px 0;border-top:1px solid var(--dy-border,#e3e9f2);font-size:11px}.dyac-row b{font-weight:700}
.dyac-membership-card{display:grid;gap:12px}.dyac-membership-plan{display:flex;align-items:center;justify-content:space-between;gap:10px}.dyac-membership-plan strong{font-size:16px}.dyac-membership-status{font-size:11px;color:var(--dy-muted,#718096)}.dyac-membership-features{display:grid;gap:8px;margin:0;padding:0;list-style:none}.dyac-membership-features li{font-size:12px;line-height:1.8}.dyac-membership-features li:before{content:'✓';color:#16a36a;font-weight:900;margin-left:7px}.dyac-membership-action{width:100%;border:0;border-radius:10px;background:#e31850;color:#fff;padding:12px;font:inherit;font-weight:800;cursor:pointer}.dyac-membership-loading{font-size:12px;color:var(--dy-muted,#718096);text-align:center;padding:16px}
.dyac-faq details{padding:13px 2px;border-bottom:1px solid var(--dy-border,#e3e9f2)}.dyac-faq details:last-child{border:0}.dyac-faq summary{font-size:13px;font-weight:750}.dyac-faq p{font-size:12px;line-height:1.9;color:var(--dy-muted,#667085)}
body.v6-dark #dyAccountPage{--dy-page:#101827;--dy-surface:#182437;--dy-control:#111b2b;--dy-text:#e7edf7;--dy-muted:#aab6c8;--dy-border:#35445a;--dy-primary:#9db7e8}
@media(max-width:380px){.dyac-content{padding-left:12px;padding-right:12px}.dyac-form{grid-template-columns:1fr}.dyac-form .wide{grid-column:auto}.dyac-tabs button{font-size:10px}}
`;document.head.appendChild(style);
 const page=document.createElement('section');page.id='dyAccountPage';page.dir='rtl';page.setAttribute('aria-label','حساب کاربری دیجی‌یار');
 page.innerHTML='<header class="dyac-top"><button type="button" class="dyac-back" data-back aria-label="بازگشت">→</button><strong>حساب کاربری <b>دیجی‌یار</b></strong><button type="button" class="dyac-support" data-tab="support">پشتیبانی</button></header><div class="dyac-profilebar"><div class="dyac-avatar">'+(p.avatarData?'<img src="'+esc(p.avatarData)+'" alt="عکس پروفایل">':'<span>👤</span>')+'</div><div class="dyac-identity"><strong>'+esc(p.name||'کاربر دیجی‌یار')+'</strong><small>'+esc(p.phone||'برای تکمیل حساب، اطلاعات فردی را وارد کن')+'</small></div><button type="button" data-photo>✎</button><input type="file" accept="image/*" hidden data-photo-input></div><nav class="dyac-tabs" aria-label="بخش‌های حساب"><button class="active" data-tab="account">حساب کاربری</button><button data-tab="personal">اطلاعات فردی</button><button data-tab="addresses">آدرس‌ها</button><button data-tab="membership">اشتراک</button><button data-tab="finance">مالی</button></nav><div class="dyac-content" id="dyacContent"></div>';
 document.body.appendChild(page);
 const oldMainHidden=main.hidden,oldNavHidden=nav?nav.hidden:false;
 main.hidden=true;if(nav){nav.hidden=true;nav.style.setProperty('display','none','important');}if(sheet){sheet.classList.remove('is-open')}if(backdrop){backdrop.classList.remove('is-open')}
 page.dataset.oldMainHidden=String(oldMainHidden);page.dataset.oldNavHidden=String(oldNavHidden);page.dataset.oldNavDisplay=nav?nav.style.display:'';
 page.addEventListener('click',e=>{if(e.target.closest('[data-refund-refresh]')){loadRefundAccount($('#dyacRefundAccountPanel',page));return;}
  const back=e.target.closest('[data-back]');if(back){close();return}
  const tab=e.target.closest('[data-tab]');if(tab){render(tab.dataset.tab);return}
  if(e.target.closest('[data-upgrade-membership]')){if(typeof window.DigiYarMembershipOpen==='function')window.DigiYarMembershipOpen();return}
  if(e.target.closest('[data-wallet-refresh]')){loadWallet($('#dyacWalletPanel',page));return}
  if(e.target.closest('[data-photo]')){$('[data-photo-input]',page).click();return}
  const del=e.target.closest('[data-address-delete]');if(del){const a=readAddresses();a.splice(Number(del.dataset.addressDelete),1);saveAddresses(a);render('addresses');return}
  if(e.target.closest('[data-address-add]')){$('#dyacAddressForm',page).hidden=false;return}
 });
 page.addEventListener('change',e=>{
  if(e.target.matches('[data-photo-input]')){const f=e.target.files&&e.target.files[0];if(!f)return;if(!f.type.startsWith('image/')){alert('فایل تصویری معتبر انتخاب کن.');return}if(f.size>3*1024*1024){alert('حجم عکس باید کمتر از ۳ مگابایت باشد.');return}const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),sc=Math.min(1,360/Math.max(im.width,im.height));c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const pr=readProfile();pr.avatarData=c.toDataURL('image/jpeg',.8);saveProfile(pr);const a=$('.dyac-avatar',page);a.innerHTML='<img src="'+pr.avatarData+'" alt="عکس پروفایل">';if(typeof window.syncFooterAccountAvatar==='function')window.syncFooterAccountAvatar();else{const b=$('#v6FooterNav [data-v6-action="account"]');if(b){const im=document.createElement('img');im.className='v6-footer-account-avatar';im.src=pr.avatarData;const svg=b.querySelector('svg');if(svg)svg.style.display='none';b.insertBefore(im,svg||null)}}};im.src=rd.result};rd.readAsDataURL(f)}
 });
 page.addEventListener('submit',e=>{
  if(e.target.matches('[data-profile-form]')){e.preventDefault();if(!activeUserId()){notice('برای ذخیره اطلاعات ابتدا وارد حساب شو.');return;}const f=e.target,pr=readProfile();['name','family','phone','email','nationalCode','birthDate'].forEach(k=>pr[k]=f.elements[k].value.trim());const b=f.querySelector('[type="submit"]');if(b){b.disabled=true;b.textContent='در حال ذخیره…';}
   fetch('/api/account/profile',{method:'PATCH',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({displayName:(pr.name+' '+pr.family).trim(),phone:pr.phone,birthDate:pr.birthDate})})
    .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'profile_save_failed');return d;})
    .then(()=>{saveProfile(pr);$('.dyac-identity strong',page).textContent=(pr.name+' '+pr.family).trim()||'کاربر دیجی‌یار';$('.dyac-identity small',page).textContent=pr.phone||'اطلاعات تماس ثبت نشده';notice('اطلاعات اصلی حساب در سرور ذخیره شد.');})
    .catch(()=>notice('ذخیره در سرور انجام نشد؛ اطلاعات این فرم تغییر نکرد. اتصال حساب را بررسی کن.'))
    .finally(()=>{if(b){b.disabled=false;b.textContent='ذخیره اطلاعات';}});
  }
  if(e.target.matches('[data-address-form]')){e.preventDefault();if(!activeUserId()){notice('برای ذخیره نشانی ابتدا وارد حساب شو.');return;}const f=e.target,a=readAddresses();a.push({name:f.elements.name.value.trim(),phone:f.elements.phone.value.trim(),province:f.elements.province.value.trim(),city:f.elements.city.value.trim(),postal:f.elements.postal.value.trim(),address:f.elements.address.value.trim()});saveAddresses(a);render('addresses');}
  if(e.target.matches('[data-wallet-topup]')){e.preventDefault();if(!activeUserId()){notice('برای ثبت درخواست شارژ ابتدا وارد حساب شو.');return;}const f=e.target,b=f.querySelector('[type="submit"]'),date=new Date(f.elements.transferredAt.value),amount=Number(f.elements.amountToman.value);if(!Number.isFinite(date.getTime())){notice('تاریخ و ساعت انتقال معتبر نیست.');return;}if(!Number.isSafeInteger(amount)||amount<10000||amount>1000000000){notice('مبلغ شارژ باید بین ۱۰ هزار تا یک میلیارد تومان باشد.');return;}if(b){b.disabled=true;b.textContent='در حال ثبت درخواست…';}const key=window.crypto&&window.crypto.randomUUID?window.crypto.randomUUID():'dy-topup-'+Date.now()+'-'+Math.random().toString(36).slice(2);fetch('/api/billing/card-transfer',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({requestType:'wallet_topup',amountToman:amount,bankTrackingCode:f.elements.bankTrackingCode.value.trim(),payerName:f.elements.payerName.value.trim(),transferredAt:date.toISOString(),note:f.elements.note.value.trim()})}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok||!d.success)throw new Error(d.error||'topup_request_failed');return d;}).then(()=>{notice('درخواست شارژ ثبت شد و در انتظار بررسی مدیر است. تا تأیید نهایی، موجودی کیف پول تغییر نمی‌کند.');f.reset();}).catch(()=>notice('ثبت درخواست شارژ انجام نشد. اتصال حساب و اطلاعات انتقال را بررسی کن.')).finally(()=>{if(b){b.disabled=false;b.textContent='ثبت درخواست شارژ';}});}
  if(e.target.matches('[data-refund-account]')){
   e.preventDefault();
   if(!activeUserId()){notice('برای ثبت حساب بازپرداخت ابتدا وارد حساب شو.');return;}
   const f=e.target,b=f.querySelector('[type="submit"]');
   const payload={accountHolderName:f.elements.accountHolderName.value.trim(),bankName:f.elements.bankName.value.trim(),cardNumber:f.elements.cardNumber.value.replace(/\D/g,''),iban:f.elements.iban.value.replace(/\s+/g,'').toUpperCase()};
   if(b){b.disabled=true;b.textContent='در حال ذخیره…';}
   fetch('/api/account/profile?resource=refund-bank-account',{method:'PUT',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)})
    .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'refund_account_save_failed');return d;})
    .then(d=>{const p=$('#dyacRefundAccountPanel',page);if(p){p.innerHTML='<div class="dyac-row"><span>کارت ثبت‌شده</span><b>'+esc(d.account.cardNumberMasked)+'</b></div><div class="dyac-row"><span>شبای ثبت‌شده</span><b>'+esc(d.account.ibanMasked)+'</b></div><div class="dyac-row"><span>بانک</span><b>'+esc(d.account.bankName)+'</b></div><p class="dyac-note">اطلاعات حساب بازپرداخت ذخیره شد. برای ویرایش، فرم را دوباره باز کن.</p><button type="button" class="dyac-primary" data-refund-refresh>ویرایش اطلاعات</button>';}notice('حساب بانکی بازپرداخت با موفقیت ذخیره شد.');})
    .catch(()=>notice('ذخیره حساب بازپرداخت ناموفق بود؛ شماره کارت و شبای واردشده را بررسی کن.'))
    .finally(()=>{if(b){b.disabled=false;b.textContent='ذخیره حساب بازپرداخت';}});
  }
 });
 function notice(t){const n=$('.dyac-notice',page);if(n)n.textContent=t}
 function hydrateAccountProfile(){
  const state=window.DigiYarAuth&&window.DigiYarAuth.getState?window.DigiYarAuth.getState():null;
  if(!state||!state.signedIn||!state.userId){$('.dyac-identity strong',page).textContent='کاربر دیجی‌یار';$('.dyac-identity small',page).textContent='برای تکمیل حساب، وارد شو';$('.dyac-avatar',page).textContent='👤';return;}
  const userId=String(state.userId);
  fetch('/api/account/profile',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}})
   .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'profile_load_failed');return d;})
   .then(d=>{
    const current=window.DigiYarAuth&&window.DigiYarAuth.getState?window.DigiYarAuth.getState():null;
    if(!current||!current.signedIn||String(current.userId)!==userId||!d.profile)return;
    const server=d.profile,pr=readProfile(),parts=String(server.displayName||'').trim().split(/\s+/);
    if(server.displayName){pr.name=parts.shift()||'';pr.family=parts.join(' ');}
    if(server.email)pr.email=server.email;
    if(server.phone)pr.phone=server.phone;
    if(server.birthDate)pr.birthDate=server.birthDate;
    if(server.avatarUrl)pr.avatarData=server.avatarUrl;
    saveProfile(pr);
    const form=$('[data-profile-form]',page);
    if(form)['name','family','phone','email','birthDate'].forEach(k=>{if(form.elements[k])form.elements[k].value=pr[k]||'';});
    $('.dyac-identity strong',page).textContent=(pr.name+' '+pr.family).trim()||server.email||'کاربر دیجی‌یار';
    $('.dyac-identity small',page).textContent=pr.phone||server.email||'حساب تأییدشده';
    if(server.avatarUrl){const avatar=$('.dyac-avatar',page);avatar.innerHTML='<img src="'+esc(server.avatarUrl)+'" alt="عکس پروفایل">';}if(typeof window.syncFooterAccountAvatar==='function')window.syncFooterAccountAvatar();
   }).catch(()=>{});
 }
 page.addEventListener('digiyar:auth-state-changed',hydrateAccountProfile);
 page.addEventListener('digiyar:account-data-cleared',function(){render('account');});
 function loadPaymentInstructions(panel){
  if(!panel)return;
  panel.innerHTML='<p class="dyac-membership-loading">در حال دریافت اطلاعات کارت مقصد…</p>';
  fetch('/api/billing/payment-instructions',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}})
   .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'payment_instructions_failed');return d;})
   .then(d=>{
    const form=$('[data-wallet-topup]',page),card=form&&form.closest('.dyac-card');
    if(!d.available||!d.instructions){
     panel.innerHTML='<p class="dyac-note">اطلاعات کارت مقصد هنوز در سرور تنظیم نشده است؛ ثبت درخواست شارژ تا آن زمان غیرفعال می‌ماند.</p>';
     if(card)card.hidden=true;
     return;
    }
    if(card)card.hidden=false;
    const x=d.instructions;
    panel.innerHTML='<div class="dyac-row"><span>بانک</span><b>'+esc(x.bankName)+'</b></div><div class="dyac-row"><span>صاحب کارت</span><b>'+esc(x.cardHolder)+'</b></div><div class="dyac-row"><span>شماره کارت مقصد</span><b dir="ltr">'+esc(x.cardNumber)+'</b></div><p class="dyac-note">پس از انتقال وجه به کارت بالا، اطلاعات تراکنش را در فرم زیر ثبت کن.</p>';
   })
   .catch(()=>{panel.innerHTML='<p class="dyac-note">دریافت اطلاعات کارت مقصد ممکن نشد؛ فعلاً درخواست شارژ ثبت نکن.</p>';const form=$('[data-wallet-topup]',page),card=form&&form.closest('.dyac-card');if(card)card.hidden=true;});
 }
 function loadRefundAccount(panel){
  if(!panel)return;
  panel.innerHTML='<p class="dyac-membership-loading">در حال بررسی حساب بازپرداخت…</p>';
  fetch('/api/account/profile?resource=refund-bank-account',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}})
   .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'refund_account_load_failed');return d;})
   .then(d=>{
    const a=d.account;
    panel.innerHTML=(a?'<div class="dyac-row"><span>کارت ثبت‌شده</span><b>'+esc(a.cardNumberMasked)+'</b></div><div class="dyac-row"><span>شبای ثبت‌شده</span><b>'+esc(a.ibanMasked)+'</b></div><div class="dyac-row"><span>بانک</span><b>'+esc(a.bankName)+'</b></div><p class="dyac-note">برای تغییر اطلاعات، شماره کارت و شبا را دوباره وارد کن.</p>':'<p class="dyac-note">هنوز حسابی برای بازپرداخت ثبت نشده است.</p>')+
    '<form data-refund-account class="dyac-form"><label>نام صاحب حساب<input name="accountHolderName" maxlength="120" autocomplete="name" required></label><label>نام بانک<input name="bankName" maxlength="80" required></label><label>شماره کارت ۱۶ رقمی<input name="cardNumber" inputmode="numeric" autocomplete="off" maxlength="19" required></label><label>شماره شبای ایران (IR و ۲۴ رقم)<input name="iban" inputmode="text" autocomplete="off" maxlength="26" placeholder="IR000000000000000000000000" required></label><button class="dyac-primary" type="submit">ذخیره حساب بازپرداخت</button></form>';
   })
   .catch(()=>{panel.innerHTML='<p class="dyac-note" role="status">دریافت اطلاعات حساب بازپرداخت ناموفق بود.</p><button type="button" class="dyac-primary" data-refund-refresh>تلاش دوباره</button>';});
 }
 function loadWallet(panel){if(!panel)return;panel.innerHTML='<p class="dyac-membership-loading" role="status">در حال دریافت موجودی و تراکنش‌ها…</p>';fetch('/api/billing/wallet',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}}).then(async function(r){const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(d.error||'wallet_request_failed');e.status=r.status;throw e;}return d;}).then(function(d){const amount=Number(d.balanceToman||0).toLocaleString('fa-IR');const entries=Array.isArray(d.entries)?d.entries:[];panel.innerHTML='<div class="dyac-row"><span>موجودی کیف پول</span><b>'+esc(amount)+' تومان</b></div><h3 style="font-size:13px;margin:14px 0 8px">سوابق تراکنش</h3>'+(entries.length?entries.map(function(x){const label=esc(x.description||x.title||x.type||'تراکنش');const value=Number(x.amount_toman??x.amountToman??x.amount??0);const date=x.created_at||x.createdAt||x.occurred_at||'';return '<div class="dyac-row"><span>'+label+(date?' <small>'+esc(new Date(date).toLocaleString('fa-IR'))+'</small>':'')+'</span><b>'+esc(value.toLocaleString('fa-IR'))+' تومان</b></div>';}).join(''):'<p class="dyac-note">تراکنشی برای این حساب ثبت نشده است.</p>')+'<button type="button" class="dyac-primary" data-wallet-refresh>بازخوانی کیف پول</button>';}).catch(function(e){const msg=e.status===401?'برای مشاهدهٔ کیف پول ابتدا وارد حساب کاربری شو.':e.status===503?'سرویس مالی هنوز در محیط سرور آماده نیست.':'دریافت اطلاعات کیف پول ناموفق بود.';panel.innerHTML='<p class="dyac-note" role="status">'+msg+'</p><button type="button" class="dyac-primary" data-wallet-refresh>تلاش دوباره</button>';});}
 function renderMembership(c){
  c.innerHTML='<h2>اشتراک من</h2><div class="dyac-card dyac-membership-card"><div class="dyac-membership-loading" role="status">در حال بررسی وضعیت اشتراک…</div></div>';
  const card=$('.dyac-membership-card',c);
  const catalog=window.DigiYarMembershipCatalog;const labels=catalog&&catalog.features?Object.keys(catalog.features).reduce(function(out,id){out[id]=catalog.features[id].label;return out;},{}):{};
  function show(message){card.innerHTML='<div class="dyac-note">'+message+'</div><button type="button" class="dyac-membership-action" data-upgrade-membership>مشاهده و ارتقای سطح اشتراک</button>'}
  const access=window.DigiYarMembershipAccess;
  if(!access||typeof access.refresh!=='function'){show('سامانهٔ بررسی اشتراک هنوز بارگذاری نشده است. تا زمان تأیید سرور، هیچ دسترسی پولی باز نمی‌شود.');return}
  access.refresh().then(function(state){
   if(!state||state.status!=='ready'){
    show(state&&state.status==='unauthenticated'?'برای مشاهدهٔ وضعیت اشتراک، ابتدا باید وارد حساب کاربری تأییدشده شوی.':'در حال حاضر امکان دریافت وضعیت اشتراک از سرور وجود ندارد. تا تأیید سرور، دسترسی پولی باز نمی‌شود.');
    return;
   }
   const paid=state.subscription&&state.subscription.active===true;
   const name=state.planLabel||'پایه';
   const period=paid&&state.subscription.endsAt?'اعتبار تا '+new Date(state.subscription.endsAt).toLocaleDateString('fa-IR'):'رایگان و بدون محدودیت زمانی';
   const features=(state.features||[]).map(function(id){return labels[id]||id}).map(function(label){return '<li>'+esc(label)+'</li>'}).join('');
   card.innerHTML='<div class="dyac-membership-plan"><strong>سطح فعلی: '+esc(name)+'</strong><span class="dyac-membership-status">'+(paid?'فعال':'رایگان')+'</span></div><div class="dyac-note">'+esc(period)+'</div><h3 style="font-size:13px;margin:0">امکانات فعال این حساب</h3><ul class="dyac-membership-features">'+(features||'<li>امکانات پایهٔ دیجی‌یار</li>')+'</ul><button type="button" class="dyac-membership-action" data-upgrade-membership>'+(paid?'مشاهده و تمدید یا ارتقای اشتراک':'ارتقای حساب کاربری')+'</button>';
  }).catch(function(){show('دریافت وضعیت اشتراک ناموفق بود. تا زمان تأیید سرور، دسترسی پولی باز نمی‌شود.')});
 }
 function render(tab){
  page.querySelectorAll('.dyac-tabs [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  const c=$('#dyacContent',page),pr=readProfile();
  if(tab==='account'){c.innerHTML='<div id="dyacAuthPanel" data-auth-view="login"></div>';if(window.DigiYarAuth&&typeof window.DigiYarAuth.render==='function')window.DigiYarAuth.render($('#dyacAuthPanel',c));else $('#dyacAuthPanel',c).textContent='سامانه احراز هویت در حال بارگذاری است.';}
  if(tab==='personal'){
   if(!activeUserId()){
    c.innerHTML='<h2>ایجاد حساب کاربری</h2><div class="dyac-card"><div id="dyacSignupPanel" data-auth-view="signup"></div></div><div class="dyac-note">برای ساخت حساب، نام و نام خانوادگی، شماره موبایل، ایمیل و رمز عبور لازم است. تاریخ تولد اختیاری است. تأیید شماره موبایل در این نسخه فعال نیست.</div>';
    if(window.DigiYarAuth&&typeof window.DigiYarAuth.render==='function')window.DigiYarAuth.render($('#dyacSignupPanel',c));
   }else{
    c.innerHTML='<h2>اطلاعات شناسایی</h2><div class="dyac-card"><form data-profile-form class="dyac-form"><label>نام<input name="name" value="'+esc(pr.name)+'" autocomplete="given-name"></label><label>نام خانوادگی<input name="family" value="'+esc(pr.family)+'" autocomplete="family-name"></label><label>کد ملی<input name="nationalCode" value="'+esc(pr.nationalCode)+'" inputmode="numeric"></label><label>تاریخ تولد<input name="birthDate" value="'+esc(pr.birthDate)+'" placeholder="مثلاً ۱۳۷۰/۰۵/۱۲"></label><label>شماره موبایل<input name="phone" value="'+esc(pr.phone)+'" inputmode="tel" autocomplete="tel"></label><label>ایمیل<input name="email" type="email" value="'+esc(pr.email)+'" autocomplete="email"></label><button class="dyac-primary" type="submit">ذخیره اطلاعات</button></form></div><h2>اطلاعات تماس</h2><div class="dyac-note">نام، شماره موبایل و تاریخ تولد در حساب کاربری سرور ذخیره می‌شوند. ایمیل و کد ملی فعلاً فقط روی همین دستگاه نگهداری می‌شوند.</div>';
   }
  }
  if(tab==='addresses'){const a=readAddresses();c.innerHTML='<h2>نشانی‌های من</h2>'+(a.length?a.map((x,i)=>'<article class="dyac-card dyac-address"><strong>'+esc(x.name||'نشانی '+(i+1))+'</strong><p>'+esc(x.province)+'، '+esc(x.city)+'، '+esc(x.address)+'</p><small>کد پستی: '+esc(x.postal||'ثبت نشده')+' | تماس: '+esc(x.phone||'ثبت نشده')+'</small><button type="button" class="dyac-danger" data-address-delete="'+i+'">حذف نشانی</button></article>').join(''):'<div class="dyac-empty"><span>⌖</span><strong>هنوز نشانی‌ای ثبت نکرده‌ای</strong><small>برای دسترسی سریع، نشانی‌های پرکاربردت را اضافه کن.</small></div>')+'<button type="button" class="dyac-primary dyac-add" data-address-add>＋ افزودن نشانی جدید</button><form data-address-form id="dyacAddressForm" class="dyac-card dyac-form" hidden><label>عنوان نشانی<input name="name" placeholder="مثلاً خانه"></label><label>نام تحویل‌گیرنده<input name="phone" placeholder="شماره تماس"></label><label>استان<input name="province" required></label><label>شهر<input name="city" required></label><label>کد پستی<input name="postal" inputmode="numeric"></label><label class="wide">نشانی کامل<textarea name="address" rows="3" required></textarea></label><button class="dyac-primary" type="submit">ذخیره نشانی</button></form>'}
  if(tab==='membership')renderMembership(c);
  if(tab==='finance'){c.innerHTML='<h2>کیف پول و امور مالی</h2><div id="dyacWalletPanel" class="dyac-card"><p class="dyac-membership-loading">در حال دریافت اطلاعات کیف پول…</p></div><h2>کارت مقصد شارژ کیف پول</h2><div id="dyacPaymentInstructionsPanel" class="dyac-card"><p class="dyac-membership-loading">در حال دریافت اطلاعات کارت مقصد…</p></div><h2>افزایش موجودی کیف پول</h2><div class="dyac-card"><p class="dyac-note">شارژ اولیه از طریق کارت‌به‌کارت انجام می‌شود. پس از انتقال وجه، مشخصات تراکنش را ثبت کن. مبلغ فقط پس از بررسی و تأیید مدیر به کیف پول اضافه خواهد شد.</p><form data-wallet-topup class="dyac-form"><label>مبلغ شارژ (تومان)<input name="amountToman" type="number" min="10000" max="1000000000" step="1000" required></label><label>نام پرداخت‌کننده<input name="payerName" minlength="2" maxlength="120" required></label><label>شماره پیگیری انتقال<input name="bankTrackingCode" minlength="4" maxlength="100" required></label><label>تاریخ و ساعت انتقال<input name="transferredAt" type="datetime-local" required></label><label class="wide">توضیحات (اختیاری)<textarea name="note" rows="2" maxlength="500"></textarea></label><button class="dyac-primary" type="submit">ثبت درخواست شارژ</button></form></div><h2>حساب بانکی بازپرداخت</h2><div id="dyacRefundAccountPanel" class="dyac-card"><p class="dyac-membership-loading">در حال دریافت اطلاعات…</p></div><div class="dyac-note">این کارت و شبا فقط برای بازگرداندن وجهی است که هنگام خرید اشتراک از حساب کسر شده اما خرید به علت خطای پرداخت ناموفق مانده است. این اطلاعات برای برداشت یا پرداخت استفاده نمی‌شوند. رمز کارت، CVV2 و تاریخ انقضا را وارد نکن.</div>';loadWallet($('#dyacWalletPanel',page));loadPaymentInstructions($('#dyacPaymentInstructionsPanel',page));loadRefundAccount($('#dyacRefundAccountPanel',page));}
  if(tab==='support')c.innerHTML='<h2>پشتیبانی دیجی‌یار</h2><div class="dyac-card dyac-faq"><details><summary>چطور اطلاعات حسابم را ویرایش کنم؟</summary><p>از زبانه اطلاعات فردی، فیلدها را ویرایش و ذخیره کن.</p></details><details><summary>چطور نشانی اضافه کنم؟</summary><p>به زبانه آدرس‌ها برو و گزینه افزودن نشانی جدید را انتخاب کن.</p></details><details><summary>اطلاعات حساب کجا ذخیره می‌شود؟</summary><p>در نسخه فعلی روی همین دستگاه و مرورگر ذخیره می‌شود.</p></details><details><summary>چطور مشکل را گزارش کنم؟</summary><p>از منوی اصلی دیجی‌یار، بخش حساب من و گزارش مشکل به پشتیبانی را باز کن.</p></details></div>';
  c.scrollTop=0;
 }
 function close(){page.remove();main.hidden=page.dataset.oldMainHidden==='true';if(nav){nav.hidden=page.dataset.oldNavHidden==='true';nav.style.display=page.dataset.oldNavDisplay||'';}}
 window.addEventListener('digiyar:open-signup',function(){if($('#dyAccountPage'))render('personal');});
 render('account');
 fetch('/api/account/profile',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'profile_load_failed');return d;}).then(d=>{if(!d.profile)return;const server=d.profile,pr=readProfile();const parts=String(server.displayName||'').trim().split(/\s+/);if(server.displayName){pr.name=parts.shift()||'';pr.family=parts.join(' ');}if(server.phone)pr.phone=server.phone;if(server.birthDate)pr.birthDate=server.birthDate;saveProfile(pr);const form=$('[data-profile-form]',page);if(form){['name','family','phone','birthDate'].forEach(k=>{if(form.elements[k])form.elements[k].value=pr[k]||'';});}$('.dyac-identity strong',page).textContent=(pr.name+' '+pr.family).trim()||'کاربر دیجی‌یار';$('.dyac-identity small',page).textContent=pr.phone||'اطلاعات تماس ثبت نشده';}).catch(()=>{});
}
document.addEventListener('click',function(e){const b=e.target.closest('#v6FooterNav [data-v6-action="account"]');if(!b)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if($('#dyAccountPage'))return;mount();},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('#dyAccountPage')){$('#dyAccountPage [data-back]')?.click()}});
function openAccountAfterOAuth(){
 const params=new URLSearchParams(window.location.search||'');
 if(params.get('open_account')!=='1')return;
 let opened=false;
 function attempt(){
  if(opened)return;
  const state=window.DigiYarAuth&&window.DigiYarAuth.getState?window.DigiYarAuth.getState():null;
  if(!state||!state.signedIn)return;
  opened=true;
  window.removeEventListener('digiyar:auth-state-changed',attempt);
  mount();
  params.delete('open_account');
  const query=params.toString();
  try{window.history.replaceState({},document.title,window.location.pathname+(query?'?'+query:'')+window.location.hash)}catch(_){}
 }
 window.addEventListener('digiyar:auth-state-changed',attempt);
 attempt();
}
openAccountAfterOAuth();
})();