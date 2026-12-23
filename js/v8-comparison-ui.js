/* DigiYar V7 — comparison UI / product intake */
(function(window,document){
'use strict';
const VERSION='9.0.0-comparison-ui.59';
const MAX=3;
let cardExpanded=false;
function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');}
function norm(v){return String(v==null?'':v).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\u200c]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();}
function toman(v){const n=Number(v);return Number.isFinite(n)&&n>0?new Intl.NumberFormat('fa-IR').format(n)+' تومان':'—';}
function source(){return window.DigiYarV7ProductResultSource;}
function selected(){const s=source();return s&&s.getComparisonProducts?s.getComparisonProducts().slice(0,MAX):[];}
function current(){const s=source(),x=s&&s.get?s.get():null;return x&&Array.isArray(x.products)?x.products:[];}
function producer(){return window.DigiYarV7ProductResultProducer;}
function storeFromUrl(url){try{const h=new URL(url).hostname.replace(/^www\\./,'');if(h.includes('digikala'))return 'دیجی‌کالا';if(h.includes('snappshop'))return 'اسنپ‌شاپ';if(h.includes('torob'))return 'ترب';if(h.includes('basalam'))return 'باسلام';if(h.includes('technolife'))return 'تکنولایف';return h||'فروشگاه';}catch(_){return 'فروشگاه';}}
function cleanClipboardText(v){return String(v||'').replace(/^\s*["']|["']\s*$/g,'').trim();}
function urlFromClipboardHtml(html){try{const box=document.createElement('div');box.innerHTML=String(html||'');const a=box.querySelector('a[href]');const href=a&&a.getAttribute('href');if(href){const u=new URL(href,document.baseURI);if(/^https?:$/i.test(u.protocol))return u.href;}}catch(_){}return '';}
function nameFromUrl(url){try{const u=new URL(url);let s=(u.pathname.split('/').filter(Boolean).pop()||'').replace(/[-_]+/g,' ');s=decodeURIComponent(s).replace(/\b\d{5,}\b/g,'').replace(/\s+/g,' ').trim();return s||u.hostname.replace(/^www\\./,'');}catch(_){return String(url||'').trim();}}
function normalizeDigits(v){return String(v||'').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/,/g,'').replace(/٬/g,'');}
function numeric(v){const m=normalizeDigits(v).match(/-?\d+(?:\\.\d+)?/);return m?Number(m[0]):null;}
function findLocal(name){const q=norm(name);if(!q)return null;const list=current();let p=list.find(x=>norm(x.name||x.title)===q);if(p)return p;const toks=q.split(/\s+/).filter(x=>x.length>1);let best=null,score=0;list.forEach(x=>{const t=norm([x.name,x.brand,x.model].filter(Boolean).join(' '));let s=t.includes(q)?20:0;toks.forEach(k=>{if(t.includes(k))s+=3;});if(s>score){score=s;best=x;}});return best&&score>=6?best:null;}
async function enrich(name,url,store){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),9000);
 let response,data;
 try{
   response=await fetch('/api/product-lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:url}),signal:controller.signal,cache:'no-store'});
   data=await response.json().catch(()=>null);
 }finally{clearTimeout(timer);}
 if(!response.ok||!data||!data.ok||!data.product)throw new Error(data&&data.reason?data.reason:(data&&data.error?data.error:'product_lookup_failed'));
 const p=data.product;
 if(!p.verified||!p.name)throw new Error('product_not_verified');
 return Object.assign({},p,{id:'link|'+url,productId:'link|'+url,comparisonUrl:url,productUrl:url,sourceUrl:url,url:url,link:url,store:p.store||store,source:'external-share',sourcePageUrl:url});
}
function installStyle(){if(document.getElementById('v7-comparison-ui-style'))return;const s=document.createElement('style');s.id='v7-comparison-ui-style';s.textContent=`
#v7ComparisonCard.v7c-simulator-shell{display:block;margin:3mm 0 0;animation:v7ComparisonEnter .55s cubic-bezier(.22,.8,.28,1) both;padding:13px;border:1px solid rgba(42,65,105,.14);border-radius:16px;background:var(--card-bg,#fff);color:var(--text-color,#172033);box-sizing:border-box;box-shadow:0 3px 14px rgba(20,35,60,.06)}
@keyframes v7ComparisonEnter{from{opacity:0;transform:translateY(-18px)}to{opacity:1;transform:translateY(0)}}
#v7ComparisonCard .v7c-card-chevron{color:var(--dy-text,var(--v5-navy,#2a4169))!important}
body.v6-dark #v7ComparisonCard .v7c-card-chevron{color:var(--dy-text,#e8edf5)!important;-webkit-text-fill-color:var(--dy-text,#e8edf5)!important;background:transparent!important;border-color:transparent!important}
#v7ComparisonCard .v7c-product-spec-card{position:relative;margin-top:11px;padding:12px;border:1px solid var(--dy-border,rgba(42,65,105,.14));border-radius:15px;background:var(--dy-surface-raised,var(--card-bg,#fff));color:var(--dy-text,inherit);box-shadow:0 3px 12px rgba(20,35,60,.045)}
#v7ComparisonCard .v7c-spec-top{display:grid;grid-template-columns:66px minmax(0,1fr);gap:10px;align-items:center}
#v7ComparisonCard .v7c-spec-image{width:66px;height:72px;display:grid;place-items:center;overflow:hidden;border-radius:11px;background:var(--dy-control,rgba(42,65,105,.06))}
#v7ComparisonCard .v7c-spec-image img{width:100%;height:100%;object-fit:contain}
#v7ComparisonCard .v7c-spec-image span{font-size:25px;opacity:.35}
#v7ComparisonCard .v7c-spec-identity{min-width:0}
#v7ComparisonCard .v7c-spec-identity h4{font-size:12px;line-height:1.8;font-weight:900}
#v7ComparisonCard .v7c-spec-meta{font-size:10px;line-height:1.7;color:var(--dy-muted,#758196)}
#v7ComparisonCard .v7c-spec-tools{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin-top:7px}
#v7ComparisonCard .v7c-spec-link,#v7ComparisonCard .v7c-spec-remove{display:inline-flex;align-items:center;justify-content:center;padding:6px 9px;border:0;border-radius:8px;background:var(--dy-control,rgba(42,65,105,.08));color:var(--dy-text,inherit);font-size:9px;font-weight:800;text-decoration:none;cursor:pointer}
#v7ComparisonCard .v7c-spec-remove{background:rgba(217,48,37,.09);color:#d93025}
#v7ComparisonCard .v7c-spec-price{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding:9px 10px;border-radius:10px;background:rgba(239,125,0,.09);color:var(--dy-text,inherit);font-size:12px;font-weight:900}
#v7ComparisonCard .v7c-spec-group{border-color:var(--dy-border,rgba(42,65,105,.1));background:var(--dy-surface,var(--card-bg,#fff))}
#v7ComparisonCard .v7c-spec-group-title{background:var(--dy-control,rgba(42,65,105,.06));color:var(--dy-text,inherit)}
#v7ComparisonCard .v7c-spec-row{border-color:var(--dy-border,rgba(42,65,105,.08))}
#v7ComparisonCard .v7c-spec-key{background:var(--dy-control,rgba(42,65,105,.025));color:var(--dy-muted,inherit)}
#v7ComparisonCard .v7c-spec-value{color:var(--dy-text,inherit)}
body.v6-dark #v7ComparisonCard .v7c-product-spec-card{background:var(--dy-surface-raised,#172334);border-color:var(--dy-border,#2a394d);color:var(--dy-text,#e8edf5)}
body.v6-dark #v7ComparisonCard .v7c-spec-group{background:var(--dy-surface,#111927);border-color:var(--dy-border,#2a394d)}
body.v6-dark #v7ComparisonCard .v7c-spec-group-title,body.v6-dark #v7ComparisonCard .v7c-spec-key{background:var(--dy-control,#182334);color:var(--dy-text,#e8edf5)}
@media(max-width:420px){#v7ComparisonCard .v7c-spec-top{grid-template-columns:56px minmax(0,1fr)}#v7ComparisonCard .v7c-spec-image{width:56px;height:64px}}

#v7ComparisonCard .v7c-card-heading{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:0!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;text-align:center!important}.v7c-card-chevron{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:0!important;width:38px!important;height:24px!important;min-width:38px!important;margin:5px auto 0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;position:static!important;flex:0 0 24px!important;transform:rotate(90deg)!important;transition:transform .55s cubic-bezier(.34,1.56,.64,1)!important;color:var(--dy-text,var(--v5-navy,#2a4169))!important;cursor:pointer}.v7c-card-chevron[aria-expanded="false"]{transform:rotate(90deg)!important}.v7c-card-chevron[aria-expanded="true"]{transform:rotate(-90deg)!important}.v7c-card-chevron i{display:block!important;margin:0 -1px!important;font-style:normal!important;font-size:16px!important;line-height:1!important;color:inherit!important}.v7c-card-toggle .v7c-title{display:block!important;width:100%!important;white-space:normal!important;overflow-wrap:normal!important;margin:0!important;font-size:19px!important;font-weight:800!important;line-height:1.25!important;text-align:center!important}.v7c-card-toggle .v7c-note{display:block!important;width:100%!important;white-space:normal!important;margin:2mm 0 0!important;padding:0!important;font-size:11px!important;font-weight:500!important;line-height:1.35!important;opacity:.68;text-align:center!important}.v7c-card-body[hidden]{display:none!important}#v7ComparisonCard .v7c-head{text-align:center;margin-bottom:10px}.v7c-eyebrow{font-size:10px;font-weight:800;opacity:.58;margin-bottom:2px}.v7c-title{margin:0;font-size:15px;font-weight:800;text-align:center}.v7c-note{margin:3px 0 0;font-size:11px;opacity:.68;text-align:center}.v7c-guide{margin:8px 0 0;text-align:center;font-size:11px;line-height:1.8}.v7c-guide-toggle{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;border:0;background:transparent;color:#d93025;font:inherit;cursor:pointer;padding:0}.v7-guide-title{display:block;font-size:12px;font-weight:800;text-align:center}.v7c-guide-chevron{display:none!important}.v7c-guide-text{display:none;margin-top:4px;opacity:.68;font-size:11px;font-weight:400;text-align:justify;direction:rtl}.v7c-guide-toggle[aria-expanded="true"] + .v7c-guide-text{display:block}
#v7ComparisonCard .v7c-add{display:block;margin:0 auto;height:38px;padding:0 18px;border:0;border-radius:11px;background:#ef7d00;color:#fff;cursor:pointer;font:inherit;font-size:12px;font-weight:800}
#v7ComparisonCard .v7c-slot{margin-top:8px;padding:0;border:1px solid rgba(42,65,105,.14);border-radius:16px;overflow:hidden;background:var(--card-bg,#fff);color:inherit;box-shadow:0 2px 10px rgba(0,0,0,.04)}#v7ComparisonCard .v7c-hooshyar-head{padding:10px 12px;background:rgba(42,65,105,.045);font-weight:800;font-size:11px;line-height:1.65}#v7ComparisonCard .v7c-hooshyar-body{padding:10px;background:transparent}#v7ComparisonCard .v7c-hooshyar-shell .v7c-slot-head{margin:0}#v7ComparisonCard .v7c-hooshyar-shell .v7c-status{margin-bottom:0}#v7ComparisonCard .v7c-slot{margin-top:8px;padding:9px;border:1px solid rgba(42,65,105,.12);border-radius:12px}
#v7ComparisonCard .v7c-slot-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;margin-bottom:7px}.v7c-remove{border:0;background:transparent;color:#d93025;font:inherit;cursor:pointer}
#v7ComparisonCard .v7c-field{width:100%;height:38px;padding:0 10px;border:1px solid rgba(42,65,105,.16);border-radius:10px;background:var(--input-bg,#fff);color:inherit;box-sizing:border-box;font:inherit;font-size:11px;outline:none}
#v7ComparisonCard .v7c-slot-actions,#v7ComparisonCard .v7c-actions{display:flex;justify-content:center;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap}
#v7ComparisonCard .v7c-btn{height:34px;padding:0 13px;border:0;border-radius:10px;cursor:pointer;font:inherit;font-size:11px;font-weight:800}.v7c-btn-primary{background:#ef7d00;color:#fff}.v7c-btn-secondary{background:rgba(42,65,105,.08);color:inherit}
.v7c-status{margin:8px 0 0;font-size:11px;opacity:.72;text-align:center}
#v7ComparisonCard .v7c-results-box{margin-top:12px;max-height:70vh;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;border:1px solid rgba(42,65,105,.12);border-radius:13px;padding:2px}
#v7ComparisonCard .v7c-table-wrap{width:100%;max-width:100%;overflow-x:hidden;overflow-y:visible;border-radius:12px}
#v7ComparisonCard table{width:100%;min-width:0;table-layout:fixed;border-collapse:collapse;font-size:12px}
#v7ComparisonCard .v7c-table-wrap.has-three{overflow-x:auto;overflow-y:visible;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}
#v7ComparisonCard .v7c-table-wrap.has-three table{width:max-content;min-width:660px;table-layout:fixed}
#v7ComparisonCard th:first-child,#v7ComparisonCard td:first-child{width:25%;min-width:25%}
#v7ComparisonCard .v7c-table-wrap:not(.has-three) th:not(:first-child),#v7ComparisonCard .v7c-table-wrap:not(.has-three) td:not(:first-child){width:37.5%;min-width:0}
#v7ComparisonCard .v7c-table-wrap.has-three th:first-child,#v7ComparisonCard .v7c-table-wrap.has-three td:first-child{width:165px;min-width:165px}
#v7ComparisonCard .v7c-table-wrap.has-three th:not(:first-child),#v7ComparisonCard .v7c-table-wrap.has-three td:not(:first-child){width:165px;min-width:165px}
#v7ComparisonCard .v7c-feature-cell{white-space:normal;overflow-wrap:anywhere;word-break:break-word}
#v7ComparisonCard .v7c-product{font-weight:700;min-width:150px}.v7c-store{display:block;margin-top:3px;font-size:10px;font-weight:500;opacity:.65}
#v7ComparisonCard .v7c-view-product{display:inline-flex;padding:7px 12px;border-radius:9px;background:#ef7d00;color:#fff;text-decoration:none;font-size:10px;font-weight:800;white-space:nowrap;align-items:center;justify-content:center}
#v7ComparisonCard .v7c-product-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 2px 2px}.v7c-product-link{text-align:center;min-width:0}
.v7c-product-link .v7c-link-store{display:block;font-size:9px;opacity:.62;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#v7ComparisonCard .v7c-section{margin:14px 0 7px;font-size:12px;font-weight:800}.v7c-products-specs{margin-top:12px}.v7c-section-title{margin:12px 0 7px;font-size:12px;font-weight:900;text-align:right}.v7c-product-spec-card{margin-top:9px;padding:10px;border:1px solid rgba(42,65,105,.12);border-radius:13px;background:rgba(42,65,105,.025);overflow:hidden}.v7c-spec-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.v7c-spec-head h4{margin:0;font-size:12px;font-weight:900}.v7c-spec-meta{margin-top:3px;font-size:9px;opacity:.62}.v7c-spec-link{flex:0 0 auto;padding:5px 8px;border-radius:8px;background:rgba(239,125,0,.12);color:#d66d00;text-decoration:none;font-size:9px;font-weight:800}.v7c-spec-price{margin-top:7px;font-size:11px;font-weight:900}.v7c-spec-group{margin-top:9px;border:1px solid rgba(42,65,105,.09);border-radius:10px;overflow:hidden}.v7c-spec-group-title{padding:7px 9px;background:rgba(42,65,105,.06);font-size:10px;font-weight:900;text-align:right}.v7c-spec-table{display:block}.v7c-spec-row{display:grid;grid-template-columns:minmax(90px,32%) 1fr;direction:rtl;border-top:1px solid rgba(42,65,105,.07);font-size:10px;line-height:1.65}.v7c-spec-row:first-child{border-top:0}.v7c-spec-key,.v7c-spec-value{padding:6px 8px;overflow-wrap:anywhere}.v7c-spec-key{font-weight:700;opacity:.72;background:rgba(42,65,105,.025)}.v7c-spec-value{font-weight:500}.v7c-spec-empty{margin-top:8px;font-size:10px;opacity:.65;text-align:center}.v7c-special-compare{margin-top:12px;padding:10px;border:1px solid rgba(239,125,0,.25);border-radius:13px;background:rgba(239,125,0,.035)}.v7c-special-compare .v7c-section-title{margin-top:0;text-align:center}.v7c-expert-review{padding:10px;border-radius:11px;background:rgba(42,65,105,.045);font-size:11px;line-height:1.8}
.v7c-expert-review p{margin:4px 0}.v7c-expert-review strong{font-weight:900}.v7c-best{color:#18a558!important;font-weight:900}.v7c-check{display:inline-block;margin-inline-start:4px;font-weight:900}.v7c-empty{font-size:11px;opacity:.65;margin:8px 0;text-align:center}
@media(max-width:600px){#v7ComparisonCard{padding:11px;border-radius:14px}#v7ComparisonCard .v7c-results-box{max-height:62vh}.v7c-product-links{gap:6px}.v7c-view-product{width:100%;box-sizing:border-box}}
`;document.head.appendChild(s);}
function ensureMount(){
 let m=document.getElementById('v7ComparisonMount');
 if(!m){m=document.createElement('div');m.id='v7ComparisonMount';m.style.width='100%';m.style.boxSizing='border-box';}
 const anchor=document.getElementById('popularStoresDiscovery')||document.getElementById('v5SmartSearchForm');
 if(anchor&&anchor.parentNode){
   const parent=anchor.parentNode;
   if(m.parentElement!==parent||m.previousElementSibling!==anchor)parent.insertBefore(m,anchor.nextSibling);
 }
 return m;
}
function ensureCard(){
 const m=ensureMount();if(!m)return null;
 let c=document.getElementById('v7ComparisonCard');
 if(!c){c=document.createElement('section');c.id='v7ComparisonCard';c.setAttribute('aria-label','مقایسه محصولات');c.classList.add('v7c-simulator-shell');}
 if(c.parentElement!==m)m.appendChild(c);
 return c;
}
function displaySpecValue(v){if(v==null||v==='')return '';if(Array.isArray(v))return v.map(displaySpecValue).filter(Boolean).join('، ');if(typeof v==='object'){if(v.value!==undefined)return displaySpecValue(v.value);if(v.name!==undefined)return displaySpecValue(v.name);if(v.title!==undefined)return displaySpecValue(v.title);return '';}return String(v).trim();}
function addSpecRow(rows,key,value){const k=String(key==null?'':key).trim(),v=displaySpecValue(value);if(!k||!v)return;const bad=/^(id|productid|sku|url|producturl|affiliateurl|image|imageurl|source|sourceid|rank|matchscore|score|price|pricetoman|currency)$/i;if(bad.test(k.replace(/[\s_-]/g,'')))return;const sig=norm(k)+'|'+norm(v);if(rows.some(x=>x.sig===sig))return;rows.push({key:k,value:v,sig});}
function collectSpecGroups(p){
 const groups=[],seenGroups={};
 const ensure=function(name){const n=String(name||'مشخصات فنی').trim()||'مشخصات فنی';if(!seenGroups[n]){seenGroups[n]=[];groups.push({name:n,rows:seenGroups[n]});}return seenGroups[n];};
 const walk=function(value,group,depth){
   if(value==null||depth>4)return;
   if(Array.isArray(value)){value.forEach(function(item){if(item&&typeof item==='object'){const k=item.key||item.name||item.title||item.label;const val=item.value!==undefined?item.value:(item.values!==undefined?item.values:item.text);if(k&&val!==undefined){addSpecRow(group,k,val);return;}walk(item,group,depth+1);}else if(String(item).trim())addSpecRow(group,'مقدار',item);});return;}
   if(typeof value!=='object'){return;}
   Object.keys(value).forEach(function(key){
     const val=value[key], label=String(key).trim();
     if(val==null||label==='')return;
     if(typeof val==='object' && !Array.isArray(val) && val.value===undefined && val.name===undefined && val.title===undefined && val.text===undefined){
       const child=ensure(label);walk(val,child,depth+1);
     }else addSpecRow(group,label,val);
   });
 };
 const sources=[
   ['مشخصات فنی',p&&p.attributes],
   ['مشخصات فنی',p&&p.specifications],
   ['مشخصات فنی',p&&p.specs],
   ['مشخصات فنی',p&&p.technicalSpecs],
   ['ویژگی‌ها',p&&p.features]
 ];
 sources.forEach(function(item){if(item[1]&&typeof item[1]==='object'){walk(item[1],ensure(item[0]),0);}});
 const base=ensure('اطلاعات محصول');
 [['برند',p&&p.brand],['مدل',p&&p.model],['دسته‌بندی',p&&p.category],['زیر دسته',p&&p.subcategory],['وضعیت موجودی',p&&p.availability]].forEach(function(x){addSpecRow(base,x[0],x[1]);});
 const common=['weight','وزن','dimensions','ابعاد','color','رنگ','size','سایز','material','جنس','warranty','گارانتی','power','توان','capacity','ظرفیت'];
 common.forEach(function(k){if(p&&p[k]!==undefined)addSpecRow(ensure('مشخصات فنی'),k,p[k]);});
 return groups.filter(function(g){return g.rows.length;});
}
function renderProductSpecCard(p,index){
 const groups=collectSpecGroups(p),image=p.imageUrl||p.image||p.thumbnail||'',safeImage=/^https?:\/\//i.test(String(image))?image:'';
 let h='<section class="v7c-product-spec-card"><div class="v7c-spec-top"><div class="v7c-spec-image">'+(safeImage?'<img src="'+esc(safeImage)+'" alt="" loading="lazy">':'<span>◇</span>')+'</div><div class="v7c-spec-identity"><h4>'+esc(p.name||('محصول '+(index+1)))+'</h4><div class="v7c-spec-meta">'+esc([p.brand,p.model,p.store||p.storeName].filter(Boolean).join(' · ')||'اطلاعات سازنده ثبت نشده')+'</div><div class="v7c-spec-tools">'+(p.productUrl?'<a class="v7c-spec-link" href="'+esc(p.productUrl)+'" target="_blank" rel="noopener noreferrer">مشاهده صفحه کالا</a>':'')+'<button type="button" class="v7c-spec-remove" data-v7-remove-id="'+esc(p.id)+'">حذف از مقایسه</button></div></div></div>';
 h+='<div class="v7c-spec-price"><span>قیمت ثبت‌شده</span><strong>'+esc(toman(p.priceToman||p.price))+'</strong></div>';
 if(!groups.length)h+='<div class="v7c-spec-empty">مشخصات فنی قابل نمایش برای این محصول در داده فعلی ثبت نشده است.</div>';
 groups.forEach(function(g){h+='<div class="v7c-spec-group"><div class="v7c-spec-group-title">'+esc(g.name)+'</div><div class="v7c-spec-table">'+g.rows.map(function(r){return '<div class="v7c-spec-row"><div class="v7c-spec-key">'+esc(r.key)+'</div><div class="v7c-spec-value">'+esc(r.value)+'</div></div>';}).join('')+'</div></div>';});
 return h+'</section>';
}
function renderProductSpecCards(products){if(!products.length)return '';return '<div class="v7c-products-specs"><div class="v7c-section-title">مشخصات محصولات</div>'+products.map(renderProductSpecCard).join('')+'</div>';}
function slotMarkup(i,p){const name=p&&p.name?p.name:'';const url=p&&(p.comparisonUrl||p.productUrl)?(p.comparisonUrl||p.productUrl):'';return '<section class="v7c-slot v7c-hooshyar-shell" data-slot="'+i+'"><div class="v7c-slot-head v7c-hooshyar-head"><span>محصول '+['اول','دوم','سوم'][i-1]+'</span><button type="button" class="v7c-remove" data-v7-remove="'+i+'">حذف</button></div><div class="v7c-hooshyar-body"><input class="v7c-field" data-v7-url="'+i+'" value="'+esc(url)+'" placeholder="نام محصول یا لینک مستقیم صفحه محصول"><div class="v7c-slot-actions"><button type="button" class="v7c-btn v7c-btn-primary" data-v7-fetch="'+i+'">دریافت اطلاعات محصول</button><button type="button" class="v7c-btn v7c-btn-secondary" data-v7-paste="'+i+'">چسباندن لینک</button></div><div class="v7c-status" data-v7-slot-status="'+i+'">'+(name?'✓ '+esc(name):'')+'</div></div></section>';}
function renderControls(){
 const c=ensureCard();if(!c)return;
 const oldResults=c.querySelector('.v7c-results-box'),inner=oldResults&&oldResults.querySelector('.v7c-table-wrap');
 const oldX=inner?inner.scrollLeft:(oldResults?oldResults.scrollLeft:0),picked=selected();
 let html='<div class="v7c-card-heading"><span class="v7c-title">مقایسه‌گر هوشمند کالا</span><span class="v7c-note">مقایسهٔ مشخصات و قیمت کالاهای انتخابی</span></div>'+(cardExpanded?'':'<button type="button" class="v7c-card-chevron" aria-expanded="false" aria-label="باز کردن مقایسه‌گر"><i>⟨</i><i>⟨</i><i>⟨</i></button>')+'<div class="v7c-card-body" '+(cardExpanded?'':'hidden')+'><button type="button" class="v7c-add" id="v7AddCompareProduct">＋ افزودن محصول برای مقایسه</button><div class="v7c-guide"><button type="button" class="v7c-guide-toggle" aria-expanded="false"><span class="v7-guide-title">راهنمای انجام مقایسه</span></button><div class="v7c-guide-text">پس از ورود به صفحهٔ محصول فروشگاه، لینک همان صفحه را کپی کن؛ سپس به دیجی‌یار برگرد، لینک را در این بخش بچسبان و «دریافت اطلاعات محصول» را بزن. اطلاعات فقط از صفحهٔ همان لینک دریافت می‌شود و محصول دیگری از دیتابیس جایگزین نخواهد شد. مقایسه بین دو تا سه محصول امکان‌پذیر است.</div></div><div id="v7CompareSlots"></div>'+(cardExpanded?'<button type="button" class="v7c-card-chevron" aria-expanded="true" aria-label="بستن مقایسه‌گر"><i>⟨</i><i>⟨</i><i>⟨</i></button>':'')+'</div>';
 c.innerHTML=html;
 const wrap=c.querySelector('#v7CompareSlots');
 picked.forEach((p,i)=>wrap.insertAdjacentHTML('beforeend',slotMarkup(i+1,p)));
 if(picked.length>=MAX)c.querySelector('#v7AddCompareProduct').style.display='none';
 if(picked.length)wrap.insertAdjacentHTML('beforeend',renderProductSpecCards(picked));
 if(picked.length>=2)wrap.insertAdjacentHTML('beforeend','<section class="v7c-special-compare"><div class="v7c-section-title">مقایسه تخصصی</div><div class="v7c-status">مشخصات محصولات بالا مبنای مقایسه قرار می‌گیرند.</div><div class="v7c-actions"><button type="button" class="v7c-btn v7c-btn-primary" id="v7CompareRun">شروع مقایسه تخصصی</button><button type="button" class="v7c-btn v7c-btn-secondary" id="v7CompareClear">پاک کردن</button></div></section>');
 if(oldResults){c.querySelector('.v7c-card-body').appendChild(oldResults);requestAnimationFrame(()=>{const i2=oldResults.querySelector('.v7c-table-wrap');if(i2)i2.scrollLeft=oldX;else oldResults.scrollLeft=oldX;});}
}
function productCols(products){return products.map(p=>'<th scope="col" class="v7c-product">'+esc(p.name)+(p.store?'<span class="v7c-store">'+esc(p.store)+'</span>':'')+'</th>').join('');}
function productLinks(products){return '<div class="v7c-product-links">'+products.map(p=>{const u=p&&(p.comparisonUrl||p.productUrl||'');return '<div class="v7c-product-link">'+(p.store?'<span class="v7c-link-store">'+esc(p.store)+'</span>':'')+(u?'<a class="v7c-view-product" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">دیدن محصول</a>':'<span class="v7c-link-store">لینک محصول موجود نیست</span>')+'</div>';}).join('')+'</div>';}
function bestIds(products,label){const nums=products.map(p=>({p,n:numeric((p.specs&&Object.values(p.specs).find(s=>norm(s.key).includes(norm(label))))?.value)})).filter(x=>x.n!==null);if(nums.length<2)return new Set();const low=/قیمت|وزن|مصرف|ضخامت|زمان پاسخ|تاخیر|دمای/i.test(label);const target=low?Math.min(...nums.map(x=>x.n)):Math.max(...nums.map(x=>x.n));return new Set(nums.filter(x=>x.n===target).map(x=>x.p.id));}
function renderVerifiedSavings(data){
 const rows=data&&Array.isArray(data.comparisons)?data.comparisons:[];
 if(!rows.length)return '<section class="v7c-verified-savings"><div class="v7c-section">مقایسه قیمت تأییدشده فروشگاه‌ها</div><p class="v7c-status">برای محاسبه صرفه‌جویی معتبر، حداقل دو قیمت تازه و قابل خرید از فروشگاه‌های تأییدشده برای دقیقاً یک مدل و یک ترکیب مشخصات لازم است. اطلاعات فعلی این شرط را ندارد.</p></section>';
 return '<section class="v7c-verified-savings"><div class="v7c-section">اختلاف قیمت تأییدشده</div>'+rows.map(function(row){
  const low=row.lowestOffer||{},high=row.highestOffer||{};
  return '<article class="v7c-slot"><strong>'+esc([row.brand,row.model,row.variant].filter(Boolean).join(' · '))+'</strong><div class="v7c-spec-meta">'+esc(String(row.retailerCount))+' فروشگاه، موجود و با قیمت تازه</div><div class="v7c-spec-price"><span>کمترین قیمت قابل مشاهده</span><strong>'+esc(toman(low.priceToman))+'</strong></div><p class="v7c-status">اختلاف با بالاترین قیمت ثبت‌شده: <strong>'+esc(toman(row.potentialSavingsToman))+'</strong> ('+esc(row.savingsPercent)+'٪)</p><p class="v7c-status">فروشگاه ارزان‌تر: '+esc(low.store||'')+' · <a href="'+esc(low.productUrl||'#')+'" target="_blank" rel="noopener noreferrer">صفحه مستقیم کالا</a></p><p class="v7c-status">'+esc(row.disclaimer||'')+'</p></article>';
 }).join('')+'</section>';
}
function renderTable(comparison){if(!comparison||comparison.status!=='comparison_ready'||comparison.count<2)return '<p class="v7c-empty">حداقل ۲ محصول برای مقایسه لازم است.</p>';const ps=comparison.products||[];const three=ps.length>=3;let h='<div class="v7c-table-wrap'+(three?' has-three':'')+'"><table><thead><tr><th scope="col">شاخص</th>'+productCols(ps)+'</tr></thead><tbody>';const prices=ps.map(p=>p.priceToman||0).filter(Boolean),min=prices.length?Math.min(...prices):0;h+='<tr><th>قیمت</th>'+ps.map(p=>'<td class="'+(p.priceToman&&p.priceToman===min?'v7c-best':'')+'">'+esc(toman(p.priceToman))+(p.priceToman&&p.priceToman===min?'<span class="v7c-check">✓</span>':'')+'</td>').join('')+'</tr>';h+='<tr><th>برند</th>'+ps.map(p=>'<td>'+esc(p.brand||'—')+'</td>').join('')+'</tr>';h+='<tr><th>مدل</th>'+ps.map(p=>'<td>'+esc(p.model||'—')+'</td>').join('')+'</tr>';h+='<tr><th>فروشگاه</th>'+ps.map(p=>'<td>'+esc(p.store||'—')+'</td>').join('')+'</tr>';h+='<tr><th>وضعیت موجودی</th>'+ps.map(p=>{const ok=norm(p.availability).includes('موجود')||norm(p.availability).includes('available');return '<td class="'+(ok?'v7c-best':'')+'">'+esc(p.availability||'اطلاعات نامشخص')+(ok?'<span class="v7c-check">✓</span>':'')+'</td>';}).join('')+'</tr>';if(comparison.matchComparison&&comparison.matchComparison.available)h+='<tr><th>امتیاز تطابق</th>'+ps.map(p=>{const v=Number(p.matchScore);const vals=ps.map(x=>Number(x.matchScore)).filter(Number.isFinite);const best=Number.isFinite(v)&&vals.length>1&&v===Math.max(...vals);return '<td class="'+(best?'v7c-best':'')+'">'+(Number.isFinite(v)?esc(v):'—')+(best?'<span class="v7c-check">✓</span>':'')+'</td>';}).join('')+'</tr>';const specs=comparison.specificationComparison||[];specs.forEach(s=>{const ids=bestIds(ps,s.label);h+='<tr><th>'+esc(s.label)+'</th>'+ps.map(p=>{const f=(s.valuesByProduct||[]).find(v=>v.productId===p.id);const best=ids.has(p.id);return '<td class="'+(best?'v7c-best':'')+'">'+esc(f&&f.value?f.value:'—')+(best?'<span class="v7c-check">✓</span>':'')+'</td>';}).join('')+'</tr>';});h+='</tbody></table></div>';h+=productLinks(ps);if(comparison.expertReview&&comparison.expertReview.available){h+='<div class="v7c-section">نقد و بررسی مقایسه‌ای '+(ps.length===3?'سه محصول':'دو محصول')+'</div><div class="v7c-expert-review">'+comparison.expertReview.items.map(x=>'<p>'+x+'</p>').join('')+'</div>';}h+=renderVerifiedSavings(comparison.verifiedPriceComparison);return h;}
async function resolveManualName(name){
 const q=String(name||'').trim();
 if(!q)return null;
 const pr=producer();
 if(pr&&typeof pr.findByName==='function'){
   try{
     const matches=await pr.findByName(q,{limit:5});
     return Array.isArray(matches)&&matches.length?matches[0]:null;
   }catch(error){
     console.warn('[DigiYar comparison] local product search failed:',error&&error.message?error.message:error);
   }
 }
 return findLocal(q);
}
async function fetchSlot(i){
 const c=ensureCard(),input=c&&c.querySelector('[data-v7-url="'+i+'"]'),status=c&&c.querySelector('[data-v7-slot-status="'+i+'"]');
 if(!input)return;
 const raw=input.value.trim();
 if(!raw){if(status)status.textContent='نام یا لینک محصول را وارد کن.';return;}
 const isUrl=/^https?:\/\//i.test(raw),url=isUrl?raw:'';
 if(status){
   status.innerHTML='<span class="v7c-slot-processing">در حال بررسی محصول و یافتن صفحه مستقیم آن…</span>';
 }
 let p=null;
 if(status)status.textContent=isUrl?'در حال استخراج مستقیم اطلاعات از لینک محصول…':'در حال جست‌وجو در فهرست محلی کالاها…';
 try{p=isUrl?await enrich(nameFromUrl(url),url,storeFromUrl(url)):await resolveManualName(raw);}catch(error){console.warn('[DigiYar comparison] product page extraction failed:',error&&error.message?error.message:error);if(status)status.textContent='استخراج ناموفق بود: '+(error&&error.name==='AbortError'?'مهلت ۹ ثانیه‌ای تمام شد.':(error&&error.message?error.message:'صفحه اطلاعات قابل‌خواندن ارائه نکرد.'));return;}
 if(!p){
   if(status)status.textContent=isUrl?'اطلاعات محصول از لینک قابل استخراج نشد.':'محصولی با اطلاعات معتبر از وب پیدا نشد؛ موتور جستجوی محصول نتوانست صفحه مستقیم و معتبر همان کالا را تأیید کند.';
   return;
 }
 if(isUrl&&p&&typeof p==='object'){p.comparisonUrl=url;p.productUrl=url;p.sourceUrl=url;p.url=url;p.link=url;p.store=p.store||storeFromUrl(url);p.source='external-share';}
 const src=source();if(src&&src.addComparisonProduct)src.addComparisonProduct(p);
 renderControls();
 const st=document.querySelector('[data-v7-slot-status="'+i+'"]');
 if(st)st.textContent='✓ اطلاعات محصول '+['اول','دوم','سوم'][i-1]+' ثبت شد: '+p.name;
}
async function pasteSlot(i){const el=document.querySelector('[data-v7-url="'+i+'"]');if(!el)return;el.focus();try{el.setSelectionRange(0,el.value.length);}catch(_){}
  const st=document.querySelector('[data-v7-slot-status="'+i+'"]');if(st)st.textContent='لینک را از کلیپ‌بورد انتخاب کن: داخل کادر لمس طولانی کن و «Paste» را بزن؛ سپس «دریافت اطلاعات محصول» را لمس کن.';
  try{
    if(navigator.clipboard&&typeof navigator.clipboard.readText==='function'){
      const text=String(await navigator.clipboard.readText()||'').trim();
      if(/^https?:\/\//i.test(text)){
        el.value=text;
        if(st)st.textContent='✓ لینک از کلیپ‌بورد دریافت شد.';
        if(st)st.textContent='✓ لینک از کلیپ‌بورد دریافت شد؛ حالا «دریافت اطلاعات محصول» را لمس کن.';
        return;
      }
    }
  }catch(_){}
}
async function runComparison(){const s=source(),ps=selected();if(!s||ps.length<2)return;const e=window.DigiYarComparisonEngine||window.DigiYarV7Comparison;if(!e)return;const result=e.compare(ps,{limit:3});const c=ensureCard();renderControls();const wrap=document.createElement('div');wrap.className='v7c-results-box';wrap.innerHTML=renderTable(result);(c.querySelector('.v7c-card-body')||c).appendChild(wrap);}
function clearComparison(){const s=source();if(s&&s.clearComparison)s.clearComparison();renderControls();}
function addSlot(){const c=ensureCard(),wrap=c&&c.querySelector('#v7CompareSlots');if(!wrap)return;const n=wrap.querySelectorAll('.v7c-slot').length;if(n>=MAX)return;wrap.insertAdjacentHTML('beforeend',slotMarkup(n+1,null));const b=c.querySelector('#v7AddCompareProduct');if(n+1>=MAX)b.style.display='none';}
function bind(){const c=ensureCard();if(!c||c.dataset.bound==='1')return;c.dataset.bound='1';c.addEventListener('input',e=>{const t=e.target;if(!t||!t.matches||!t.matches('[data-v7-url]'))return;const st=t.closest('.v7c-slot')&&t.closest('.v7c-slot').querySelector('.v7c-status');if(st)st.textContent='';});c.addEventListener('paste',e=>{const t=e.target;if(!t||!t.matches||!t.matches('[data-v7-url]'))return;const data=e.clipboardData||window.clipboardData;let text=String((data&&data.getData('text/uri-list'))||(data&&data.getData('text/html')?urlFromClipboardHtml(data.getData('text/html')):'')||(data&&data.getData('text/plain'))||'').trim();if(text.includes('\n'))text=text.split(/\r?\n/).find(x=>x&&!/^#/.test(x))||text;if(!text)return;e.preventDefault();console.info('[DigiYar V7 comparison] native clipboard URL:',text);t.value=text;const st=t.closest('.v7c-slot')&&t.closest('.v7c-slot').querySelector('.v7c-status');if(st)st.textContent='✓ لینک دریافت شد؛ حالا «دریافت اطلاعات محصول» را لمس کن.';});c.addEventListener('click',e=>{const t=e.target;const cardToggle=t.closest&&t.closest('.v7c-card-chevron');if(cardToggle){cardExpanded=!cardExpanded;renderControls();return;}const guide=t.closest&&t.closest('.v7c-guide-toggle');if(guide){const open=guide.getAttribute('aria-expanded')==='true';guide.setAttribute('aria-expanded',String(!open));return;}if(t.id==='v7AddCompareProduct')addSlot();else if(t.dataset.v7Fetch)fetchSlot(Number(t.dataset.v7Fetch));else if(t.closest&&t.closest('[data-v7-paste]')){const b=t.closest('[data-v7-paste]');pasteSlot(Number(b.dataset.v7Paste));}else if(t.dataset.v7Remove){const idx=Number(t.dataset.v7Remove)-1;const ps=selected(),s=source();if(s&&s.removeComparisonProduct&&ps[idx])s.removeComparisonProduct(ps[idx].id);renderControls();}else if(t.dataset.v7RemoveId){const s=source();if(s&&s.removeComparisonProduct)s.removeComparisonProduct(t.dataset.v7RemoveId);renderControls();}else if(t.id==='v7CompareRun')runComparison();else if(t.id==='v7CompareClear')clearComparison();});}
function show(){
 const mount=ensureMount();
 if(!mount)return;
 const card=ensureCard();
 if(!card)return;
 card.style.display='block';
 cardExpanded=true;
 renderControls();
 bind();
 requestAnimationFrame(function(){try{card.scrollIntoView({behavior:'smooth',block:'start'});}catch(_){}});
}
function hideAndClear(){
 const s=source();
 if(s&&s.clearComparison)s.clearComparison();
 const c=document.getElementById('v7ComparisonCard');
 if(c){c.style.display='none';c.innerHTML='';}
}
function init(){
 installStyle();
 const existing=ensureCard();
 if(existing){existing.style.display='block';renderControls();bind();}
 document.addEventListener('click',function(e){
   const b=e.target&&e.target.closest?e.target.closest('[data-v7-open-comparison]'):null;
   if(!b)return;
   e.preventDefault();
   show();
 });
 window.addEventListener('digiyar:v7-hooshyar-cleared',hideAndClear);
}
window.DigiYarV7ComparisonUI={version:VERSION,show,run:runComparison,hideAndClear};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window,document);