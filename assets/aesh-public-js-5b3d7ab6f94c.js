/* AESH rescue: original scripts in exact order, no logic removed. */

;
/* ========== assets/aesh-static.js ========== */
/* AESH public pages. No SPA, no index.html fetch, no CMS data fetched for ordinary pages. */
(function(){
'use strict';
// Non-critical remote font/icon CSS must never block initial paint.
function aeshActivateLateCss() {
  for (const link of document.querySelectorAll('link[data-aesh-noncritical-css]')) link.media = 'all';
}
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', aeshActivateLateCss, { once: true });
else aeshActivateLateCss();

const $=id=>document.getElementById(id);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const base=location.hostname.endsWith('.github.io')&&location.hostname!=='aesh-test.github.io'?'/aesh/':'/';
function sitePath(s){return base+String(s||'').replace(/^\//,'');}
window.__AESH_BASE_PATH__=base==='/'?'':base.slice(0,-1);
window.isEditMode=false;
function fa(t){return String(t).replace(/[0-9]/g,x=>'۰۱۲۳۴۵۶۷۸۹'[Number(x)]);}
function navigate(url){if(!storeDraftBeforeNavigation(url))location.assign(url);}
// Return true so normal links navigate between genuinely independent pages.
window.handleSiteLink=function(){return true;};
window.go=function(name){navigate(sitePath(name==='home'?'':name+'/'));};
window.openMobileNav=function(){const n=$('mobileNavOverlay'),b=$('mobileMenuBtn');if(!n)return;n.classList.add('show');n.setAttribute('aria-hidden','false');document.body.classList.add('mobile-nav-open');if(b){b.setAttribute('aria-expanded','true');b.innerHTML='<i class="fas fa-times"></i>';}};
window.closeMobileNav=function(){const n=$('mobileNavOverlay'),b=$('mobileMenuBtn');if(!n)return;n.classList.remove('show');n.setAttribute('aria-hidden','true');document.body.classList.remove('mobile-nav-open');if(b){b.setAttribute('aria-expanded','false');b.innerHTML='<i class="fas fa-bars"></i>';}};
window.toggleMobileNav=function(){const n=$('mobileNavOverlay');if(n&&n.classList.contains('show'))closeMobileNav();else openMobileNav();};
window.toggleTheme=function(){const now=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=now;try{localStorage.setItem('ed_theme',now)}catch(e){};const icon=$('themeBtn')?.querySelector('i');if(icon)icon.className=now==='dark'?'fas fa-sun':'fas fa-moon';};
try{document.documentElement.dataset.theme=localStorage.getItem('ed_theme')==='dark'?'dark':'light';}catch(e){}
/* Lazy, same-page editor: the existing full editor remains in its own same-origin
   iframe. The public URL never changes and public CSS/DOM are never replaced. */
let inlineShell=null,inlineFrame=null,inlineMode='modal',pendingEditorNavigation=null;
function storeDraftBeforeNavigation(url){
 if(!inlineShell||inlineShell.hidden||!inlineFrame||pendingEditorNavigation)return false;
 pendingEditorNavigation=String(url);
 inlineFrame.contentWindow?.postMessage({channel:EDITOR_CHANNEL,type:'persist-before-navigation'},location.origin);
 return true;
}
document.addEventListener('click',function(e){
 if(!inlineShell||inlineShell.hidden||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
 let url;try{url=new URL(a.href,location.href);}catch(err){return;}
 if(url.origin!==location.origin||url.pathname===location.pathname&&url.search===location.search&&url.hash)return;
 if(storeDraftBeforeNavigation(url.href))e.preventDefault();
},true);
const EDITOR_CHANNEL='aesh-inline-editor-v1';
function inlineEditorMessage(e){
 if(!inlineFrame||e.source!==inlineFrame.contentWindow||e.origin!==location.origin)return;
 const msg=e.data;if(!msg||msg.channel!==EDITOR_CHANNEL)return;
  if(msg.type==='ready'){
    inlineShell.hidden=false;
    inlineFrame.contentWindow?.postMessage({channel:EDITOR_CHANNEL,type:'open'},location.origin);
    return;
  }
 if(msg.type==='draft-saved'){
   const url=pendingEditorNavigation;pendingEditorNavigation=null;
   if(msg.ok&&url)location.assign(url);
   else alert('ذخیره پیش نویس انجام نشد. صفحه تغییر نکرد تا ویرایش های شما از دست نرود.');
   return;
 }
 if(msg.type==='dismiss'||msg.type==='idle'){
   // Idle is sent before the login dialog opens; only dismiss explicitly closes.
   if(msg.type==='dismiss')inlineShell.hidden=true;
   return;
 }
 if(['panel','modal','workspace'].includes(msg.type)){
   inlineMode=msg.type;
   inlineShell.dataset.mode=inlineMode;
   inlineShell.hidden=false;
 }
}
window.addEventListener('message',inlineEditorMessage);
function openInlineEditor(){
 if(inlineShell){
   if(!inlineShell.hidden){inlineShell.hidden=true;return;}
   inlineShell.hidden=false;
   inlineFrame.contentWindow?.postMessage({channel:EDITOR_CHANNEL,type:'open'},location.origin);
   return;
 }
 const css=document.createElement('link');css.id='aesh-inline-host-style';css.rel='stylesheet';css.href=sitePath('assets/aesh-inline-host.css');document.head.appendChild(css);
 inlineShell=document.createElement('div');inlineShell.id='aesh-inline-host';
 inlineShell.dataset.mode=inlineMode;inlineShell.setAttribute('role','region');
 inlineShell.setAttribute('aria-label','ویرایشگر انجمن در همین صفحه');
 inlineFrame=document.createElement('iframe');inlineFrame.title='ویرایشگر انجمن ادیتوران شایسته';
 inlineFrame.setAttribute('allow','clipboard-read; clipboard-write');
 inlineShell.appendChild(inlineFrame);document.body.appendChild(inlineShell);
 let path=document.body.dataset.aeshPath||location.pathname;
 const baseRoot=window.__AESH_BASE_PATH__||'';
 if(baseRoot&&path.startsWith(baseRoot+'/'))path=path.slice(baseRoot.length);
 // A frame load is a fallback; the bridge's ready handshake is authoritative.
 inlineFrame.addEventListener('load',()=>{
   inlineFrame.contentWindow?.postMessage({channel:EDITOR_CHANNEL,type:'open'},location.origin);
 });
 inlineFrame.src=sitePath('editor/')+'?view='+encodeURIComponent(path||'/')+'&inline=1';
}
window.toggleEdit=openInlineEditor;
document.addEventListener('keydown',e=>{
 if(e.ctrlKey&&e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='e'){e.preventDefault();toggleEdit();}
 if(e.key==='Escape'){closeMobileNav();closeGlobalSearch();}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch();}
});
function scrollStatus(){const h=$('header'),y=window.scrollY;if(h)h.classList.toggle('scrolled',y>60);const p=$('progress'),doc=document.documentElement;
 if(p)p.style.width=(100*y/Math.max(1,doc.scrollHeight-innerHeight))+'%';const top=$('backTop');if(top)top.classList.toggle('show',y>400);
}
window.addEventListener('scroll',scrollStatus,{passive:true});
function reveal(){const observer='IntersectionObserver' in window?new IntersectionObserver(es=>{for(const ent of es){if(ent.isIntersecting){ent.target.classList.add('visible');observer.unobserve(ent.target);}}},{threshold:.04}):null;
 for(const node of $$('.reveal')){if(!observer||node.getBoundingClientRect().top<innerHeight*.98)node.classList.add('visible');else observer.observe(node);}}
window.showRulesTab=function(which){const legal=which==='legal';for(const [id,active] of [['rulesPanelInternal',!legal],['rulesPanelLegal',legal]]){const el=$(id);if(el){el.classList.toggle('active',active);el.hidden=!active;}}
 for(const [id,on] of [['rulesTabInternal',!legal],['rulesTabLegal',legal]]){const el=$(id);if(el){el.classList.toggle('active',on);el.setAttribute('aria-selected',String(on));}}};
let portfolioFilter='all';let galleryCount=12;
function redrawPortfolio(){const cards=$$('#portfolioGrid .portfolio-card');let visible=0;for(const card of cards){const allowed=card.dataset.cloudPending!=='true'&&(portfolioFilter==='all'||card.dataset.ownerType===portfolioFilter);
 card.dataset.filterHidden=String(!allowed);if(allowed){card.dataset.moreHidden=String(visible>=galleryCount);visible++;}}
 const count=$('portfolioCount');if(count)count.textContent=fa(visible)+' اثر';const more=$('portfolioMoreBtn');if(more){more.classList.toggle('show',visible>galleryCount);more.hidden=visible<=galleryCount;}
 const empty=$('portfolioEmpty');if(empty)empty.classList.toggle('show',visible===0);
 hydratePortfolio();}
window.aeshRedrawPortfolio=redrawPortfolio;
window.setPortfolioFilter=function(f){portfolioFilter=['all','teacher','student'].includes(f)?f:'all';galleryCount=12;$$('.portfolio-tab').forEach(x=>x.classList.toggle('active',x.dataset.filter===portfolioFilter));redrawPortfolio();};
window.showMorePortfolio=function(){galleryCount+=12;redrawPortfolio();};
let thumbObserver;
function hydratePortfolio(){const nodes=$$('.portfolio-card-media[data-src]');function fill(el){const url=el.getAttribute('data-src');if(!url||el.querySelector('img'))return;const img=document.createElement('img');img.src=url;img.alt=el.getAttribute('data-alt')||'نمونه‌کار';img.decoding='async';if(el.getBoundingClientRect().top<innerHeight*.95){img.loading='eager';img.fetchPriority='high';}else{img.loading='lazy';}// Keep first visible published artwork prioritized.
 img.addEventListener('load',()=>{el.style.setProperty('--portfolio-bg','url('+JSON.stringify(img.currentSrc||img.src)+')');el.classList.remove('portfolio-loading');});
 img.addEventListener('error',()=>{if(el.dataset.fullSrc&&img.src!==el.dataset.fullSrc)img.src=el.dataset.fullSrc},{once:true});el.appendChild(img);}
 if(!('IntersectionObserver' in window)){nodes.forEach(fill);return;}if(!thumbObserver)thumbObserver=new IntersectionObserver(es=>es.forEach(ent=>{if(ent.isIntersecting){fill(ent.target);thumbObserver.unobserve(ent.target)}}),{rootMargin:'320px'});
 nodes.forEach(el=>{if(el.closest('[data-filter-hidden="true"],[data-more-hidden="true"]'))return;thumbObserver.observe(el)});}
window.filterPeople=function(gridId){const input=$(gridId==='teachersGrid'?'tSearch':'sSearch');const term=(input?.value||'').trim().toLowerCase();const grid=$(gridId);if(!grid)return;const parent=gridId==='teachersGrid'?'tChips':'sChips';const role=$(parent)?.querySelector('.chip.active')?.dataset.role||'all';let count=0;
 for(const card of $$('.person-card',grid)){const txt=(card.textContent||'').toLowerCase(),actual=(card.querySelector('.person-role')?.textContent||'').trim();const ok=(!term||txt.includes(term))&&(role==='all'||role===actual);card.classList.toggle('hidden',!ok);if(ok)count++;}
 const empty=$(gridId==='teachersGrid'?'tEmpty':'sEmpty');if(empty)empty.style.display=count?'none':'block';};
let searchData=null;
window.openGlobalSearch=function(){const box=$('globalSearchModal');if(!box)return;closeMobileNav();box.classList.add('show');box.setAttribute('aria-hidden','false');document.body.classList.add('profile-open');const input=$('globalSearchInput');if(input){input.focus();scheduleGlobalSearch();}};
window.closeGlobalSearch=function(){const box=$('globalSearchModal');if(!box)return;box.classList.remove('show');box.setAttribute('aria-hidden','true');document.body.classList.remove('profile-open');};
window.clearGlobalSearch=function(){const el=$('globalSearchInput');if(el){el.value='';el.focus();}scheduleGlobalSearch();};
let searchDebounce=0,results=[];
window.scheduleGlobalSearch=function(){clearTimeout(searchDebounce);searchDebounce=setTimeout(updateSearch,100);};
function escape(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function updateSearch(){const el=$('globalSearchInput'),list=$('globalSearchResults'),status=$('globalSearchStatus');if(!el||!list)return;const term=el.value.trim().toLowerCase();if(!term){list.innerHTML='<div class="search-empty"><i class="fas fa-magnifying-glass"></i><strong>دنبال چی می‌گردی؟</strong><span>نام عضو، خبر، دوره، مسابقه یا بخشی از قوانین را بنویس.</span></div>';if(status)status.textContent='برای جستجو شروع به تایپ کنید';return;}
 if(!searchData){try{const r=await fetch(sitePath('assets/aesh-search-index.json'));if(!r.ok)throw Error('search index');searchData=await r.json();}catch(e){list.textContent='جستجو در این لحظه در دسترس نیست.';return;}}
 if(term!==el.value.trim().toLowerCase())return;results=searchData.filter(x=>[x.title,x.detail,x.type].join(' ').toLowerCase().includes(term)).slice(0,30);
 list.innerHTML=results.length?results.map((x,i)=>'<a class="search-result" role="option" href="'+escape(sitePath(x.href))+'"><span class="search-result-ico"><i class="fas '+(x.type==='teacher'?'fa-chalkboard-teacher':x.type==='student'?'fa-user-graduate':x.type==='work'?'fa-image':'fa-file-lines')+'"></i></span><span><span class="search-result-title">'+escape(x.title)+'</span><span class="search-result-sub">'+escape(x.detail)+'</span></span><span class="search-result-type">'+escape({teacher:'استاد',student:'هنرجو',work:'نمونه‌کار',course:'دوره',news:'خبر',featured:'برگزیده'}[x.type]||x.type)+'</span></a>').join(''):'<div class="search-empty"><strong>موردی پیدا نشد</strong><span>عبارت دیگری جستجو کنید.</span></div>';
 if(status)status.textContent=fa(results.length)+' نتیجه';}
window.handleGlobalSearchKey=function(e){if(e.key==='Escape'){closeGlobalSearch();return;}if(e.key==='Enter'){const result=$('globalSearchResults')?.querySelector('a[href]');if(result){e.preventDefault();location.assign(result.href)}}};
window.copyCurrentPortfolioLink=async function(){try{await navigator.clipboard.writeText(location.href)}catch(e){const input=document.createElement('textarea');input.value=location.href;document.body.appendChild(input);input.select();document.execCommand('copy');input.remove();}const button=$('portfolioCopyLink');if(button){const label=button.querySelector('span');if(label)label.textContent='لینک کپی شد';}};
function addMemberLink(){const actions=document.querySelector('.header-in .actions');if(!actions||$('aeshMemberLogin'))return;const a=document.createElement('a');a.className='aesh-member-link';a.id='aeshMemberLogin';a.href=sitePath('members/');a.innerHTML='<i class="fas fa-user-shield" aria-hidden="true"></i><span>پنل اعضا</span>';actions.insertBefore(a,actions.firstChild);}
function initialCounters(){for(const counter of $$('.stat-num[data-counter]'))counter.textContent=fa(counter.getAttribute('data-counter'));}
function applyStandaloneLinks(){const a=$('portfolioOwnerLink');if(a&&a.getAttribute('href')&&a.getAttribute('href')!=='#')a.style.display='inline-flex';}
function init(){initialCounters();applyStandaloneLinks();reveal();scrollStatus();if($('portfolioGrid'))redrawPortfolio();
 for(const [grid,chips] of [['teachersGrid','tChips'],['studentsGrid','sChips']]){const nav=$(chips);if(nav)nav.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;$$('.chip',nav).forEach(c=>c.classList.toggle('active',c===b));filterPeople(grid);});}
 for(const item of $$('.faq-item')){item.addEventListener('click',e=>{if(e.target.closest('a,button'))return;item.classList.toggle('open')});}
 const theme=$('themeBtn')?.querySelector('i');if(theme)theme.className=document.documentElement.dataset.theme==='dark'?'fas fa-sun':'fas fa-moon';
 // Remove attribute handlers for editor buttons already absent from public pages.
 window.__AESH_SITE_READY__=true;document.dispatchEvent(new Event('aesh:site-ready'));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

;

;
/* ========== assets/aesh-config.js ========== */
/* Public configuration only. No API key, password or privileged token. */
window.AESH_APPWRITE_CONFIG=Object.freeze({endpoint:'https://fra.cloud.appwrite.io/v1',project:'6b0d5f80002f6e55e133',database:'6b0d63cc0033a61212ed',bucket:'aesh_media',functionId:'aesh_backend'});
/* Existing public-only reviews/votes/membership form are separate from the member migration. */
window.AESH_LEGACY_PUBLIC=Object.freeze({url:'https://myakibavvzuhqgraqzug.supabase.co',publishableKey:'sb_publishable_2P27Xg01t9BJwYPJBN_tIw_gGLDm9c8'});
;


/* ========== assets/aesh-core.js ========== */
/* AESH Appwrite provider. Public reads use row/file permissions; private operations use the existing protected Function. */
(function(){'use strict';
const cfg=window.AESH_APPWRITE_CONFIG||{},endpoint=cfg.endpoint,project=cfg.project,db=cfg.database,bucket=cfg.bucket,fn=cfg.functionId,enc=encodeURIComponent;
const enabled=endpoint==='https://fra.cloud.appwrite.io/v1'&&!!project&&!!db&&!!bucket&&!!fn;
const sk='aesh:appwrite:session:v1',fk='aesh:appwrite:fallback:v1';
let fallback='',signed=false,member=null;
try{signed=sessionStorage.getItem(sk)==='1';fallback=sessionStorage.getItem(fk)||'';}catch{}
function remember(){try{if(signed)sessionStorage.setItem(sk,'1');else sessionStorage.removeItem(sk);if(fallback)sessionStorage.setItem(fk,fallback);else sessionStorage.removeItem(fk);}catch{}}
function clear(){signed=false;fallback='';member=null;remember();window.dispatchEvent(new Event('aesh:session'));}
const messages={LOGIN_REQUIRED:'نشست معتبر نیست؛ دوباره وارد شوید.',INVALID_ACCOUNT_ROLE:'این حساب عضو مجاز انجمن نیست.',ACCOUNT_DISABLED:'این حساب غیرفعال است.',PROFILE_NOT_LINKED:'حساب شما هنوز به پروفایل عضو متصل نشده است.',ADMIN_ONLY:'فقط مدیر انجمن اجازه این عملیات را دارد.',NOT_OWNER:'شما مالک این اطلاعات نیستید.',WRITES_DISABLED:'ذخیره‌سازی بک‌اند هنوز فعال نشده است؛ با مدیریت تماس بگیرید.',SLUG_EXISTS:'این نامک قبلاً استفاده شده است.',INVALID_SLUG:'نامک باید از حروف، اعداد و خط تیره تشکیل شود.',INVALID_PASSWORD:'رمز اولیه باید دست‌کم ۱۲ کاراکتر باشد.',INVALID_EMAIL:'ایمیل معتبر نیست.',INVALID_TEXT:'طول یا نوع اطلاعات واردشده معتبر نیست.',IMAGE_TOO_LARGE:'حجم تصویر باید حداکثر ۵۰۰ کیلوبایت باشد.',UNSUPPORTED_IMAGE:'فقط تصاویر JPG، PNG یا WebP پذیرفته می‌شوند.',INVALID_IMAGE:'فایل تصویر معتبر نیست.',ROLE_CHANGE_NOT_ALLOWED:'تغییر نوع عضویت حساب موجود در این نسخه مجاز نیست.',PROTECTED_ADMIN:'حساب مدیریت محافظت شده است.',MEMBER_ARCHIVED:'این عضو دیگر فعال نیست.',DUPLICATE_MAPPING:'اطلاعات اتصال حساب تکراری است؛ با مدیریت تماس بگیرید.',LEVEL_MISSING:'سطح عضو هنوز تعریف نشده است.',APPWRITE_UNREACHABLE:'ارتباط بک‌اند با Appwrite برقرار نشد.',MISSING_EPHEMERAL_KEY:'مجوزهای بک‌اند هنوز اعمال نشده‌اند.',CONFIRMATION_REQUIRED:'تأیید عملیات لازم است.'};
function err(code,status,detail){const msg=messages[code]||(/user_invalid_credentials/.test(code)?'ایمیل یا رمز عبور اشتباه است.':/user_already_exists/.test(code)?'این ایمیل قبلاً ثبت شده است.':/user_session_already_exists/.test(code)?'یک نشست دیگر فعال است؛ ابتدا از آن خارج شوید.':status===401?'ورود ناموفق است؛ ایمیل، رمز یا نشست خود را بررسی کنید.':status===403?'مجوز انجام این عملیات را ندارید.':status===429?'درخواست‌های زیادی ارسال شد؛ کمی بعد دوباره تلاش کنید.':status===409?'اطلاعات تکراری یا ناسازگار است.':'ارتباط یا عملیات سرور ناموفق بود'+(status?' ('+status+')':'')+'.');const e=new Error(msg);e.code=code;e.httpStatus=status;if(detail)e.detail=detail;return e;}
async function call(method,path,body,options={}){
 if(!enabled)throw Error('پیکربندی Appwrite ناقص است.');
 const publicRead=options.public===true,h={'X-Appwrite-Project':project,Accept:options.blob?'image/*':'application/json'};
 if(body!==undefined)h['Content-Type']='application/json';if(!publicRead&&fallback)h['X-Fallback-Cookies']=fallback;
 let r;try{r=await fetch(endpoint+path,{method,headers:h,credentials:publicRead?'omit':'include',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(options.timeout|| (publicRead?6500:35000)),...(body===undefined?{}:{body:JSON.stringify(body)})});}catch(e){throw Error(publicRead?'دریافت اطلاعات آنلاین ممکن نیست.':'ارتباط با Appwrite برقرار نشد؛ اینترنت، دامنه‌های مجاز و اتصال را بررسی کنید.');}
 if(!publicRead){const f=r.headers.get('X-Fallback-Cookies');if(f!==null){fallback=f;remember();}}
 if(r.status===204)return null;
 if(r.ok&&options.blob)return r.blob();
 const data=await r.json().catch(()=>({}));if(!r.ok)throw err(String(data.type||'HTTP_'+r.status),r.status);return data;
}
async function execute(path,method='GET',data){
 const ex=await call('POST','/functions/'+enc(fn)+'/executions',{async:false,path,method,...(data===undefined?{}:{body:JSON.stringify(data),headers:{'content-type':'application/json'}})});
 if(ex.status!=='completed')throw Error('اجرای بک‌اند کامل نشد. اگر عملیات ثبت بود، قبل از تلاش دوباره فهرست را بررسی کنید.');
 let out;try{out=JSON.parse(ex.responseBody);}catch{throw Error('پاسخ بک‌اند معتبر نیست.');}
 if(ex.responseStatusCode!==200||out.ok!==true)throw err(String(out.error||'FUNCTION_ERROR'),ex.responseStatusCode);return out;
}
const configured=()=>enabled,authenticated=()=>signed,needSetup=()=> 'پیکربندی Appwrite ناقص است.';
async function login(email,password){
 try{await call('POST','/account/sessions/email',{email:String(email).trim(),password});signed=true;remember();return await myProfile(true);}catch(e){if(signed){try{await call('DELETE','/account/sessions/current');}catch{}clear();}throw e;}
}
async function logout(){try{await call('DELETE','/account/sessions/current');}catch(e){if(e.httpStatus!==401)throw e;}finally{clear();}}
function media(i){return typeof i==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(i)?endpoint+'/storage/buckets/'+enc(bucket)+'/files/'+enc(i)+'/view?project='+enc(project):'';}
const publicAvatar=media, publicDirectoryPhoto=media;
function publicWorkMedia(b,i){if(b===bucket||b==='aesh-work-thumbs'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(String(i||'')))return media(i);if(!['aesh-member-works','aesh-owner-works','aesh-work-thumbs'].includes(b)||! /^[0-9a-f]{8}-[0-9a-f-]{27,}\/[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(String(i||'')))return '';return window.AESH_LEGACY_PUBLIC.url+'/functions/v1/aesh-approved-media/'+b+'/'+String(i).split('/').map(enc).join('/');}

function person(p,l,u){if(!p&&!u)return null;return {id:p?.$id||null,role:u?.role||l?.role||'',owner_slug:p?.slug||'',display_name:p?.name||u?.name||'عضو انجمن',bio:p?.bio??null,avatar_path:p?.avatar_id||null,image_path:p?.avatar_id||null,cover_id:p?.cover_id||null,rubika:p?.rubika||'',skills:p?.skills||'',specialty:p?.specialty||'',rank:l?.rank||'',user_id:p?.user_id||u?.id||null,updated_at:p?.$updatedAt||null,extra:{rank:l?.rank||''}};}
function work(w,p){return {id:w.$id,slug:w.slug,title:w.title,description:w.description||'',status:w.status,owner_role:p?.role||'',owner_slug:p?.owner_slug||'',owner_name:p?.display_name||'',profile_id:w.profile_id,bucket_id:bucket,object_path:w.image_id,thumb_path:w.image_id,created_at:w.$createdAt,published_at:w.published_at||null};}
const metricLabels={skill:'مهارت تخصصی',creativity:'خلاقیت',quality:'کیفیت آثار',activity:'فعالیت در انجمن',ethics:'اخلاق حرفه‌ای',progress:'پیشرفت فردی'};
function evaluation(r,p){return {id:r.$id,role:p?.role,slug:p?.owner_slug,created_at:r.$createdAt,reason:r.reason,scores:Object.entries(metricLabels).map(([key,label])=>({key,label,value:r[key]}))};}
async function myProfile(force=false){if(!signed)return null;if(member&&!force)return member;const r=await execute('/me');if(!r.user||!['admin','teacher','student'].includes(r.user.role))throw err('INVALID_ACCOUNT_ROLE',403);if(!r.profile&&r.user.role!=='admin')throw err('PROFILE_NOT_LINKED',409);member=person(r.profile,r.level,r.user);return member;}
const query=(method,attribute,values)=>JSON.stringify({method,...(attribute?{attribute}:{}),...(values?{values}:{})});
async function allPublic(table){const out=[];let cursor;for(let i=0;i<20;i++){const params=new URLSearchParams();params.append('queries[]',query('limit',null,[100]));if(cursor)params.append('queries[]',query('cursorAfter',null,[cursor]));const r=await call('GET','/tablesdb/'+enc(db)+'/tables/'+enc(table)+'/rows?'+params,undefined,{public:true});if(!Array.isArray(r.rows))throw Error('داده‌های دریافتی معتبر نیستند.');out.push(...r.rows);if(r.rows.length<100)return out;cursor=r.rows.at(-1).$id;}throw Error('تعداد رکوردهای عمومی بیش از ظرفیت این نسخه است.');}
let cache=null,cacheAt=0;
function publicSnapshot(force=false){if(force||!cache||Date.now()-cacheAt>20000){cacheAt=Date.now();cache=Promise.all([allPublic('profiles'),allPublic('member_levels'),allPublic('works')]).then(([ps,ls,ws])=>{const levels=new Map(ls.map(l=>[l.profile_id,l])),people=ps.map(p=>person(p,levels.get(p.$id))).filter(p=>['teacher','student','admin'].includes(p.role));const map=new Map(people.map(p=>[p.id,p]));return {people,works:ws.filter(w=>w.status==='published'&&map.has(w.profile_id)).map(w=>work(w,map.get(w.profile_id)))};}).catch(e=>{cache=null;throw e;});}return cache;}
async function publicDirectory(){return (await publicSnapshot()).people.filter(p=>p.role!=='admin').map(({user_id,...p})=>p);}
async function publicWorks(){return (await publicSnapshot()).works;}
async function state(){const r=await execute('/state'),p=person(r.profile,r.level,r.user);return {profile:p,works:(r.works||[]).map(w=>work(w,p)),evaluations:(r.evaluations||[]).map(x=>evaluation(x,p)),level:r.level};}
async function adminData(){const r=await execute('/admin/list'),levels=new Map(r.levels.map(l=>[l.profile_id,l])),members=r.members.map(p=>person(p,levels.get(p.$id))),map=new Map(members.map(p=>[p.id,p]));return {members:members.filter(p=>['teacher','student'].includes(p.role)),allMembers:members,works:r.works.map(w=>work(w,map.get(w.profile_id))),legacy:false};}
async function reviewImage(w){if(!w?.object_path)throw Error('تصویر موجود نیست.');return call('GET','/storage/buckets/'+enc(bucket)+'/files/'+enc(w.object_path)+'/view',undefined,{blob:true});}
async function base64(blob){if(!(blob instanceof Blob)||!blob.size||blob.size>500000)throw err('IMAGE_TOO_LARGE',413);const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=16384)s+=String.fromCharCode(...u.subarray(i,i+16384));return btoa(s);}
function invalidate(){cache=null;member=null;}
async function mutate(path,data){const r=await execute(path,'POST',data);invalidate();return r;}
// Do not send Appwrite sessions/identities to the old provider. Only legacy public features outside the member/works migration.
const legacy=window.AESH_LEGACY_PUBLIC||{};
const legacyAllowed=new Set(['aesh_public_reviews','aesh_submit_review','aesh_v6_apply','aesh_vote_summary','aesh_guest_vote_summary','aesh_guest_set_vote','aesh_public_works']);
async function oldPublic(name,params={}){if(!legacyAllowed.has(name))throw Error('این عملیات قدیمی به Appwrite منتقل نشده است.');const r=await fetch(legacy.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:legacy.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(params),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4500)});if(!r.ok)throw Error('سرویس عمومی قدیمی فعلاً در دسترس نیست.');return r.json();}
let oldWorksCache=null,oldWorksAt=0;
function legacyPublicWorks(){if(!oldWorksCache||Date.now()-oldWorksAt>60000){oldWorksAt=Date.now();oldWorksCache=oldPublic('aesh_public_works').then(rows=>{if(!Array.isArray(rows))throw Error('پاسخ آرشیو معتبر نیست.');return rows;}).catch(e=>{oldWorksCache=null;throw e;});}return oldWorksCache;}
async function rpc(name,params={}){if(name==='aesh_public_profiles'||name==='aesh_public_directory')return publicDirectory();if(name==='aesh_public_works')return publicWorks();if(name==='aesh_v6_public_profile'){const p=(await publicDirectory()).find(x=>x.role===params.p_role&&x.owner_slug===params.p_slug);return p?{profile:{rubika:p.rubika,skills:p.skills,cover_url:media(p.cover_id)},official:{rank:p.rank}}:{};}if(legacyAllowed.has(name))return oldPublic(name,params);throw Error('این عملیات قدیمی دیگر در پنل اعضا استفاده نمی‌شود.');}
window.AESHCore=Object.freeze({base:endpoint,configured,authenticated,needSetup,login,logout,myProfile,publicAvatar,publicDirectoryPhoto,publicWorkMedia,publicDirectory,publicWorks,legacyPublicWorks,rpc,state,adminData,reviewImage,base64,mutate,execute,person,work,publicReviews:()=>oldPublic('aesh_public_reviews'),submitReview:(name,body,honey='')=>oldPublic('aesh_submit_review',{p_display_name:name,p_body:body,p_website:honey}),newWorkId:()=>crypto.randomUUID()});
})();
;


/* ========== assets/aesh-vote-detail.js ========== */
/* Preserve original AESH server votes in independent artwork pages. */
(function(){
'use strict';
const api=window.AESHCore,host=document.getElementById('portfolioDetailActions');
if(!host)return;
const source=String(document.body.getAttribute('data-aesh-work-id')||'').trim();
const key=source.startsWith('cloud:')||source.startsWith('legacy:')?source:'legacy:'+source;
let guest='';
const el=document.createElement('section');el.className='aesh-vote-block';el.id='aeshVoteBlock';el.setAttribute('aria-label','لایک و دیسلایک نمونه‌کار');host.appendChild(el);
function message(t){el.replaceChildren();const h=document.createElement('h3');h.textContent='نظرت درباره این نمونه‌کار چیه؟';el.appendChild(h);const p=document.createElement('p');p.className='aesh-vote-message';p.textContent=t;el.appendChild(p);}
function guestId(){try{const v=localStorage.getItem('aesh:guest-voter:v323');if(v&&/^[0-9a-f-]{36}$/i.test(v))return v;}catch(e){}if(!guest){if(crypto.randomUUID)guest=crypto.randomUUID();else return '';}
 try{localStorage.setItem('aesh:guest-voter:v323',guest)}catch(e){}return guest;}
const rowFirst=r=>Array.isArray(r)?r[0]:r;
async function counts(){const real=rowFirst(await api.rpc('aesh_vote_summary',{p_work_key:key}));if(!real)throw Error('آمار رأی در دسترس نیست');let second={likes:0,dislikes:0,my_vote:0},guestEnabled=false;const id=guestId();if(id)try{const r=rowFirst(await api.rpc('aesh_guest_vote_summary',{p_work_key:key,p_visitor_id:id}));if(r){second=r;guestEnabled=true;}}catch(e){console.warn('AESH guest votes unavailable',e.message)}
 return {likes:Math.max(0,Number(real.likes)||0)+Math.max(0,Number(second.likes)||0),dislikes:Math.max(0,Number(real.dislikes)||0)+Math.max(0,Number(second.dislikes)||0),my_vote:false /* legacy public guest voting only */?Number(real.my_vote)||0:Number(second.my_vote)||0,guestEnabled};}
async function render(){if(!source){message('شناسه پایدار این اثر در صفحه ثبت نشده است؛ رأی‌گیری فعال نیست.');return;}
 if(!api||!api.configured()){message('لایک و دیسلایک پس از اتصال دیتابیس فعال می‌شوند؛ هیچ شمارش ساختگی نمایش داده نمی‌شود.');return;}
 message('در حال دریافت تعداد رأی‌ها…');try{const c=await counts();el.replaceChildren();const h=document.createElement('h3');h.textContent='نظرت درباره این نمونه‌کار چیه؟';el.appendChild(h);
 const buttons=document.createElement('div');buttons.className='aesh-vote-buttons';const allowed=false /* legacy public guest voting only */||c.guestEnabled;
 for(const [vote,label,icon,num] of [[1,'لایک','fa-thumbs-up',c.likes],[-1,'دیسلایک','fa-thumbs-down',c.dislikes]]){
  const b=document.createElement('button');b.type='button';b.className='aesh-vote-button';b.setAttribute('aria-pressed',String(vote===c.my_vote));b.disabled=!allowed;b.innerHTML='<i class="fas '+icon+'" aria-hidden="true"></i><span>'+Number(num).toLocaleString('fa-IR')+' '+label+'</span>';
  b.addEventListener('click',async()=>{for(const x of buttons.querySelectorAll('button'))x.disabled=true;try{const next=c.my_vote===vote?0:vote;
   if(false /* legacy public guest voting only */)await api.rpc('aesh_set_vote',{p_work_key:key,p_vote:next},true);else await api.rpc('aesh_guest_set_vote',{p_work_key:key,p_visitor_id:guestId(),p_vote:next});await render();
  }catch(e){message('رأی ثبت نشد: '+e.message)}});buttons.appendChild(b);
 }
 el.appendChild(buttons);if(!allowed){const p=document.createElement('p');p.className='aesh-vote-message';p.textContent='رأی مهمان هنوز در پایگاه داده فعال نشده است؛ مدیر باید فایل SQL نسخه جدید را در Supabase اجرا کند.';el.appendChild(p);}
 }catch(e){message('آمار رأی در دسترس نیست: '+e.message);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})();
;


/* ========== assets/aesh-work-details.js ========== */
/* Correct image dimensions; archived cloud snapshots must be validated online. */
(function(){
 'use strict';
 const api=window.AESHCore,main=document.getElementById('main-content');if(!main)return;
 const media=document.getElementById('portfolioDetailMedia'),id=document.body.getAttribute('data-aesh-work-id')||'';
 if(!media)return;
 const dims=document.createElement('p');dims.className='aesh-real-dimensions';dims.setAttribute('aria-live','polite');media.after(dims);
 function dimensions(w,h){if(w>0&&h>0)dims.textContent='ابعاد واقعی تصویر: '+w+' × '+h+' پیکسل';else dims.textContent='ابعاد تصویر هنوز مشخص نشده است.';}
 function attach(image,width,height){if(!image){dimensions(0,0);return;}
   const update=()=>dimensions(Number(width)||image.naturalWidth,Number(height)||image.naturalHeight);
   if(image.complete&&image.naturalWidth)update();else image.addEventListener('load',update,{once:true});
   image.addEventListener('error',()=>{dims.textContent='تصویر در دسترس نیست.';},{once:true});
 }
 const existing=media.querySelector('img');
 if(existing)attach(existing,Number(existing.dataset.originalWidth),Number(existing.dataset.originalHeight));
 if(!id.startsWith('cloud:'))return;
 main.hidden=true;
 const notice=document.createElement('p');notice.className='aesh-cloud-detail-notice';notice.textContent='در حال بررسی وضعیت انتشار این اثر…';main.after(notice);
 if(!api||!api.configured()){notice.textContent='وضعیت انتشار این اثر بدون ارتباط با سرور قابل تأیید نیست.';return;}
 (api.legacyPublicWorks?api.legacyPublicWorks():api.publicWorks()).then(rows=>{
   if(!Array.isArray(rows))throw Error('پاسخ انتشار معتبر نیست.');
   const r=rows.find(w=>'cloud:'+w.id===id&&(w.status===undefined||w.status==='published'));
   if(!r){notice.textContent='این نمونه‌کار در حال حاضر منتشرشده نیست.';return;}
   const url=api.publicWorkMedia(r.bucket_id,r.object_path);
   if(!url){notice.textContent='مسیر تصویر این اثر معتبر نیست.';return;}
   const title=document.getElementById('portfolioDetailTitle'),owner=document.getElementById('portfolioDetailOwner'),desc=document.getElementById('portfolioDetailDesc');
   if(title)title.textContent=String(r.title||'نمونه‌کار');
   if(owner)owner.textContent=String(r.owner_name||'');
   if(desc)desc.textContent=String(r.description||'');
   media.replaceChildren();const img=document.createElement('img');img.src=url;img.alt=String(r.title||'نمونه‌کار');img.decoding='async';media.append(img);
   attach(img,Number(r.full_width||r.width),Number(r.full_height||r.height));
   notice.remove();main.hidden=false;
 }).catch(e=>{notice.textContent='انتشار اثر از سرور قابل تأیید نیست؛ اطلاعات قدیمی به‌صورت عمومی نمایش داده نشد.';});
})();
;

