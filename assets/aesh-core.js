/* AESH Appwrite provider. Public reads use row/file permissions; private operations use the existing protected Function. */
(function(){'use strict';
const cfg=window.AESH_APPWRITE_CONFIG||{},endpoint=cfg.endpoint,project=cfg.project,db=cfg.database,bucket=cfg.bucket,fn=cfg.functionId,enc=encodeURIComponent;
const enabled=endpoint==='https://fra.cloud.appwrite.io/v1'&&!!project&&!!db&&!!bucket&&!!fn;
const sk='aesh:appwrite:session:v1',fk='aesh:appwrite:fallback:v1';
let fallback='',signed=false,member=null;
try{signed=sessionStorage.getItem(sk)==='1';fallback=sessionStorage.getItem(fk)||'';}catch{}
function remember(){try{if(signed)sessionStorage.setItem(sk,'1');else sessionStorage.removeItem(sk);if(fallback)sessionStorage.setItem(fk,fallback);else sessionStorage.removeItem(fk);}catch{}}
function clear(){signed=false;fallback='';member=null;remember();window.dispatchEvent(new Event('aesh:session'));}
const messages={CURRENT_SESSION_OTHER_ACCOUNT:'حساب دیگری در همین مرورگر فعال است. برای تغییر حساب، فقط از نشست این مرورگر خارج شوید.',SESSION_MISMATCH:'هویت نشست و پاسخ سرور یکسان نیست. از نشست همین مرورگر خارج شوید و دوباره وارد شوید.',SESSION_RECOVERY_FAILED:'نشست فعال این مرورگر قابل بازیابی نیست. دوباره تلاش کنید یا فقط از نشست همین مرورگر خارج شوید.',user_blocked:'این حساب غیرفعال است؛ با مدیریت تماس بگیرید.',LOGIN_REQUIRED:'نشست معتبر نیست؛ دوباره وارد شوید.',INVALID_ACCOUNT_ROLE:'این حساب عضو مجاز انجمن نیست.',ACCOUNT_DISABLED:'این حساب غیرفعال است.',PROFILE_NOT_LINKED:'حساب شما هنوز به پروفایل عضو متصل نشده است.',ADMIN_ONLY:'فقط مدیر انجمن اجازه این عملیات را دارد.',NOT_OWNER:'شما مالک این اطلاعات نیستید.',WRITES_DISABLED:'ذخیره‌سازی بک‌اند هنوز فعال نشده است؛ با مدیریت تماس بگیرید.',SLUG_EXISTS:'این نامک قبلاً استفاده شده است.',INVALID_SLUG:'نامک باید از حروف، اعداد و خط تیره تشکیل شود.',INVALID_PASSWORD:'رمز اولیه باید دست‌کم ۱۲ کاراکتر باشد.',INVALID_EMAIL:'ایمیل معتبر نیست.',INVALID_TEXT:'طول یا نوع اطلاعات واردشده معتبر نیست.',IMAGE_TOO_LARGE:'حجم تصویر باید حداکثر ۵۰۰ کیلوبایت باشد.',UNSUPPORTED_IMAGE:'فقط تصاویر JPG، PNG یا WebP پذیرفته می‌شوند.',INVALID_IMAGE:'فایل تصویر معتبر نیست.',ROLE_CHANGE_NOT_ALLOWED:'تغییر نوع عضویت حساب موجود در این نسخه مجاز نیست.',PROTECTED_ADMIN:'حساب مدیریت محافظت شده است.',MEMBER_ARCHIVED:'این عضو دیگر فعال نیست.',DUPLICATE_MAPPING:'اطلاعات اتصال حساب تکراری است؛ با مدیریت تماس بگیرید.',LEVEL_MISSING:'سطح عضو هنوز تعریف نشده است.',APPWRITE_UNREACHABLE:'ارتباط بک‌اند با Appwrite برقرار نشد.',MISSING_EPHEMERAL_KEY:'مجوزهای بک‌اند هنوز اعمال نشده‌اند.',CONFIRMATION_REQUIRED:'تأیید عملیات لازم است.'};
function err(code,status,detail){const msg=messages[code]||(/user_invalid_credentials/.test(code)?'ایمیل یا رمز عبور اشتباه است.':/user_already_exists/.test(code)?'این ایمیل قبلاً ثبت شده است.':/user_session_already_exists/.test(code)?'نشست همین مرورگر فعال است؛ تلاش برای بازیابی آن ناموفق بود.':status===401?'ورود ناموفق است؛ ایمیل، رمز یا نشست خود را بررسی کنید.':status===403?'مجوز انجام این عملیات را ندارید.':status===429?'درخواست‌های زیادی ارسال شد؛ کمی بعد دوباره تلاش کنید.':status===409?'اطلاعات تکراری یا ناسازگار است.':'ارتباط یا عملیات سرور ناموفق بود'+(status?' ('+status+')':'')+'.');const e=new Error(msg);e.code=code;e.httpStatus=status;if(detail)e.detail=detail;return e;}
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
// The cookie/fallback is the actual session. A tab-local flag is never proof of login.
// A valid session must be restored before asking Appwrite to create a new one.
async function readAccount(){
 let a;try{a=await call('GET','/account');}catch(e){
  if(e.httpStatus===401&&e.code!=='user_blocked'){clear();return null;}throw e;
 }
 if(!a||typeof a.$id!=='string'||!a.$id||typeof a.email!=='string')throw Error('پاسخ حساب کاربری معتبر نیست.');
 signed=true;member=null;remember();return a;
}
const normalizeEmail=v=>String(v).trim().toLowerCase();
async function restoreAccount(a,email){
 if(email!==undefined&&normalizeEmail(a.email)!==normalizeEmail(email))throw err('CURRENT_SESSION_OTHER_ACCOUNT',409);
 const p=await myProfile(true);
 if(p?.user_id!==a.$id){member=null;throw err('SESSION_MISMATCH',409);}
 return p;
}
async function restoreSession(){const a=await readAccount();return a?restoreAccount(a):null;}
let loginPending=false;
async function login(email,password){
 if(loginPending)throw Error('درخواست ورود در حال بررسی است.');
 loginPending=true;
 try{
  const address=String(email).trim();let a=await readAccount();
  if(a)return await restoreAccount(a,address);
  let conflict=false;
  try{await call('POST','/account/sessions/email',{email:address,password});}
  catch(e){if(e.code!=='user_session_already_exists')throw e;conflict=true;}
  // Another tab may have signed in between the account check and the POST.
  // Recheck identity; never silently sign out an existing account to retry.
  a=await readAccount();
  if(!a)throw err(conflict?'SESSION_RECOVERY_FAILED':'LOGIN_REQUIRED',401);
  return await restoreAccount(a,address);
 }finally{loginPending=false;}
}
async function logout(){
 // Only the current browser session. Keep local state if a network error
 // prevents the server from confirming logout; never revoke all sessions.
 try{await call('DELETE','/account/sessions/current');}catch(e){if(e.httpStatus!==401)throw e;}
 clear();
}
function media(i){return typeof i==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(i)?endpoint+'/storage/buckets/'+enc(bucket)+'/files/'+enc(i)+'/view?project='+enc(project):'';}
const publicAvatar=media, publicDirectoryPhoto=media;
function publicWorkMedia(b,i){return b===bucket||b==='aesh-work-thumbs'?media(i):'';}

function person(p,l,u){if(!p&&!u)return null;return {id:p?.$id||null,role:u?.role||l?.role||'',owner_slug:p?.slug||'',display_name:p?.name||u?.name||'عضو انجمن',bio:p?.bio??null,avatar_path:p?.avatar_id||null,image_path:p?.avatar_id||null,cover_id:p?.cover_id||null,rubika:p?.rubika||'',skills:p?.skills||'',specialty:p?.specialty||'',rank:l?.rank||'',user_id:p?.user_id||u?.id||null,updated_at:p?.$updatedAt||null,extra:{rank:l?.rank||''}};}
function work(w,p){return {id:w.$id,slug:w.slug,title:w.title,description:w.description||'',status:w.status,owner_role:p?.role||'',owner_slug:p?.owner_slug||'',owner_name:p?.display_name||'',profile_id:w.profile_id,bucket_id:bucket,object_path:w.image_id,thumb_path:w.image_id,created_at:w.$createdAt,published_at:w.published_at||null};}
const metricLabels={skill:'مهارت تخصصی',creativity:'خلاقیت',quality:'کیفیت آثار',activity:'فعالیت در انجمن',ethics:'اخلاق حرفه‌ای',progress:'پیشرفت فردی'};
function evaluation(r,p){return {id:r.$id,role:p?.role,slug:p?.owner_slug,created_at:r.$createdAt,reason:r.reason,scores:Object.entries(metricLabels).map(([key,label])=>({key,label,value:r[key]}))};}
async function myProfile(force=false){if(!signed)return null;if(member&&!force)return member;const r=await execute('/me');if(!r.user||!['admin','teacher','student'].includes(r.user.role))throw err('INVALID_ACCOUNT_ROLE',403);if(!r.profile&&r.user.role!=='admin')throw err('PROFILE_NOT_LINKED',409);member=person(r.profile,r.level,r.user);return member;}
const query=(method,attribute,values)=>JSON.stringify({method,...(attribute?{attribute}:{}),...(values?{values}:{})});
async function allPublic(table){const out=[];let cursor;for(let i=0;i<20;i++){const params=new URLSearchParams();params.append('queries[]',query('limit',null,[100]));if(cursor)params.append('queries[]',query('cursorAfter',null,[cursor]));const r=await call('GET','/tablesdb/'+enc(db)+'/tables/'+enc(table)+'/rows?'+params,undefined,{public:true});if(!Array.isArray(r.rows))throw Error('داده‌های دریافتی معتبر نیستند.');out.push(...r.rows);if(r.rows.length<100)return out;cursor=r.rows.at(-1).$id;}throw Error('تعداد رکوردهای عمومی بیش از ظرفیت این نسخه است.');}
let cache=null,cacheAt=0,inFlight=null;
function publicSnapshot(force=false){if(inFlight)return inFlight;if(!force&&cache&&Date.now()-cacheAt<20000)return Promise.resolve(cache);inFlight=Promise.all([allPublic('profiles'),allPublic('member_levels'),allPublic('works')]).then(([ps,ls,ws])=>{const levels=new Map(ls.map(l=>[l.profile_id,l])),people=ps.map(p=>person(p,levels.get(p.$id))).filter(p=>['teacher','student','admin'].includes(p.role));const map=new Map(people.map(p=>[p.id,p]));cache={people:people.map(({user_id,...p})=>p),works:ws.filter(w=>w.status==='published'&&map.has(w.profile_id)).map(w=>work(w,map.get(w.profile_id)))};cacheAt=Date.now();return cache;}).finally(()=>{inFlight=null;});return inFlight;}
async function publicDirectory(force=false){return (await publicSnapshot(force)).people.filter(p=>p.role!=='admin');}
async function publicWorks(force=false){return (await publicSnapshot(force)).works;}
async function state(){const r=await execute('/state'),p=person(r.profile,r.level,r.user);return {profile:p,works:(r.works||[]).map(w=>work(w,p)),evaluations:(r.evaluations||[]).map(x=>evaluation(x,p)),level:r.level};}
async function adminData(){const r=await execute('/admin/list'),levels=new Map(r.levels.map(l=>[l.profile_id,l])),members=r.members.map(p=>person(p,levels.get(p.$id))),map=new Map(members.map(p=>[p.id,p]));return {members:members.filter(p=>['teacher','student'].includes(p.role)),allMembers:members,works:r.works.map(w=>work(w,map.get(w.profile_id))),legacy:false};}
async function reviewImage(w){if(!w?.object_path)throw Error('تصویر موجود نیست.');return call('GET','/storage/buckets/'+enc(bucket)+'/files/'+enc(w.object_path)+'/view',undefined,{blob:true});}
async function base64(blob){if(!(blob instanceof Blob)||!blob.size||blob.size>500000)throw err('IMAGE_TOO_LARGE',413);const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=16384)s+=String.fromCharCode(...u.subarray(i,i+16384));return btoa(s);}
function invalidate(){cache=null;member=null;try{localStorage.setItem('aesh:public-revision',String(Date.now())+'-'+Math.random());}catch{}window.dispatchEvent(new Event('aesh:public-change'));}
async function mutate(path,data){const r=await execute(path,'POST',data);invalidate();return r;}
// The supplied TEST archive has no configured legacy provider. No Supabase requests or credentials.
async function oldPublic(){throw Error('این قابلیت قدیمی هنوز به Appwrite منتقل نشده است.');}
async function legacyPublicWorks(){return [];}
async function rpc(name,params={}){if(name==='aesh_public_profiles'||name==='aesh_public_directory')return publicDirectory();if(name==='aesh_public_works')return publicWorks();if(name==='aesh_v6_public_profile'){const p=(await publicDirectory()).find(x=>x.role===params.p_role&&x.owner_slug===params.p_slug);return p?{profile:{rubika:p.rubika,skills:p.skills,cover_url:media(p.cover_id)},official:{rank:p.rank}}:{};}return oldPublic();}
window.AESHCore=Object.freeze({base:endpoint,configured,authenticated,needSetup,login,logout,restoreSession,myProfile,publicAvatar,publicDirectoryPhoto,publicWorkMedia,publicDirectory,publicWorks,publicSnapshot,legacyPublicWorks,rpc,state,adminData,reviewImage,base64,mutate,execute,person,work,publicReviews:()=>oldPublic('aesh_public_reviews'),submitReview:(name,body,honey='')=>oldPublic('aesh_submit_review',{p_display_name:name,p_body:body,p_website:honey}),newWorkId:()=>crypto.randomUUID()});
})();
