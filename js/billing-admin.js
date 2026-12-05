(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var authState=$('authState'),content=$('adminContent'),pendingList=$('pendingList'),historyList=$('historyList');
var refreshButton=$('refreshButton'),busy=false;
var number=new Intl.NumberFormat('fa-IR');
function escapeHtml(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]})}
function money(value){return number.format(Number(value)||0)+' تومان'}
function date(value){if(!value)return '—';var d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short'}).format(d)}
function setNotice(message,kind){authState.textContent=message;authState.className='notice'+(kind?' '+kind:'')}
function requestLabel(r){return r.request_type==='wallet_topup'?'شارژ کیف پول':'اشتراک '+(r.plan_id==='commercial'?'تجاری':'حرفه‌ای')+' · '+number.format(r.months||0)+' ماه'}
function renderRequests(items){
 $('pendingCount').textContent=number.format(items.length);$('pendingLabel').textContent=number.format(items.length)+' درخواست';
 if(!items.length){pendingList.innerHTML='<p class="empty-state">در حال حاضر هیچ درخواست پرداختی در صف بررسی نیست.</p>';return}
 pendingList.innerHTML=items.map(function(r){
  return '<article class="request-card" data-request-id="'+escapeHtml(r.id)+'"><div class="request-top"><div><h3>'+escapeHtml(requestLabel(r))+'</h3><small class="count">شناسه: '+escapeHtml(r.id)+'</small></div><strong class="amount">'+money(r.amount_toman)+'</strong></div><div class="meta-grid"><div>نام پرداخت‌کننده: <b>'+escapeHtml(r.payer_name)+'</b></div><div>کد پیگیری: <b>'+escapeHtml(r.bank_tracking_code)+'</b></div><div>زمان انتقال: <b>'+escapeHtml(date(r.transferred_at))+'</b></div><div>ثبت درخواست: <b>'+escapeHtml(date(r.created_at))+'</b></div><div>شناسه کاربر: <b>'+escapeHtml(r.user_id)+'</b></div></div>'+(r.user_note?'<p class="note">توضیحات کاربر: '+escapeHtml(r.user_note)+'</p>':'')+'<div class="actions"><button type="button" class="approve" data-action="approve">تأیید پرداخت</button><button type="button" class="reject" data-action="reject">رد درخواست</button></div></article>';
 }).join('');
}
var eventNames={manual_transfer_approved:'تأیید انتقال وجه',manual_transfer_rejected:'رد انتقال وجه',pricing_updated:'به‌روزرسانی قیمت‌گذاری'};
function renderHistory(items){
 $('historyCount').textContent=number.format(items.length);
 if(!items.length){historyList.innerHTML='<p class="empty-state">هنوز رویداد مدیریتی ثبت نشده است. پس از اولین اقدام، تاریخچه در این بخش نمایش داده می‌شود.</p>';return}
 historyList.innerHTML=items.map(function(e){
  var detail=e.details||{},description=e.target_type==='manual_payment_request'?'درخواست '+e.target_id:(e.target_type==='plan'?'پلن '+e.target_id:'شناسه '+e.target_id);
  var amount=detail.amount_toman?(' · '+money(detail.amount_toman)):'';
  return '<article class="history-row"><div><strong>'+escapeHtml(eventNames[e.event_type]||e.event_type)+'</strong><br><small>'+escapeHtml(description+amount)+' · مدیر: '+escapeHtml(e.admin_user_id||'نامشخص')+'</small></div><time>'+escapeHtml(date(e.created_at))+'</time></article>';
 }).join('');
}
async function load(){
 if(busy)return;busy=true;refreshButton.disabled=true;refreshButton.textContent='در حال دریافت…';
 try{
  var auth=window.DigiYarAuth;
  if(!auth||typeof auth.refresh!=='function'||typeof auth.getState!=='function')throw new Error('auth_unavailable');
  await auth.refresh();
  if(!auth.getState().signedIn)throw new Error('login_required');
  var response=await fetch('/api/billing/admin/review',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
  var data=await response.json().catch(function(){return{}});
  if(response.status===403)throw new Error('admin_forbidden');
  if(response.status===503)throw new Error(data.error||'admin_service_unavailable');
  if(!response.ok)throw new Error(data.error||'admin_load_failed');
  content.hidden=false;setNotice('دسترسی مدیریتی تأیید شد. داده‌ها از سرور دریافت شده‌اند.','success');
  $('connectionState').textContent='متصل';
  renderRequests(Array.isArray(data.requests)?data.requests:[]);
  renderHistory(Array.isArray(data.history)?data.history:[]);
 }catch(error){
  content.hidden=true;
  var messages={auth_unavailable:'سامانه نشست بارگذاری نشده است. صفحه را دوباره باز کنید.',login_required:'ابتدا در نسخه Preview دیجی‌یار وارد حساب مدیریتی شوید، سپس این صفحه را باز کنید.',admin_forbidden:'این حساب در فهرست مدیران مجاز نیست؛ دسترسی رد شد.',admin_service_unavailable:'سرویس مدیریتی یا کلید امن سرور آماده نیست. هیچ تغییری اعمال نشده است.',billing_backend_unavailable:'نشست و مجوز مدیر تأیید شد، اما کلید امن اتصال سرور به Supabase در Preview تنظیم نشده است.'};
  setNotice(messages[error.message]||'دریافت اطلاعات مدیریتی ناموفق بود. اتصال و تنظیمات امن سرور را بررسی کنید.','error');
 }finally{busy=false;refreshButton.disabled=false;refreshButton.textContent='به‌روزرسانی'}
}
async function review(card,approve){
 var id=card.getAttribute('data-request-id'),note='';
 if(!approve){
  note=window.prompt('دلیل رد درخواست را بنویسید (الزامی):','');
  if(note===null)return;
  note=note.trim();if(!note){window.alert('برای رد درخواست، ثبت دلیل الزامی است.');return}
 }else if(!window.confirm('تأیید این پرداخت باعث فعال‌سازی اشتراک یا افزایش موجودی کیف پول می‌شود. از تأیید انتقال واقعی مطمئن هستید؟'))return;
 var buttons=card.querySelectorAll('button');buttons.forEach(function(b){b.disabled=true});
 try{
  var response=await fetch('/api/billing/admin/review',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({requestId:id,approve:approve,adminNote:note})});
  var data=await response.json().catch(function(){return{}});
  if(!response.ok||!data.success)throw new Error(data.error||'review_failed');
  setNotice(approve?'درخواست تأیید شد. اثر مالی فقط از مسیر امن سرور اعمال شد.':'درخواست با دلیل ثبت‌شده رد شد.','success');
  await load();
 }catch(_){buttons.forEach(function(b){b.disabled=false});window.alert('ثبت تصمیم انجام نشد. وضعیت درخواست را دوباره بارگذاری کنید.')}
}
pendingList.addEventListener('click',function(event){
 var button=event.target.closest('button[data-action]');if(!button)return;
 var card=button.closest('[data-request-id]');if(card)review(card,button.getAttribute('data-action')==='approve');
});
refreshButton.addEventListener('click',load);
load();
})();