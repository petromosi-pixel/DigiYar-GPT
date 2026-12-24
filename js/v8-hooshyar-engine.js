/* DigiYar — Popular Stores discovery module */
(function(){
'use strict';
var VERSION='8.0.0-hooshyar-engine.21';
var DOMAIN_META={
 digital:{title:'دیجیتال و موبایل',icon:'📱',subtitle:'از گوشی و لپ‌تاپ تا مقایسهٔ قیمت و لوازم جانبی',sub:['موبایل و تبلت','لپ‌تاپ و کامپیوتر','مقایسهٔ قیمت','لوازم جانبی']},
 accessories:{title:'لوازم جانبی دیجیتال',icon:'🎧',subtitle:'برای پیدا کردن لوازم جانبی متناسب با دستگاهت',sub:['قاب و محافظ','شارژر و کابل','صوتی و گجت']},
 furniture:{title:'مبلمان و دکوراسیون',icon:'🛋️',subtitle:'برای چیدمان خانه، مبلمان و انتخاب وسایل کاربردی',sub:['مبل و راحتی','میز و صندلی','دکور و چوب']},
 fashion:{title:'پوشاک، کیف و کفش',icon:'👕',subtitle:'از استایل روزمره تا انتخاب پوشاک و کفش',sub:['پوشاک روزمره','کیف و کفش','استایل و برند']},
 beauty:{title:'زیبایی و آرایشی',icon:'💄',subtitle:'برای مراقبت پوست و مو و انتخاب محصولات آرایشی',sub:['مراقبت پوست','آرایش و عطر','مراقبت مو']},
 health:{title:'سلامت و محصولات بهداشتی',icon:'🌿',subtitle:'محصولات بهداشتی و سلامت را از منابع مرتبط بررسی کن',sub:['مکمل و ویتامین','بهداشت فردی','مراقبت تخصصی']},
 medicine:{title:'دارو و تجهیزات سلامت',icon:'🩺',subtitle:'داروخانه‌ها و فروشگاه‌های تخصصی سلامت',sub:['داروخانه آنلاین','تجهیزات پزشکی','مراقبت درمانی']},
 supermarket:{title:'سوپرمارکت و مواد غذایی',icon:'🛒',subtitle:'خرید روزمره و کالاهای مصرفی خانه',sub:['خرید روزانه','مواد غذایی','سوپرمارکت آنلاین']},
 food_delivery:{title:'سفارش غذا و رستوران',icon:'🍽️',subtitle:'رستوران، غذای آماده و سفارش آنلاین',sub:['رستوران و غذای ایرانی','فست‌فود و کافه','شیرینی و دسر']},
 home:{title:'خانه، آشپزخانه و ساختمان',icon:'🏠',subtitle:'وسایل خانه، آشپزخانه و نیازهای ساختمان',sub:['آشپزخانه و خانه','ابزار و ساختمان','لوازم کاربردی']},
 sports:{title:'ورزش و تجهیزات ورزشی',icon:'⚽',subtitle:'برای تمرین، ورزش و تجهیزات مورد نیازت',sub:['پوشاک ورزشی','تجهیزات تمرین','لوازم ورزشی']},
 kids:{title:'کودک و نوزاد',icon:'🧸',subtitle:'محصولات کودک، نوزاد و نیازهای خانواده',sub:['نوزاد و سیسمونی','بازی و سرگرمی','نیازهای والدین']},
 books:{title:'کتاب و محصولات فرهنگی',icon:'📚',subtitle:'کتاب چاپی و دیجیتال و محتوای خواندنی',sub:['کتاب چاپی','کتاب الکترونیکی','کتاب صوتی']},
 auto:{title:'خودرو و قطعات یدکی',icon:'🚗',subtitle:'قطعات، لوازم و ابزارهای مرتبط با خودرو',sub:['قطعات یدکی','لوازم خودرو','خرید و فروش خودرو']},
 auto_service:{title:'خدمات خودرو',icon:'🔧',subtitle:'برای خدمات، کارشناسی و رسیدگی به خودرو',sub:['کارشناسی خودرو','خدمات و نگهداری','خدمات آنلاین']},
 travel_ticket:{title:'بلیط و حمل‌ونقل',icon:'🎫',subtitle:'مقایسه و تهیهٔ بلیط سفر',sub:['بلیط هواپیما','بلیط قطار','بلیط و تور']},
 lodging:{title:'اقامت و هتل',icon:'🛏️',subtitle:'برای برنامه‌ریزی اقامت و پیدا کردن محل مناسب سفر',sub:['رزرو اقامتگاه','هتل','سفر و اقامت']},
 education:{title:'آموزش و یادگیری',icon:'🎓',subtitle:'یادگیری مهارت‌های تازه و دوره‌های آنلاین',sub:['برنامه‌نویسی','مهارت شغلی','دوره‌های آموزشی']},
 affiliate_network:{title:'شبکه‌های همکاری در فروش',icon:'🤝',subtitle:'ابزارها و خدمات مرتبط با همکاری در فروش',sub:['شبکه افیلیت','بازاریابی دیجیتال']}
};
var DOMAIN_ORDER=Object.keys(DOMAIN_META);
var FEATURED={
 digital:[['digikala','انتخاب‌های متنوع در یک مقصد'],['torob','برای مقایسهٔ قیمت پیش از خرید'],['technolife','تمرکز بر کالاهای دیجیتال و فناوری'],['digiland','برای بررسی گزینه‌های موبایل و دیجیتال'],['kalatik','گزینه‌ای برای جست‌وجوی کالای دیجیتال'],['emalls','برای شروع مقایسهٔ فروشندگان']],
 accessories:[['janebi','برای لوازم جانبی و تجهیزات دیجیتال'],['digido','برای بررسی لوازم جانبی موبایل'],['gooshishop','برای محصولات موبایل و جانبی']],
 fashion:[['digistyle','برای گشت‌وگذار در پوشاک و استایل'],['banimode','انتخاب پوشاک و سبک زندگی'],['modiseh','برای جست‌وجوی پوشاک و محصولات متنوع'],['shixon','برای بررسی انتخاب‌های مد و پوشاک']],
 health:[['mosbatesabz','برای محصولات سلامت و مکمل'],['darukade','تمرکز بر محصولات داروخانه‌ای'],['darmankala','برای کالاهای مرتبط با سلامت']],
 medicine:[['darukade','برای جست‌وجوی محصولات داروخانه‌ای'],['darmankala','برای کالاهای سلامت و تجهیزات']],
 supermarket:[['okala','برای خرید آنلاین کالاهای روزمره'],['ofoghkoroosh','برای بررسی محصولات مصرفی'],['shahrvand','برای خرید اقلام روزانه'],['hyperme','گزینه‌ای برای خرید سوپرمارکتی']],
 books:[['fidibo','برای کتاب الکترونیکی و صوتی'],['taaghche','برای کتاب‌خوانی دیجیتال'],['book30','برای جست‌وجوی کتاب چاپی']],
 auto_service:[['hamrahmechanic','برای خدمات و کارشناسی خودرو'],['khodro45','برای خدمات خرید و فروش خودرو'],['aytol','برای بررسی خدمات آنلاین خودرو']],
 travel_ticket:[['alibaba','برای برنامه‌ریزی و خرید بلیط سفر'],['mrbilit','برای جست‌وجوی بلیط سفر'],['raja','برای سفر ریلی'],['safarmarket','برای بررسی گزینه‌های سفر']],
 education:[['faradars','برای یادگیری مهارت‌های تخصصی'],['maktabkhooneh','برای دوره‌های آموزشی آنلاین'],['quera','برای یادگیری و تمرین برنامه‌نویسی'],['sabzlearn','برای آموزش مهارت‌های دیجیتال']],
 affiliate_network:[]
};
var state={type:'general',domain:'digital',query:'',queryActive:false,queryStoreIds:null,categoriesByStore:{},openCategories:{}};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function normalize(s){return String(s||'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\u200c]/g,' ').replace(/\s+/g,' ').trim();}
function getCatalog(){var kb=window.DigiYarStoreBusinessDomains;return kb&&kb.catalog?kb.catalog:{};}
/* The KB owns canonical business-domain labels. UI metadata adds presentation only. */
function getDomainTitle(domain){var kb=window.DigiYarStoreBusinessDomains,labels=kb&&kb.domainTitles||{};return labels[domain]||(DOMAIN_META[domain]||{}).title||domain;}
function getDomainMeta(domain){var meta=DOMAIN_META[domain]||{title:domain,icon:'🏬',subtitle:'فروشگاه‌ها و خدمات این حوزه'};return Object.assign({},meta,{title:getDomainTitle(domain)});}
function detectIntent(raw){
 if((/کیف.{0,12}اداری|اداری.{0,12}کیف/.test(raw))||(/کیف/.test(raw)&&/محل کار/.test(raw)))return 'office_bag';
 if(/(?:بلیط|بلیت|رزرو).{0,12}(?:قطار|ریل)|(?:قطار|ریل).{0,12}(?:بلیط|بلیت)|سفر ریلی/.test(raw))return 'train_ticket';
 if(/ضد\s*آفتاب|ضدآفتاب/.test(raw))return 'sunscreen';
 if(/ترازو/.test(raw)&&/آشپزخانه|آشپزخونه|هوشمند/.test(raw))return 'kitchen_scale';
 if(/(?:لوازم|تجهیزات)\s*جانبی/.test(raw)&&/گوشی|موبایل/.test(raw))return 'mobile_accessory';
 if(/تصفیه\s*هوا|دستگاه تصفیه هوا|پاکسازی هوا/.test(raw))return 'air_purifier';
 if(/مبل|روکش مبلمان/.test(raw)&&/تمیز|تمیزکردن|شستن|شستشو|نظافت|لکه|پاک کردن/.test(raw))return 'upholstery_cleaning';
 if(/گوشی|موبایل/.test(raw)&&/قاب|گلس|شارژر|کابل|پاوربانک|هندزفری|هدفون/.test(raw))return 'mobile_accessory';
 if(/لوازم جانبی دیجیتال|لوازم جانبی کامپیوتر|تجهیزات جانبی کامپیوتر|قطعات کامپیوتر|قطعات سخت.?افزار/.test(raw))return 'digital_accessory';
 if(/کالای دیجیتال|تجهیزات دیجیتال/.test(raw))return 'digital_product';
 if(/موبایل|گوشی|لپ\s*تاپ|لپتاپ|کامپیوتر|مانیتور|پرینتر|کارت گرافیک|مادربرد|حافظه ssd|هارد اکسترنال|تبلت/.test(raw))return 'digital_product';
 return 'general_product';
}
function wordTokens(text){
 return normalize(text).split(/[^\u0600-\u06FFa-z0-9]+/i).filter(function(t){return t.length>1;});
}
/* V8 local semantic vocabulary. Extend this table instead of adding store-specific branches. */
var SEMANTIC_ALIASES=[
 {re:/(?:هواپز|ایر.?فرایر|air\s*fryer|سرخ.?کن.?بدون.?روغن)/i,terms:'سرخ کن هواپز سرخ کن بدون روغن لوازم آشپزخانه'},
 {re:/(?:جارو.?رباتیک|ربات.?جارو|جاروبرقی.?ربات|robot.?vacuum)/i,terms:'جاروبرقی رباتیک جارو شارژی نظافت خانه'},
 {re:/(?:جارو.?شارژی|جارو.?دستی|جارو.?ماشین)/i,terms:'جارو شارژی جاروبرقی نظافت خانه لوازم خودرو'},
 {re:/(?:بخور.?سرد|دستگاه.?بخور|رطوبت.?ساز|humidifier)/i,terms:'رطوبت ساز دستگاه بخور سلامت خانه لوازم خانگی'},
 {re:/(?:رطوبت.?گیر|رطوبت.?زدا|dehumidifier)/i,terms:'رطوبت گیر رطوبت زدا لوازم خانگی'},
 {re:/(?:تصفیه.?آب|فیلتر.?آب|آب.?تصفیه.?کن)/i,terms:'تصفیه آب فیلتر آب دستگاه تصفیه لوازم خانگی'},
 {re:/(?:قهوه.?ساز|اسپرسو.?ساز|موکاپات|coffee.?maker)/i,terms:'قهوه ساز اسپرسوساز لوازم آشپزخانه'},
 {re:/(?:مخلوط.?کن|بلندر|اسموتی.?ساز|blender)/i,terms:'مخلوط کن بلندر اسموتی ساز لوازم آشپزخانه'},
 {re:/(?:ترازو).*(?:آشپزخانه|غذا|مواد)|(?:آشپزخانه|غذا|مواد).*(?:ترازو)/i,terms:'ترازو آشپزخانه ترازو دیجیتال وزن کشی مواد غذایی'},
 {re:/(?:ترازو).*(?:هوشمند|بلوتوث|بدن|وزن)|(?:هوشمند|بلوتوث).*(?:ترازو)/i,terms:'ترازو هوشمند ترازو دیجیتال سلامت وزن'},
 {re:/(?:پایه.?مانیتور|استند.?مانیتور|بازوی.?مانیتور|monitor.?arm)/i,terms:'پایه مانیتور استند مانیتور لوازم جانبی کامپیوتر'},
 {re:/(?:صندلی.?ارگونومیک|صندلی.?گیمینگ|صندلی.?اداری)/i,terms:'صندلی اداری صندلی گیمینگ صندلی کامپیوتر مبلمان اداری'},
 {re:/(?:ماوس|موس).*(?:ارگونومیک|بی.?سیم|گیمینگ)|(?:ماوس|موس)/i,terms:'ماوس موس کیبورد لوازم جانبی کامپیوتر تجهیزات گیمینگ'},
 {re:/(?:کیبورد|صفحه.?کلید)/i,terms:'کیبورد صفحه کلید لوازم جانبی کامپیوتر تجهیزات گیمینگ'},
 {re:/(?:هاب.?usb|هاب.?یو.?اس.?بی|مبدل.?usb|دانگل)/i,terms:'هاب USB مبدل کابل دانگل لوازم جانبی کامپیوتر'},
 {re:/(?:پروژکتور|ویدئو.?پروژکتور|ویدیو.?پروژکتور)/i,terms:'پروژکتور ویدئو پروژکتور تجهیزات دیجیتال صوتی تصویری'},
 {re:/(?:ساعت.?هوشمند|اسمارت.?واچ|smart.?watch)/i,terms:'ساعت هوشمند مچ بند هوشمند گجت دیجیتال'},
 {re:/(?:پاور.?استیشن|نیروگاه.?قابل.?حمل|portable.?power)/i,terms:'پاور استیشن برق اضطراری تجهیزات سفر کمپینگ'},
 {re:/(?:پنل.?خورشیدی|صفحه.?خورشیدی|solar.?panel)/i,terms:'پنل خورشیدی تجهیزات خورشیدی برق صنعتی ابزار'},
 {re:/(?:چادر.?مسافرتی|چادر.?کمپ|کمپینگ|کوهنوردی)/i,terms:'چادر مسافرتی کمپینگ کوهنوردی تجهیزات سفر لوازم ورزشی'},
 {re:/(?:غذای.?گربه|غذای.?سگ|پت.?شاپ|حیوان.?خانگی)/i,terms:'غذای حیوانات خانگی غذای گربه غذای سگ ملزومات حیوانات'},
 {re:/(?:کالسکه|صندلی.?ماشین.?کودک|سیسمونی|نوزاد)/i,terms:'کالسکه سیسمونی کودک نوزاد خواب و گردش کودک'},
 {re:/(?:کیف.?لپ.?تاپ|کوله.?لپ.?تاپ|کاور.?لپ.?تاپ)/i,terms:'کیف لپ تاپ کوله پشتی لوازم جانبی لپ تاپ کیف'},
 {re:/(?:کوله.?پشتی|کیف.?سفر|چمدان|ساک.?مسافرتی)/i,terms:'کوله پشتی چمدان ساک سفر لوازم سفر کیف'},
 {re:/(?:روغن.?موتور|روغن.?ماشین|فیلتر.?روغن|باتری.?خودرو|لاستیک.?خودرو)/i,terms:'روغن موتور فیلتر روغن باتری خودرو لاستیک خودرو قطعات خودرو لوازم خودرو'},
 {re:/(?:دریل|پیچ.?گوشتی.?برقی|فرز|اره.?برقی|ابزار.?شارژی)/i,terms:'دریل پیچ گوشتی برقی فرز اره ابزار صنعتی ابزار دستی'},
 {re:/(?:ضد.?آفتاب|کرم.?ضد.?آفتاب|spf)/i,terms:'ضد آفتاب مراقبت پوست کرم پوست محصولات داروخانه ای زیبایی'},
 {re:/(?:مکمل|ویتامین|پروتئین.?وی|کراتین)/i,terms:'مکمل ویتامین محصولات سلامت داروخانه تغذیه ورزشی'},
 {re:/(?:پرینتر|چاپگر|تونر|کارتریج)/i,terms:'پرینتر چاپگر تونر کارتریج ماشین های اداری کامپیوتر'},
 {re:/(?:مانیتور|نمایشگر|صفحه.?نمایش)/i,terms:'مانیتور نمایشگر کامپیوتر لوازم جانبی کامپیوتر کالای دیجیتال'},
 {re:/(?:ssd|هارد.?اکسترنال|فلش.?مموری|حافظه.?جانبی)/i,terms:'SSD هارد اکسترنال فلش مموری حافظه لوازم جانبی کامپیوتر'},
 {re:/(?:قاب|گلس|محافظ.?صفحه|شارژر|کابل|هندزفری|هدفون|پاوربانک)/i,terms:'لوازم جانبی موبایل قاب گلس شارژر کابل هندزفری هدفون پاوربانک'},
 {re:/(?:مبل.?شور|فرش.?شور|قالی.?شور|مبل|کاناپه|روکش.?مبل).*(?:تمیز|لکه|شستشو|شستن|بشور|پاک)|(?:تمیز|لکه|شستشو|شستن|بشور|پاک).*(?:مبل|کاناپه|روکش.?مبل|فرش|قالی)/i,terms:'تمیزکننده مبل پارچه ای دستگاه مبل شوی فرش شوی بخارشوی نظافت خانه'},
 {re:/(?:بلیط|بلیت|رزرو).*(?:قطار|ریل)|(?:قطار|ریل).*(?:بلیط|بلیت|رزرو)/i,terms:'بلیط قطار سفر ریلی حمل و نقل سفر'},
 {re:/(?:کیف.?اداری|کیف.?کار|کیف.?مدیریتی)/i,terms:'کیف اداری کیف کار کیف دستی اداری کیف لپ تاپ پوشاک کیف'}
];
function semanticQuery(raw){var dictionary=window.DigiYarPersianDictionary,expanded=dictionary&&typeof dictionary.expand==='function'?dictionary.expand(raw):raw,additions=[];SEMANTIC_ALIASES.forEach(function(entry){if(entry.re.test(raw))additions.push(entry.terms);});return additions.length?expanded+' '+additions.join(' '):expanded;}
function normalizeDigits(value){
 return String(value==null?'':value).replace(/[۰-۹٠-٩]/g,function(ch){var fa='۰۱۲۳۴۵۶۷۸۹',ar='٠١٢٣٤٥٦٧٨٩',n=fa.indexOf(ch);return String(n>=0?n:ar.indexOf(ch));});
}
function extractBudget(raw){
 var q=normalizeDigits(raw).replace(/[,٬]/g,''),m=q.match(/(?:تا|زیر|حداکثر|نهایتا|حدود)\s*(\d+(?:\.\d+)?)\s*(میلیون|ملیون|هزار|تومان|تومن)/);
 if(!m)return null;
 var amount=Number(m[1]);if(!Number.isFinite(amount)||amount<=0)return null;
 var unit=m[2]||'',multiplier=/میلیون|ملیون/.test(unit)?1000000:/هزار/.test(unit)?1000:1;
 return {maxPriceToman:Math.round(amount*multiplier),operator:/حدود/.test(m[0])?'around':'max'};
}
function classifyRequest(normalized,conceptDomains){
 var q=normalize(normalized),domains=(conceptDomains||[]).slice(),kind='product';
 var petFood=/غذای\\s*(?:گربه|سگ)|غذای\\s*حیوان|پت\\s*شاپ/.test(q);
 var food=!petFood&&/(?:غذا|خوراکی|مواد\\s*غذایی|نوشیدنی|تنقلات|میوه|سبزی|برنج|روغن\\s*خوراکی|گوشت|مرغ|ماهی|لبنیات|نان|حبوبات|قهوه|چای|آب\\s*معدنی)/.test(q);
 var service=/(?:خدمات|سرویس|تعمیر|نصب|سرویس\\s*دوره|کارشناسی|رزرو|اجاره|آموزش|تدریس|قالیشویی|کارواش|نظافت|باربری|حمل\\s*و\\s*نقل|مشاوره|بیمه)/.test(q);
 if(food){kind='food';domains.push('supermarket');}
 else if(service){
  kind='service';
  if(/خودرو|ماشین|مکانیک|کارواش|کارشناسی|قطعه|لاستیک|بیمه\\s*خودرو/.test(q))domains.push('auto_service');
  if(/بلیط|بلیت|پرواز|قطار|اتوبوس|سفر|حمل\\s*و\\s*نقل/.test(q))domains.push('travel_ticket');
  if(/هتل|ویلا|سوئیت|اقامت|اجاره\\s*اقامت/.test(q))domains.push('lodging');
  if(/آموزش|تدریس|دوره|کلاس|وبینار|مهارت|برنامه\\s*نویسی/.test(q))domains.push('education');
  if(/نظافت|قالیشویی|مبل\\s*شویی|تعمیر\\s*لوازم\\s*خانگی|خدمات\\s*منزل/.test(q))domains.push('home');
 }
 return {kind:kind,domains:Array.from(new Set(domains))};
}
function analyzeQuery(query){
 var original=String(query==null?'':query),normalized=normalize(original),dictionary=window.DigiYarPersianDictionary;
 var concepts=dictionary&&typeof dictionary.resolve==='function'?dictionary.resolve(normalized):[];
 var domains=Array.from(new Set([].concat.apply([],concepts.map(function(c){return c.domains||[];}))));
 var semantic=semanticQuery(normalized),intent=detectIntent(semantic),usage=[],features=[],matchedConcepts=[];
 concepts.forEach(function(concept){
  var aliases=(concept.aliases||[]).map(normalize).filter(Boolean).filter(function(alias){return (' '+normalized+' ').indexOf(' '+alias+' ')>=0;}).sort(function(a,b){return b.length-a.length;});
  if(aliases.length)matchedConcepts.push({id:concept.id,canonical:concept.canonical,matchedAlias:aliases[0],domains:concept.domains||[],intent:concept.intent||null});
 });
 matchedConcepts.sort(function(a,b){return b.matchedAlias.length-a.matchedAlias.length;});
 [['pet_hair',/موی گربه|موی سگ|موی حیوان|موهای حیوان/],['home',/خانه|خونه|منزل|پذیرایی|اتاق خواب/],['work',/محل کار|اداری|دفتر کار|شرکت/],['study',/دانشگاه|دانشجویی|درس|مطالعه/],['gaming',/گیمینگ|بازی|گیم/],['travel',/سفر|مسافرت|کمپینگ/],['photography',/عکاسی|عکس گرفتن|دوربین خوب/],['cleaning',/تمیز|نظافت|شستشو|لکه|پاک کردن/]].forEach(function(rule){if(rule[1].test(normalized))usage.push(rule[0]);});
 [['budget',/ارزان|اقتصادی|مقرون به صرفه|قیمت مناسب|بودجه/],['wireless',/بی.?سیم|وای.?فای|بلوتوثی/],['waterproof',/ضد.?آب/],['compact',/کوچک|جمع.?وجور|کم.?جا/],['professional',/حرفه.?ای|پیشرفته/],['large',/بزرگ|ظرفیت بالا/],['low_power',/کم.?مصرف|مصرف برق پایین/],['quiet',/کم.?صدا|بی.?صدا|ساکت/]].forEach(function(rule){if(rule[1].test(normalized))features.push(rule[0]);});
 var request=classifyRequest(normalized,domains),budget=extractBudget(original),queryMode=/مقایسه|فرق|تفاوت/.test(normalized)?'compare':/فقط.*لینک|لینک مستقیم|جستجوی مستقیم/.test(normalized)?'direct_search':'product_discovery';
 return {original:original,normalized:normalized,canonicalQuery:dictionary&&typeof dictionary.canonicalize==='function'?dictionary.canonicalize(original):normalized,concepts:concepts,matchedConcepts:matchedConcepts,primaryConcept:matchedConcepts[0]||null,domains:domains,inferredDomains:request.domains,requestKind:request.kind,intent:intent,queryMode:queryMode,usage:usage,features:features,budget:budget};
}
function resolveSearchContext(query,filters){
 /* The product/category KB is the sole source of merchant eligibility.
    Intent rules prevent generic word overlap from masquerading as relevance. */
 var analysis=analyzeQuery(query),catalog=getCatalog(),raw=analysis.normalized,concepts=analysis.concepts,conceptDomains=Array.from(new Set((analysis.domains||[]).concat(analysis.inferredDomains||[]))),intent=analysis.intent;
 var stop='برای دنبال میخوام میخواهم می خوام میخام می خوام میخوام میخام میخام مناسب نیاز دارم خرید خریدن بخرم یک یه واسه واس واسه‌ی واسهٔ جهت جهتِ که یه جور یه مدل میشه میشه قیمت بودجه متوسط ارزان گران بهترین خوب محل کارم محل کار اتاق خواب اتاق خونه خانه'.split(' ');
 var semanticRaw=semanticQuery(raw),tokens=wordTokens(semanticRaw).filter(function(t){return stop.indexOf(t)<0;});
 var out=[],seen={},unavailableRoutes=[];
 /* Exact merchant-name/domain lookups are directory requests, not product
    searches. Keep them KB-backed and open the merchant's known homepage. */
 var exactStores=Object.keys(catalog).filter(function(id){
  var st=catalog[id]||{},name=normalize(st.name||''),key=normalize(id);
  var host='';try{host=normalize(new URL(st.homepage||'').hostname.replace(/^www\./i,''));}catch(e){}
  return raw===name||raw===key||(host&&raw===host);
 });
 if(exactStores.length){
  var exactCategories={};
  exactStores.forEach(function(id){var st=catalog[id]||{};exactCategories[id]=(st.domains||[]).map(function(d){return getDomainTitle(d);});});
  return {query:String(query||''),storeIds:exactStores,categoriesByStore:exactCategories,source:'product-category-catalog',intent:'store_lookup'};
 }
 /* Do not stop merely because the product is absent from the local vocabulary. The catalog-level fallback below still routes unknown products to broad merchants. */
 Object.keys(catalog).forEach(function(id){
  var key=String(id).toLowerCase(),store=catalog[id]||{},fields=[].concat(store.products||[],store.aliases||[],store.specialties||[],store.productFamilies||[],store.querySignals||[]);
   /* BerozKala currently diverts phone searches to accessories; Takhfifan redirects to login. Exclude only from phone-product searches, not from other categories. */
   if(intent==='digital_product'&&/(?:گوشی|موبایل)/.test(raw)&&['berozkala','takhfifan'].indexOf(key)>=0)return;
  var hay=normalize(fields.join(' ')),fieldTokens=wordTokens(hay),domains=Array.isArray(store.domains)?store.domains:[];
  /* Request kind is a hard category boundary: food cannot leak into beauty/home, and services cannot leak into ordinary product marketplaces. */
  if(analysis.requestKind==='food'&&domains.indexOf('supermarket')<0)return;
  if(analysis.requestKind==='service'&&!(analysis.inferredDomains||[]).some(function(domain){return domains.indexOf(domain)>=0;}))return;
  var conceptExactMatch=concepts.some(function(concept){return [concept.canonical].concat(concept.aliases||[]).some(function(term){var t=normalize(term);return t.length>1&&(' '+hay+' ').indexOf(' '+t+' ')>=0;});});
  var conceptDomainGeneral=conceptDomains.length>0&&store.storeType==='general'&&domains.some(function(domain){return conceptDomains.indexOf(domain)>=0;});
  var excluded=(store.exclude||[]).some(function(term){var x=normalize(term);return x.length>1&&raw.indexOf(x)>=0&&!(intent==='mobile_accessory'&&key==='janebi'&&x==='موبایل');});
  if(Array.isArray(store.hooshyarExcludeConcepts)&&store.hooshyarExcludeConcepts.indexOf(intent)>=0)return;
  var score=0,matchedPhrase=false;
  fields.forEach(function(field){var f=normalize(field);if(f.length>=3&&raw.indexOf(f)>=0){matchedPhrase=true;score=Math.max(score,10+Math.min(f.length,12));}});
  tokens.forEach(function(t){var matched=fieldTokens.some(function(ft){return ft===t||(t.length>=4&&ft.length>=4&&(ft.indexOf(t)===0||t.indexOf(ft)===0));});if(matched)score+=t.length>=5?2:1;});
  if(intent==='general_product'&&store.storeType==='specialist'){
   if(concepts.length&&!conceptExactMatch)return;
   if(!concepts.length){
    var genericEvidence=/^(?:خانه|آشپزخانه|خانه و آشپزخانه|لوازم خانه|کالا|محصول|خرید|فروش|صنایع دستی|دست ساز|روزمره|مناسب|متنوع|مصرفی)$/;
    var exactProductEvidence=fields.some(function(field){var f=normalize(field);return f.length>=4&&!genericEvidence.test(f)&&raw.indexOf(f)>=0;});
    if(!exactProductEvidence)return;
   }
  }
  if(intent==='office_bag'){
   var generalAllowed=store.storeType==='general'&&fields.some(function(field){return /کیف\s*اداری|کیف کار|کیف دستی اداری/.test(normalize(field));});
   var specialistExact=store.storeType!=='general'&&store.storeType!=='portal'&&fields.some(function(field){return /کیف\s*اداری|کیف کار|کیف دستی اداری/.test(normalize(field));});
   if(!generalAllowed&&!specialistExact)return;
   score=generalAllowed?10:25;
  }else if(intent==='air_purifier'){
   if(!/تصفیه\s*هوا/.test(hay))return;
   score=matchedPhrase?25:12;
  }else if(intent==='upholstery_cleaning'){
   if(store.storeType!=='general'||!/(تمیزکننده مبل پارچه‌ای|دستگاه مبل شوی|فرش شوی|بخارشوی)/.test(hay))return;
   score=matchedPhrase?25:12;
  }else if(intent==='mobile_accessory'||intent==='digital_accessory'){
   /* Classified buy/sell portals are directory destinations, not product-specialist merchants. */
   if(store.storeType==='portal')return;
   if(store.hooshyarExcludeConcepts&&store.hooshyarExcludeConcepts.indexOf(intent)>=0)return;
   var accessoryTerms=/لوازم جانبی|تجهیزات جانبی|قطعات کامپیوتر|کیبورد|ماوس|کابل|شارژر|قاب|گلس|پاوربانک|هندزفری|هدفون|ssd|هارد|رم کامپیوتر|کارت گرافیک|مادربرد/;
   var accessoryMatch=accessoryTerms.test(hay);
   if(!matchedPhrase&&score<4&&!accessoryMatch)return;
   var generalMarketplace=store.storeType==='general'&&['digikala','snappshop','torob','basalam'].indexOf(key)>=0;
   /* Eligibility is catalog-driven: every specialist is evaluated, not a hard-coded store whitelist. */
   if(!generalMarketplace&&store.storeType==='general')return;
   if(!generalMarketplace&&domains.indexOf('accessories')<0&&domains.indexOf('digital')<0)return;
   if(!generalMarketplace&&!accessoryMatch&&score<4&&!matchedPhrase)return;
   if(intent==='mobile_accessory'&&/سامسونگ/.test(raw)&&key==='janebi')return;
   if(intent==='digital_accessory'&&!accessoryMatch)return;
  }else if(intent==='digital_product'){
   var broadDigitalQuery=/کالای دیجیتال|تجهیزات دیجیتال/.test(raw);
   var productTerms=/موبایل|گوشی|لپ\s*تاپ|کامپیوتر|مانیتور|پرینتر|کارت گرافیک|مادربرد|حافظه ssd|هارد|تبلت/;
   if(store.storeType!=='general'&&domains.indexOf('digital')<0)return;
   if(broadDigitalQuery){
    if(domains.indexOf('digital')<0)return;
    score=Math.max(score,10);
   }else{
    if(!productTerms.test(hay))return;
    if(!matchedPhrase&&score<2&&tokens.filter(function(t){return fieldTokens.indexOf(t)>=0;}).length===0)return;
   }
  }else if(intent==='train_ticket'){
   var travelTerms=normalize([].concat(store.products||[],store.aliases||[]).join(' '));
   if(domains.indexOf('travel_ticket')<0||!/(بلیط\s*قطار|بلیت\s*قطار|سفر ریلی)/.test(travelTerms))return;
   score=25;
  }else if(intent==='general_product'&&concepts.length&&conceptExactMatch&&store.storeType!=='portal'&&store.storeType!=='general'&&domains.some(function(domain){return conceptDomains.indexOf(domain)>=0;})){
   /* Exact product-family evidence in a matching specialist domain outranks broad marketplaces. */
   if(excluded)return;
   score=34;
  }else if(intent==='general_product'&&concepts.length&&conceptDomainGeneral){
   /* A recognized product concept is enough to surface relevant general marketplaces
      in its domain even when their catalog only describes the range broadly. */
   if(excluded)return;
   score=conceptExactMatch?28:8;
  }else if(intent==='sunscreen'){
   var sunscreenGeneral=store.storeType==='general'&&['digikala','snappshop','torob','basalam'].indexOf(key)>=0;
   var directStoreTerms=normalize([].concat(store.products||[],store.aliases||[]).join(' '));
   var sunscreenSpecialist=domains.some(function(d){return ['beauty','health','medicine'].indexOf(d)>=0;})&&!domains.some(function(d){return ['digital','furniture','fashion','supermarket','auto','sports','kids','books'].indexOf(d)>=0;})&&/(ضد\s*آفتاب|ضدآفتاب|sunscreen)/.test(directStoreTerms);
   if(!sunscreenGeneral&&!sunscreenSpecialist)return;
   score=sunscreenGeneral?15:25;
  }else if(intent==='kitchen_scale'){
   var kitchenGeneral=store.storeType==='general'&&['digikala','snappshop','torob','basalam'].indexOf(key)>=0;
   var kitchenTerms=normalize([].concat(store.products||[],store.aliases||[]).join(' '));
   var kitchenSpecialist=/(ترازو\s*(?:هوشمند\s*)?آشپزخانه|ترازو دیجیتال آشپزخانه)/.test(kitchenTerms);
   if(!kitchenGeneral&&!kitchenSpecialist)return;
   score=kitchenGeneral?15:25;
  }else{
   var phraseInQuery=fields.some(function(field){var f=normalize(field);return f.length>=4&&raw.indexOf(f)>=0;});
   var strongToken=tokens.some(function(t){return t.length>=4&&fieldTokens.indexOf(t)>=0;});
   if(excluded||(!phraseInQuery&&!strongToken))return;
   if(score<2&&!phraseInQuery)return;
  }
  if(excluded)return;
  var urlResolver=window.DigiYarStoreSearchUrl;
  var verifiedRoute=urlResolver&&typeof urlResolver.resolveSearchRoute==='function'?urlResolver.resolveSearchRoute(key,raw):null;
  /* A homepage is not a product-search result. Hide any merchant without a verified query route. */
  if(!verifiedRoute)return;
  var categories=domains.map(function(d){return getDomainTitle(d);});
  if(!categories.length)categories=[store.storeType==='general'?'فروشگاه عمومی':'فروشگاه تخصصی'];
  if(!seen[key]){seen[key]=true;out.push({id:key,score:score,categories:Array.from(new Set(categories)),routeUnavailable:false});}
 });

 /* Selection is applied after relevance. Re-evaluate selected catalog merchants
    against canonical product-family evidence so legacy intent branches cannot
    silently suppress genuinely relevant user-selected stores. */
 var selectedCandidatesAdded=0;
 if(filters&&filters.active){
  var selectedIds=Array.from(new Set((filters.selectedStoreIds||[]).map(function(id){return String(id).toLowerCase();})));
  var conceptRules={
   office_bag:/کیف\s*اداری|کیف\s*کار|کیف\s*دستی\s*اداری/,
   air_purifier:/تصفیه\s*هوا|هوا\s*تصفیه/,
   upholstery_cleaning:/تمیزکننده\s*مبل|دستگاه\s*مبل\s*شوی|فرش\s*شوی|بخارشوی/,
   mobile_accessory:/لوازم\s*جانبی|تجهیزات\s*جانبی|قاب|گلس|شارژر|کابل|پاوربانک|هندزفری|هدفون/,
   digital_accessory:/لوازم\s*جانبی|تجهیزات\s*جانبی|قطعات\s*کامپیوتر|کیبورد|ماوس|ssd|هارد|رم\s*کامپیوتر|کارت\s*گرافیک|مادربرد/,
   train_ticket:/بلیط\s*قطار|بلیت\s*قطار|سفر\s*ریلی/,
   sunscreen:/ضد\s*آفتاب|ضدآفتاب|sunscreen/,
   kitchen_scale:/ترازو\s*(?:هوشمند\s*)?آشپزخانه|ترازو\s*دیجیتال\s*آشپزخانه/
  };
  selectedIds.forEach(function(id){
   if(seen[id]||!catalog[id])return;
   var store=catalog[id],fields=[].concat(store.products||[],store.aliases||[],store.specialties||[],store.productFamilies||[],store.querySignals||[]);
   var hay=normalize(fields.join(' ')),rule=conceptRules[intent];
   /* Preserve the established general-marketplace boundary for office bags; broad catalog mentions alone are not enough to promote a general aggregator. */
   if(intent==='office_bag'&&store.storeType==='general')return;
   if((store.hooshyarExcludeConcepts||[]).indexOf(intent)>=0)return;
   if((store.exclude||[]).some(function(term){var x=normalize(term);return x.length>1&&raw.indexOf(x)>=0;}))return;
   if((intent==='mobile_accessory'||intent==='digital_accessory'||intent==='upholstery_cleaning')&&store.storeType==='portal')return;
   if(intent==='mobile_accessory'&&/سامسونگ/.test(raw)&&id==='janebi')return;
   var direct=!!(rule&&rule.test(hay));
   if(rule&&!direct)return;
   var fieldTokens=wordTokens(hay);
   var overlap=Array.from(new Set(tokens.filter(function(token){return token.length>=3&&fieldTokens.indexOf(token)>=0;})));
   var phrase=fields.some(function(field){var f=normalize(field);return f.length>=4&&(raw.indexOf(f)>=0||f.indexOf(raw)>=0);});
   if(!direct&&!phrase&&overlap.length<2)return;
   var score=direct?24:(phrase?18:Math.min(12,overlap.length*3));
   var domains=Array.isArray(store.domains)?store.domains:[];
   var categories=domains.map(function(domain){return getDomainTitle(domain);});
   if(!categories.length)categories=[store.storeType==='general'?'فروشگاه عمومی':'فروشگاه تخصصی'];
   var resolver=window.DigiYarStoreSearchUrl;
   var route=resolver&&typeof resolver.resolveSearchRoute==='function'?resolver.resolveSearchRoute(id,raw):null;
   if(!route)return;
   seen[id]=true;
   out.push({id:id,score:score,categories:Array.from(new Set(categories)),routeUnavailable:false});
   selectedCandidatesAdded++;
  });
 }
 /* Unknown-product and broad-category fallback:
    vocabulary coverage is advisory, never a prerequisite for discovery.
    Food requests use grocery merchants; unknown physical products use general
    marketplaces; services are limited to explicitly inferred service domains. */
 if(analysis.requestKind==='food'||analysis.requestKind==='service'||(analysis.requestKind==='product'&&!concepts.length&&!out.length&&!unavailableRoutes.length)){
  var allowedDomains=analysis.inferredDomains||[];
  var selectedSet=filters&&filters.active?new Set((filters.selectedStoreIds||[]).map(function(id){return String(id).toLowerCase();})):null;
  Object.keys(catalog).forEach(function(id){
   var store=catalog[id]||{},type=store.storeType,domains=Array.isArray(store.domains)?store.domains:[];
   if(type==='portal'||(selectedSet&&!selectedSet.has(id)))return;
   var eligible=false;
   if(analysis.requestKind==='product')eligible=type==='general';
   else if(analysis.requestKind==='food')eligible=type==='general'||(type==='specialist'&&domains.indexOf('supermarket')>=0);
   else if(analysis.requestKind==='service')eligible=allowedDomains.length>0&&domains.some(function(domain){return allowedDomains.indexOf(domain)>=0;});
   if(!eligible||seen[id])return;
   var resolver=window.DigiYarStoreSearchUrl,route=resolver&&typeof resolver.resolveSearchRoute==='function'?resolver.resolveSearchRoute(id,raw):null;
   if(!route)return;
   var categories=domains.map(function(domain){return getDomainTitle(domain);});
   if(!categories.length)categories=[type==='general'?'فروشگاه عمومی':'فروشگاه تخصصی'];
   seen[id]=true;
   out.push({id:id,score:5,categories:Array.from(new Set(categories)),routeUnavailable:false});
  });
 }
 out.sort(function(a,b){return b.score-a.score||a.id.localeCompare(b.id);});
 var categoriesByStore={};out.forEach(function(x){categoriesByStore[x.id]=x.categories;});
 return {query:String(query||''),queryAnalysis:analysis,storeIds:out.map(function(x){return x.id;}),eligibleStoreIds:Array.from(new Set(out.map(function(x){return x.id;}).concat(unavailableRoutes.map(function(x){return x.id;})))),routeUnavailableStoreIds:Array.from(new Set(unavailableRoutes.sort(function(a,b){return b.score-a.score;}).map(function(x){return x.id;}))),categoriesByStore:categoriesByStore,source:'product-category-catalog',intent:intent,diagnostics:{catalogCandidateCount:Object.keys(catalog).length,matchedCount:out.length,selectedCandidatesAdded:selectedCandidatesAdded,routeUnavailableCount:unavailableRoutes.length}};
}
function applyStoreSelection(resolved,filters){if(!filters||!filters.active)return resolved;var selected=Array.from(new Set((filters.selectedStoreIds||[]).map(function(id){return String(id).toLowerCase();})));var eligible=resolved.eligibleStoreIds||resolved.storeIds||[];resolved.storeIds=(resolved.storeIds||[]).filter(function(id){return selected.indexOf(String(id).toLowerCase())>=0;});resolved.eligibleStoreIds=eligible.filter(function(id){return selected.indexOf(String(id).toLowerCase())>=0;});resolved.routeUnavailableStoreIds=(resolved.routeUnavailableStoreIds||[]).filter(function(id){return selected.indexOf(String(id).toLowerCase())>=0;});var filteredCategories={};resolved.storeIds.forEach(function(id){if(resolved.categoriesByStore&&resolved.categoriesByStore[id])filteredCategories[id]=resolved.categoriesByStore[id];});resolved.categoriesByStore=filteredCategories;return resolved;}
function isGeneral(id,s){return !!(s&&s.storeType==='general');}
function isPortal(id,s){return !!(s&&s.storeType==='portal');}
function availableDomains(catalog){return DOMAIN_ORDER.filter(function(domain){return Object.keys(catalog).some(function(id){var s=catalog[id]||{};return !isGeneral(id,s)&&!isPortal(id,s)&&Array.isArray(s.domains)&&s.domains.indexOf(domain)>=0;});});}
function featuredFor(domain,catalog){
 var seen={},out=[],featured=FEATURED[domain]||[];
 function add(id,tagline){
  var s=catalog[id];if(!s||isGeneral(id,s)||isPortal(id,s)||seen[id]||!Array.isArray(s.domains)||s.domains.indexOf(domain)<0)return;
  seen[id]=true;out.push({id:id,name:s.name||id,homepage:s.homepage||'',tagline:tagline||((s.specialties||[]).slice(0,2).join('، '))||((s.products||[]).slice(0,3).join('، '))||'برای بررسی گزینه‌های مرتبط',domain:domain});
 }
 featured.forEach(function(entry){add(entry[0],entry[1]);});
 /* Featured entries are only a visual priority, never a whitelist.
    Append every remaining merchant in this domain from the canonical KB. */
 Object.keys(catalog).forEach(function(id){var s=catalog[id]||{};if((s.domains||[]).indexOf(domain)>=0)add(id,'');});
 return out;
}
function fallbackStores(domain,catalog){return Object.keys(catalog).filter(function(id){return !isGeneral(id,catalog[id])&&!isPortal(id,catalog[id])&&(catalog[id].domains||[]).indexOf(domain)>=0;}).slice(0,6).map(function(id){var s=catalog[id];return {id:id,name:s.name||id,homepage:s.homepage||'',tagline:(s.specialties||[]).slice(0,2).join('، ')||'برای بررسی گزینه‌های مرتبط'};});}
function setStoreType(next){
 if(['general','portal','specialist'].indexOf(next)<0)return;
 var toggle=document.getElementById('popularDiscoveryToggle');
 var panel=document.getElementById('popularDiscoveryPanel');
 if(!toggle||!panel)return;
 var isOpen=toggle.getAttribute('aria-expanded')==='true'&&!panel.hidden;
 if(isOpen&&state.type===next){
  toggle.setAttribute('aria-expanded','false');
  panel.hidden=true;
  panel.setAttribute('aria-hidden','true');
  var closeBottom=document.getElementById('popularDiscoveryBottomToggle');
  if(closeBottom)closeBottom.setAttribute('aria-expanded','false');
  return;
 }
 if(state.queryActive){
  state.query='';
  state.queryActive=false;
  state.queryStoreIds=null;
  state.categoriesByStore={};
 }
 state.type=next;
 state.openCategories={};
 if(next==='general')state.openCategories.general=true;
 else if(next==='portal')state.openCategories.portal=true;
 else domainsForSelection().forEach(function(domain){state.openCategories[domain]=true;});
 toggle.setAttribute('aria-expanded','true');
 panel.hidden=false;
 panel.setAttribute('aria-hidden','false');
 panel.dataset.rendered='true';
 var bottom=document.getElementById('popularDiscoveryBottomToggle');
 if(bottom)bottom.setAttribute('aria-expanded','true');
 render();
}
function domainsForSelection(){return availableDomains(getCatalog());}
function render(){
 var root=document.getElementById('v7PopularDiscovery');if(!root)return;
 var catalog=getCatalog(),domains=availableDomains(catalog);
 if(!domains.length){root.innerHTML='<div class="popular-discovery-empty">فهرست فروشگاه‌ها هنوز آماده نیست.</div>';return;}
 if(domains.indexOf(state.domain)<0)state.domain=domains[0];
 var q=normalize(state.query),generalIds=Object.keys(catalog).filter(function(id){return isGeneral(id,catalog[id]);});
 function makeStore(id,domain){var c=catalog[id]||{};return {id:id,name:c.name||id,homepage:c.homepage||'',tagline:((c.specialties||[]).slice(0,2).join('، '))||((c.products||[]).slice(0,3).join('، '))||'برای بررسی گزینه‌های مرتبط',domain:domain||((c.domains||[])[0]||'')};}
 function matches(s){var c=catalog[s.id]||{};if(state.queryActive&&Array.isArray(state.queryStoreIds))return state.queryStoreIds.indexOf(String(s.id||'').toLowerCase())>=0;return !q||normalize([s.name,s.tagline,(c.products||[]).join(' '),(c.aliases||[]).join(' '),(c.specialties||[]).join(' '),(c.productFamilies||[]).join(' '),(c.querySignals||[]).join(' ')].join(' ')).indexOf(q)>=0;}
 var STORE_LOGOS_RAW={
 'اسنپ شاپ':'اسنپ شاپ.webp',
 'ایسام':'ایسام.webp',
 'ایسمینار':'ایسمینار.webp',
 'ایمالز':'ایمالز.webp',
 'باسلام':'باسلام.webp',
  'علی بابا':'علی بابا.webp',
  'علی‌بابا':'علی بابا.webp',
 'بانی مد':'بانی مد.webp',
 'بروز کالا':'بروز کالا.webp',
 'به روز کالا':'به روز کالا.webp',
 'تخفیفان':'تخفیفان.webp',
 'ترب':'ترب.webp',
 'تکنولایف':'تکنولایف.webp',
 'جانبی':'جانبی.webp',
 'جین وست':'جین وست.webp',
 'دیما افیلیت':'دیما افیلیت.webp',
 'افیلیو':'افیلیو.webp',
 'اسکای روم':'اسکای روم.webp',
 'افق کوروش':'افق کوروش.webp',
 'الوکام':'الوکام.webp',
 'باما':'باما.webp',
 'تریپ':'تریپ.webp',
 'جاباما':'جاباما.webp',
 'دانشجویار':'دانشجویار.webp',
 'رجا':'رجا.webp',
 'سفر مارکت':'سفر مارکت.webp',
 'شهروند':'شهروند.webp',
 'طاقچه':'طاقچه.webp',
 'فلای تودی':'فلای تودی.webp',
 'فیدیبو':'فیدیبو.webp',
 'قاصدک ۲۴':'قاصدک ۲۴.webp',
 'مستر بلیط':'مستر بلیط.webp',
 'همیار آی تی':'همیار آی تی.webp',
 'کلاسینو':'کلاسینو.webp',
 '۳۰بوک':'۳۰ بوک.webp',
 'یدک مارکت':'یدک مارکت.webp',
 'یدک یار':'یدک یار.webp',
 'خانومی':'خانومی.webp',
 'داروخانه آنلاین':'داروخانه آنلاین.webp',
 'داروکده':'داروکده.webp',
 'دایان شاپ':'دایان شاپ.webp',
 'درمان کالا':'درمان کالا.webp',
 'دیجی دو':'دیجی دو.png',
 'دیجی لند':'دیجی لند.webp',
 'دیجی کالا':'دیجی کالا.webp',
 'دیوار':'دیوار.webp',
 'سفر می':'سفر می.webp',
 'سفری می':'سفر می.webp',
 'سولو کالا':'سولو کالا.webp',
 'سولوکالا':'سولو کالا.webp',
 'شاواز':'شاواز.webp',
 'شب':'شب.webp',
 'شیپور':'شیپور.webp',
 'مثبت سبز':'مثبت سبز.webp',
 'مدیسه':'مدیسه.webp',
 'مقداد آی تی':'مقداد آی تی.webp',
 'موبایل آی آر':'موبایل آی آر.webp',
 'موبایل‌آی‌آر':'موبایل آی آر.webp',
 'موبایل ۱۴۰':'موبایل ۱۴۰.webp',
 'مکتب خونه':'مکتب خونه.webp',
 'می مارکت':'می مارکت.webp',
 'نشاط رخ':'نشاط رخ.webp',
 'پینکت':'پینکت.webp',
 'کارنامه':'کارنامه.webp',
 'کالا ۳۶۰':'کالا ۳۶۰.webp',
 'کالا۳۶۰':'کالا ۳۶۰.webp',
 'کالاتیک':'کالاتیک.webp',
 'گوشی شاپ':'گوشی شاپ.webp',
 '۱۹ کالا':'۱۹ کالا.webp',
 '۱۹کالا':'۱۹ کالا.webp',
 'اسنپ‌شاپ':'اسنپ شاپ.webp',
 'به‌روزکالا':'به روز کالا.webp',
 'دیجی‌دو':'دیجی دو.png',
 'ایران ستکور':'ایران ستکور.webp',
 'پرتو چوب':'پرتو چوب.webp',
 'تیدا چوب':'تیدا چوب..webp',
 'چوبینه':'چوبینه.webp',
 'چیدا هوم':'چیدا هوم.webp',
 'مبل ایران':'مبل ایران.webp',
 'اسپرت لند':'اسپرت لند.webp',
 'آیسو کالکشن':'آیسو کالکشن.webp',
 'بانی استایل':'بانی استایل.webp',
 'دیجی استایل':'دیجی استایل.webp',
 'شیکستون':'شیکستون..webp',
 'دیجی‌لند':'دیجی لند.webp',
 'دیجی‌کالا':'دیجی کالا.webp',
 'مقداد آی‌تی':'مقداد آی تی.webp',
 'مکتب‌خونه':'مکتب خونه.webp',
 'می‌مارکت':'می مارکت.webp',
 'گوشی‌شاپ':'گوشی شاپ.webp',
 'ازکی':'ازکی.webp',
 'ایران میز':'ایران میز.webp',
 'بتادنت':'بتا دنت.webp',
 'بیمه بازار':'بیمه بازار.webp',
 'بیمه دات کام':'بیمه دات کام.webp',
 'داروخانه صبا':'داروخانه صبا.webp',
 'روژا شاپ':'روژا شاپ.webp',
 'زیبامون':'زیبامون.webp',
 'مو تن رو':'مو تن رو.webp',
 'نی نی سایت':'نی نی سایت.webp',
 'آیتول':'آیتول.webp',
 'اسکای روم':'اسکای روم.webp',
 'اکالا':'اُکالا.webp',
 'اُکالا':'اُکالا.webp',
 'تاپ لرن':'تاپ لرن.webp',
 'تاپ‌لرن':'تاپ لرن.webp',
 'جانبو':'جانبو.webp',
 'خودرو۴۵':'خودرو ۴۵.webp',
 'خودرو ۴۵':'خودرو ۴۵.webp',
 'راکت':'راکت.webp',
 'سبزلرن':'سبز لرن.webp',
 'سبز لرن':'سبز لرن.webp',
 'فرادرس':'فرادرس.webp',
 'فلای سپهران':'فلای سپهران.webp',
 'کلید':'کلید.webp',
 'کوئرا':'کوئرا.webp',
 'هایپرمی':'هایپرمی.webp',
 'همراه مکانیک':'همراه مکانیک.webp',
 'اقامت ۲۴':'اقامت ۲۴.webp',
 'اقامت24':'اقامت ۲۴.webp',
 'سبز گستر':'سبز گستر.webp'
 };
 var STORE_LOGOS={};
 Object.keys(STORE_LOGOS_RAW).forEach(function(name){STORE_LOGOS[normalize(name)]=STORE_LOGOS_RAW[name];});
 var STORE_LOGOS_BY_ID={
  tapsishop:'تپسی شاپ.webp',
  parsghate:'پارس قطعه.webp',
  mashinkhan:'ماشین خان.webp',
  badaneshargh:'بدنه شرق.webp',
  snappmarket:'اسنپ مارکت.webp',
  tapsimarket:'تپسی مارکت.webp',
  digikalajet:'دیجی کالا جت.webp',
  amiran:'امیران.webp',
  sorena:'سورنا.webp',
  etkala:'اتکالا.webp',
  etkaline:'اتکالاین.webp',
  dailymarket:'دیلی مارکت.webp',
  hyperstar:'هایپر استار.webp',
  whalemarket:'وال مارکت.webp',
  snappfood:'اسنپ فود.webp',
  tapsifood:'تپسی فود.webp',
  jooyeshgar:'جویشگر.webp',

  divar:'دیوار.webp',
  sheypoor:'شیپور.webp',
  mobileir:'موبایل آی آر.webp',
  mobile140:'موبایل ۱۴۰.webp',
  kala360:'کالا ۳۶۰.webp',
  '19kala':'۱۹ کالا.webp',
  emalls:'ایمالز.webp',
  berozkala:'بروز کالا.webp',
  kalatik:'کالاتیک.webp',
  solokala:'سولو کالا.webp',
  safarme:'سفر می.webp',
  iranmiz:'ایران میز.webp',
  iransetkor:'ایران ستکور.webp',
  partochoob:'پرتو چوب.webp',
  tidawood:'تیدا چوب..webp',
  choobineh:'چوبینه.webp',
  chidahome:'چیدا هوم.webp',
  mobliran:'مبل ایران.webp',
  sportland:'اسپرت لند.webp',
  aysoocollection:'آیسو کالکشن.webp',
  banistyle:'بانی استایل.webp',
  digistyle:'دیجی استایل.webp',
  shixon:'شیکستون..webp',
  azki:'ازکی.webp',
  betadent:'بتا دنت.webp',
  bimebazar:'بیمه بازار.webp',
  bimeh:'بیمه دات کام.webp',
  dimaaffiliate:'دیما افیلیت.webp',
  affilio:'افیلیو.webp',
  saba:'داروخانه صبا.webp',
  rojashop:'روژا شاپ.webp',
  zibamoon:'زیبامون.webp',
  mootanroo:'مو تن رو.webp',
  ninisite:'نی نی سایت.webp',
  skyroom:'اسکای روم.webp',
  ofoghkoroosh:'افق کوروش.webp',
  alocom:'الوکام.webp',
  bama:'باما.webp',
  trip:'تریپ.webp',
  jobama:'جاباما.webp',
  daneshjooyar:'دانشجویار.webp',
  raja:'رجا.webp',
  safarmarket:'سفر مارکت.webp',
  shahrvand:'شهروند.webp',
  taaghche:'طاقچه.webp',
  flytoday:'فلای تودی.webp',
  fidibo:'فیدیبو.webp',
  ghasedak24:'قاصدک ۲۴.webp',
  mrbilit:'مستر بلیط.webp',
  hamyarit:'همیار آی تی.webp',
  classino:'کلاسینو.webp',
  book30:'۳۰ بوک.webp',
  yadakmarket:'یدک مارکت.webp',
  yadakyar:'یدک یار.webp',
  snappshop:'اسنپ شاپ.webp',
  esam:'ایسام.webp',
  eseminar:'ایسمینار.webp',
  basalam:'باسلام.webp',
  banimode:'بانی مد.webp',
  takhfifan:'تخفیفان.webp',
  torob:'ترب.webp',
  technolife:'تکنولایف.webp',
  janebi:'جانبی.webp',
  jeanswest:'جین وست.webp',
  khanoumi:'خانومی.webp',
  darukade:'داروکده.webp',
   alibaba:'علی بابا.webp',
  dayan:'دایان شاپ.webp',
  darmankala:'درمان کالا.webp',
  digido:'دیجی دو.png',
  digiland:'دیجی لند.webp',
  digikala:'دیجی کالا.webp',
  shavaz:'شاواز.webp',
  shab:'شب.webp',
  mosbatesabz:'مثبت سبز.webp',
  modiseh:'مدیسه.webp',
  meghdadit:'مقداد آی تی.webp',
  maktabkhooneh:'مکتب خونه.webp',
  memarket:'می مارکت.webp',
  neshatrokh:'نشاط رخ.webp',
  pinket:'پینکت.webp',
  karnameh:'کارنامه.webp',
  gooshishop:'گوشی شاپ.webp',
  aytol:'آیتول.webp',
  skyroom:'اسکای روم.webp',
  okala:'اُکالا.webp',
  toplearn:'تاپ لرن.webp',
  janbo:'جانبو.webp',
  khodro45:'خودرو ۴۵.webp',
  roocket:'راکت.webp',
  sabzlearn:'سبز لرن.webp',
  faradars:'فرادرس.webp',
  flysepehran:'فلای سپهران.webp',
  kilid:'کلید.webp',
  quera:'کوئرا.webp',
  hyperme:'هایپرمی.webp',
  hamrahmechanic:'همراه مکانیک.webp',
  eghamat24:'اقامت ۲۴.webp',
  sabzgostar:'سبز گستر.webp'
 };
 function card(s,domainTitle){
  var c=catalog[s.id]||{},route=state.queryActive&&window.DigiYarStoreSearchUrl&&typeof window.DigiYarStoreSearchUrl.resolveRoute==='function'?window.DigiYarStoreSearchUrl.resolveRoute(s.id,state.query):null,
   url=state.queryActive?(route&&route.url||(window.DigiYarStoreSearchUrl&&typeof window.DigiYarStoreSearchUrl.resolve==='function'?window.DigiYarStoreSearchUrl.resolve(s.id,state.query):'')||(c.homepage||s.homepage||'')):(s.homepage||c.homepage||''),
   fallback=!!(state.queryActive&&url&&(!route||route.kind==='homepage_fallback')),
   homepage=!!route&&route.kind==='homepage',
   logo=STORE_LOGOS_BY_ID[String(s.id||'').toLowerCase()]||STORE_LOGOS[normalize(s.name)],
   initials=String(s.id||s.name||'ST').replace(/[^a-z0-9]/gi,'').slice(0,2).toUpperCase()||'ST',
   brand=logo?'<img class="popular-discovery-store-logo" src="assets/store-logos/'+esc(logo)+'" alt="'+esc(s.name||'لوگوی فروشگاه')+'" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="popular-discovery-store-monogram" hidden aria-hidden="true">'+esc(initials)+'</span>':'<span class="popular-discovery-store-monogram" aria-hidden="true">'+esc(initials)+'</span>',
   accessibleLabel=fallback?'ورود به صفحهٔ اصلی '+s.name+'؛ جست‌وجوی مستقیم تأیید نشده':(homepage?'ورود به صفحهٔ اصلی '+s.name:'مشاهدهٔ نتایج جست‌وجو در '+s.name),
   content=brand+'<span class="popular-discovery-store-name">'+esc(s.name)+'</span>';
  return url?'<a class="popular-discovery-store" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(accessibleLabel)+'" title="'+esc(accessibleLabel)+'">'+content+'</a>':'<span class="popular-discovery-store popular-discovery-store-unavailable" aria-label="'+esc(s.name)+'؛ نشانی در حال تکمیل">'+content+'</span>';
 }
 function accordion(key,title,icon,description,items){
  var open=!!state.openCategories[key],cards=items.map(function(s){return card(s,title);}).join('');
  if(q&&!items.length)return '';
  return '<section class="popular-discovery-accordion'+(open?' is-open':'')+'"'+(key==='search-results'?' data-search-results="true"':'')+'><button type="button" class="popular-discovery-accordion-trigger" data-accordion-key="'+esc(key)+'" aria-expanded="'+(open?'true':'false')+'" aria-controls="popularDiscoveryPanel-'+esc(key)+'">'+(icon?'<span class="popular-discovery-accordion-icon" aria-hidden="true">'+esc(icon)+'</span>':'')+'<span class="popular-discovery-accordion-title-wrap"><strong>'+esc(title)+'</strong>'+(key==='search-results'&&description?'<span class="popular-discovery-query-text">'+esc(description)+'</span>':(description?'<small>'+esc(description)+'</small>':''))+'</span></button><button type="button" class="popular-discovery-accordion-chevron" data-accordion-key="'+esc(key)+'" aria-label="'+(open?'بستن':'باز کردن')+' '+esc(title)+'" aria-expanded="'+(open?'true':'false')+'" aria-controls="popularDiscoveryPanel-'+esc(key)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="popular-discovery-accordion-panel" id="popularDiscoveryPanel-'+esc(key)+'"'+(open?'':' hidden')+'><div class="popular-discovery-store-grid">'+(cards||'<div class="popular-discovery-empty">فروشگاهی در این دسته پیدا نشد.</div>')+'</div></div></section>';
 }
 var general=generalIds.map(function(id){return makeStore(id,'');}).filter(matches);
 var portalIds=Object.keys(catalog).filter(function(id){return isPortal(id,catalog[id]);});
 var portals=portalIds.map(function(id){return makeStore(id,'portal');}).filter(matches);
 var html='';
 if(state.queryActive){
  var uniqueItems=[],seenSearchIds={};
  (state.queryStoreIds||[]).forEach(function(id){
   id=String(id||'').toLowerCase();if(!id||seenSearchIds[id]||!catalog[id])return;
   var route=window.DigiYarStoreSearchUrl&&typeof window.DigiYarStoreSearchUrl.resolveRoute==='function'?window.DigiYarStoreSearchUrl.resolveRoute(id,state.query):null;
   var searchUrl=(route&&route.url)||(window.DigiYarStoreSearchUrl&&typeof window.DigiYarStoreSearchUrl.resolve==='function'?window.DigiYarStoreSearchUrl.resolve(id,state.query):'')||(catalog[id]&&catalog[id].homepage)||'';
   if(!searchUrl)return;
   seenSearchIds[id]=true;
   var store=catalog[id]||{},cats=state.categoriesByStore[id]||((store.domains||[]).map(function(d){return getDomainTitle(d);}));
   if(!cats.length)cats=[isGeneral(id,store)?'فروشگاه عمومی':(isPortal(id,store)?'درگاه خرید و فروش':'فروشگاه تخصصی')];
   uniqueItems.push({id:id,name:store.name||id,homepage:store.homepage||'',tagline:'دسته‌بندی: '+Array.from(new Set(cats)).join('، '),domain:(store.domains||[])[0]||''});
  });
  html=accordion('search-results','فروشگاه‌های مرتبط با جست‌وجوی هوش‌یار:', '',state.query,uniqueItems);
 }else if(state.type==='general'){
  html=accordion('general','فروشگاه‌های عمومی','🏬','بازارگاه‌ها و فروشگاه‌های چنددسته‌ای',general);
 }else if(state.type==='portal'){
  html=accordion('portal','درگاه‌های خرید و فروش','⇄','کالاهای نو و دست دوم در همه حوزه‌ها',portals);
 }else{
  html=domains.map(function(domain){
   var meta=getDomainMeta(domain);
   var items=featuredFor(domain,catalog).filter(matches);
   return accordion(domain,meta.title,meta.icon,meta.subtitle,items);
  }).join('');
 }
 var typeTabs='<div class="popular-discovery-type-tabs" role="group" aria-label="نوع فروشگاه"><button type="button" data-store-type="general" aria-pressed="'+(state.type==='general'?'true':'false')+'">فروشگاه‌های عمومی</button><button type="button" data-store-type="portal" aria-pressed="'+(state.type==='portal'?'true':'false')+'">درگاه‌های خرید و فروش</button><button type="button" data-store-type="specialist" aria-pressed="'+(state.type==='specialist'?'true':'false')+'">فروشگاه‌های تخصصی</button></div>';
 var tabsRoot=document.getElementById('v7PopularDiscoveryTabs');if(tabsRoot)tabsRoot.innerHTML=typeTabs;
 root.innerHTML='<div class="popular-discovery-accordion-list" aria-live="polite">'+(html||'<div class="popular-discovery-empty">برای این عبارت فروشگاهی در این دسته پیدا نشد.</div>')+'</div>';
 if(state.queryActive&&!html){
  var emptyNotice=root.querySelector('.popular-discovery-empty');
  if(emptyNotice){
   if(!document.getElementById('v8-hooshyar-negative-highlight-style')){
    var negativeStyle=document.createElement('style');
    negativeStyle.id='v8-hooshyar-negative-highlight-style';
    negativeStyle.textContent='.popular-discovery-empty.v8-hooshyar-negative-highlight{outline:2px solid rgba(220,53,69,.82)!important;outline-offset:4px!important;box-shadow:0 0 0 5px rgba(220,53,69,.10)!important;border-radius:12px;animation:v8HooshyarNegativePulse 1.2s ease 2}@keyframes v8HooshyarNegativePulse{0%,100%{outline-color:rgba(220,53,69,.28);box-shadow:0 0 0 2px rgba(220,53,69,.04)}50%{outline-color:rgba(220,53,69,.95);box-shadow:0 0 0 6px rgba(220,53,69,.16)}}@media(prefers-reduced-motion:reduce){.popular-discovery-empty.v8-hooshyar-negative-highlight{animation:none!important}}';
    document.head.appendChild(negativeStyle);
   }
   emptyNotice.classList.add('v8-hooshyar-negative-highlight');
   /* Inline styling makes the temporary red highlight reliable even if theme CSS overrides component styles. */
   emptyNotice.style.setProperty('outline','2px solid rgba(220,53,69,.92)','important');
   emptyNotice.style.setProperty('outline-offset','5px','important');
   emptyNotice.style.setProperty('box-shadow','0 0 0 6px rgba(220,53,69,.16)','important');
   emptyNotice.style.setProperty('border-radius','12px','important');
   emptyNotice.style.setProperty('transition','outline-color .25s ease, box-shadow .25s ease','important');
   emptyNotice.scrollIntoView({behavior:'smooth',block:'center'});
   var pulseCount=0,negativePulse=setInterval(function(){
    pulseCount++;
    var strong=pulseCount%2===1;
    emptyNotice.style.setProperty('outline-color',strong?'rgba(220,53,69,.98)':'rgba(220,53,69,.3)','important');
    emptyNotice.style.setProperty('box-shadow',strong?'0 0 0 7px rgba(220,53,69,.2)':'0 0 0 2px rgba(220,53,69,.05)','important');
    if(pulseCount>=6){clearInterval(negativePulse);emptyNotice.classList.remove('v8-hooshyar-negative-highlight');emptyNotice.style.removeProperty('outline');emptyNotice.style.removeProperty('outline-offset');emptyNotice.style.removeProperty('box-shadow');emptyNotice.style.removeProperty('border-radius');emptyNotice.style.removeProperty('transition');emptyNotice.style.removeProperty('outline-color');}
   },400);
  }
 }
 root.querySelectorAll('[data-accordion-key]').forEach(function(btn){btn.addEventListener('click',function(){var key=btn.getAttribute('data-accordion-key');state.openCategories[key]=!state.openCategories[key];render();});});
 (tabsRoot||root).querySelectorAll('[data-store-type]').forEach(function(btn){btn.addEventListener('click',function(){setStoreType(btn.getAttribute('data-store-type'));});});

}
function init(){
 var toggle=document.getElementById('popularDiscoveryToggle'),panel=document.getElementById('popularDiscoveryPanel');
 if(!toggle||!panel)return;
 toggle.setAttribute('aria-expanded','false');panel.hidden=true;
 var bottomToggle=document.getElementById('popularDiscoveryBottomToggle');
 if(bottomToggle)bottomToggle.addEventListener('click',function(){toggle.click();});
 toggle.addEventListener('click',function(){var open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));panel.hidden=!open;var bottom=document.getElementById('popularDiscoveryBottomToggle');if(bottom)bottom.setAttribute('aria-expanded',String(open));if(!panel.dataset.rendered){render();panel.dataset.rendered='true';}});
 window.addEventListener('digiyar:v7-hooshyar-cleared',function(){state.query='';state.queryActive=false;state.queryStoreIds=null;state.categoriesByStore={};state.openCategories={};state.type='general';render();var p=document.getElementById('popularDiscoveryPanel'),t=document.getElementById('popularDiscoveryToggle'),b=document.getElementById('popularDiscoveryBottomToggle');if(p)p.hidden=true;if(t)t.setAttribute('aria-expanded','false');if(b)b.setAttribute('aria-expanded','false');if(p)delete p.dataset.rendered;});
 window.DigiYarPopularStoreDiscovery={version:VERSION,render:render,analyzeQuery:analyzeQuery,resolveSearchContext:resolveSearchContext,auditCatalogRoutes:function(){var kb=window.DigiYarStoreBusinessDomains,catalog=getCatalog(),resolver=window.DigiYarStoreSearchUrl,byDomain={},configured=[],fallback=[],missing=[];Object.keys(catalog).forEach(function(id){var s=catalog[id]||{},domains=s.domains||['uncategorized'],direct=!!(resolver&&typeof resolver.hasSearchHandler==='function'&&resolver.hasSearchHandler(id)),hasRoute=!!(resolver&&typeof resolver.hasHandler==='function'&&resolver.hasHandler(id));if(direct)configured.push(id);else if(hasRoute)fallback.push(id);else missing.push(id);domains.forEach(function(domain){if(!byDomain[domain])byDomain[domain]={title:getDomainTitle(domain),total:0,configured:0,homepageFallback:0,missing:0,missingIds:[],fallbackIds:[]};byDomain[domain].total++;var field=direct?'configured':hasRoute?'homepageFallback':'missing';byDomain[domain][field]++;if(!direct&&hasRoute)byDomain[domain].fallbackIds.push(id);if(!hasRoute)byDomain[domain].missingIds.push(id);});});return {catalogCount:Object.keys(catalog).length,configuredHandlerCount:configured.length,homepageFallbackCount:fallback.length,missingHandlerCount:missing.length,configuredIds:configured.sort(),homepageFallbackIds:fallback.sort(),missingIds:missing.sort(),byDomain:byDomain};},setSearchContext:function(query,filters){var resolved=applyStoreSelection(resolveSearchContext(query,filters),filters);state.query=String(query||'').trim();state.queryActive=!!state.query;state.queryStoreIds=resolved.storeIds||[];state.categoriesByStore=resolved.categoriesByStore||{};state.openCategories={};if(state.queryActive){state.openCategories['search-results']=true;state.type='specialist';toggle.setAttribute('aria-expanded','true');panel.hidden=false;var bottom=document.getElementById('popularDiscoveryBottomToggle');if(bottom)bottom.setAttribute('aria-expanded','true');panel.dataset.rendered='true';}render();return {query:state.query,storeIds:state.queryStoreIds.slice(),eligibleStoreIds:(resolved.eligibleStoreIds||resolved.storeIds||[]).slice(),routeUnavailableStoreIds:(resolved.routeUnavailableStoreIds||[]).slice(),categoriesByStore:resolved.categoriesByStore,source:resolved.source,intent:resolved.intent,selectionActive:!!(filters&&filters.active),selectedStoreIds:filters&&filters.active?Array.from(new Set((filters.selectedStoreIds||[]).map(function(id){return String(id).toLowerCase();}))):[],diagnostics:resolved.diagnostics||{catalogCandidateCount:Object.keys(getCatalog()).length,matchedCount:resolved.storeIds.length,routeUnavailableCount:(resolved.routeUnavailableStoreIds||[]).length}};},clearSearchContext:function(){state.query='';state.queryActive=false;state.queryStoreIds=null;state.categoriesByStore={};state.openCategories={};render();},open:function(){toggle.setAttribute('aria-expanded','true');panel.hidden=false;var bottom=document.getElementById('popularDiscoveryBottomToggle');if(bottom)bottom.setAttribute('aria-expanded','true');if(!panel.dataset.rendered){render();panel.dataset.rendered='true';}},close:function(){toggle.setAttribute('aria-expanded','false');panel.hidden=true;var bottom=document.getElementById('popularDiscoveryBottomToggle');if(bottom)bottom.setAttribute('aria-expanded','false');}};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){init();render();});else{init();render();}
})();
