/* AESH rescue: original scripts in exact order, no logic removed. */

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


/* ========== assets/aesh-directory-profile.js ========== */
/* Deep-link fallback until the independent GH Pages HTML has actually been built. */
(function(){
 'use strict';const api=window.AESHCore,area=document.getElementById('directoryProfile'),params=new URLSearchParams(location.search);
 const role=params.get('role'),slug=params.get('slug');
 if(!['teacher','student'].includes(role)||!slug||slug.length>90||!/^[\w\u0600-\u06ff]+(?:-[\w\u0600-\u06ff]+)*$/u.test(slug)){
   area.textContent='نشانی پروفایل معتبر نیست.';return;
 }
 api.publicDirectory().then(rows=>{
   const row=Array.isArray(rows)?rows.find(x=>x.role===role&&x.owner_slug===slug):null;
   if(!row){area.textContent='پروفایل منتشرشده‌ای با این نشانی پیدا نشد.';return;}
   area.replaceChildren();const h=document.createElement('h1');h.textContent=row.display_name;
   const specialty=document.createElement('p');specialty.textContent=row.specialty||'';
   const bio=document.createElement('p');bio.textContent=row.bio||'';bio.style.whiteSpace='pre-wrap';
   const photo=api.publicDirectoryPhoto(row.image_path||row.avatar_path);
   if(photo){const img=document.createElement('img');img.src=photo;img.alt=row.display_name;img.style.maxWidth='300px';img.style.borderRadius='16px';area.append(img);}
   area.append(h,specialty,bio);
   if(row.skills){const skills=document.createElement('p');skills.textContent='مهارت‌ها: '+row.skills;area.append(skills);}
   const extra=row.extra&&typeof row.extra==='object'&&!Array.isArray(row.extra)?row.extra:{};
   for(const [label,value] of [['سابقه فعالیت',extra.experience_years===undefined?'':String(extra.experience_years)+' سال'],
        ['سبک کاری',extra.work_style],['دستاوردها',extra.achievements]]){
     if(!value)continue;const p=document.createElement('p');p.textContent=label+': '+String(value);area.append(p);
   }
   if(typeof extra.portfolio_url==='string'&&/^https:\/\/[^\s]+$/i.test(extra.portfolio_url)){
     try{const url=new URL(extra.portfolio_url);if(!url.username&&!url.password){
       const a=document.createElement('a');a.href=url.href;a.textContent='مشاهده نمونه‌کارهای عمومی';
       a.target='_blank';a.rel='noopener noreferrer';area.append(a);
     }}catch(e){}
   }
   document.title=row.display_name+' | AESH';
 }).catch(err=>{area.textContent='دریافت اطلاعات پروفایل انجام نشد: '+err.message;});
})();

;
