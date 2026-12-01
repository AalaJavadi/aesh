'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const model=require('../assets/aesh-live-model.js'),archive=JSON.parse(read('assets/aesh-archive-catalog.json'));
const media=id=>id?'https://fra.cloud.appwrite.io/v1/storage/buckets/aesh_media/files/'+id+'/view':'';
const newPerson={id:'p1',role:'teacher',owner_slug:'new-teacher',display_name:'New teacher',avatar_path:'f1'};
const newWork=(i,status='published')=>({id:'w'+i,slug:'new-'+i,title:'New '+i,owner_role:'teacher',owner_slug:'new-teacher',owner_name:'New teacher',status,object_path:'f'+i,published_at:new Date(2026,0,i+1).toISOString()});
test('archive source is 18 teachers, 11 students and 30 works, not alias counts',()=>{const r=model.combine(archive,{},media);assert.deepEqual(r.counts,{teachers:18,students:11,works:30});assert.equal(r.latest.length,12);});
test('new teacher, student and published artwork increment all relevant totals',()=>{const r=model.combine(archive,{people:[newPerson,{...newPerson,id:'p2',role:'student',owner_slug:'new-student'}],works:[newWork(1)]},media);assert.deepEqual(r.counts,{teachers:19,students:12,works:31});assert.equal(r.latest[0].slug,'new-1');});
test('existing archive member and work same slug are merged without double count',()=>{const p=archive.people[0],w=archive.works[0];const r=model.combine(archive,{people:[{...newPerson,role:p.role,owner_slug:p.slug,display_name:'Changed'}],works:[{...newWork(1),slug:w.slug}]},media);assert.deepEqual(r.counts,{teachers:18,students:11,works:30});assert.equal(r.people.find(x=>x.slug===p.slug).name,'Changed');assert.equal(r.latest[0].path,w.path);});
test('pending and archived works cannot enter public count, latest, or public cards',()=>{const r=model.combine(archive,{people:[],works:[newWork(1,'pending'),newWork(2,'archived'),newWork(3)]},media);assert.equal(r.counts.works,31);assert.equal(r.latest.some(w=>w.slug==='new-1'||w.slug==='new-2'),false);});
test('12 most recent dated published works newest first, admin included',()=>{const w=Array.from({length:15},(_,i)=>newWork(i));w[14].owner_role='admin';const r=model.combine(archive,{works:w},media);assert.equal(r.latest.length,12);assert.deepEqual(r.latest.map(x=>x.slug),Array.from({length:12},(_,i)=>'new-'+(14-i)));});
test('successful later snapshot removes a revoked online-only member and work',()=>{const before=model.combine(archive,{people:[newPerson],works:[newWork(1)]},media);const after=model.combine(archive,{people:[],works:[]},media);assert.equal(before.counts.teachers-after.counts.teachers,1);assert.equal(before.counts.works-after.counts.works,1);});
function context(){let current=false;const requests=[],win={dispatchEvent(){}},storage=new Map();const p={$id:'p1',name:'Teacher',slug:'new-teacher',user_id:'u1'},l={$id:'l1',profile_id:'p1',role:'teacher',rank:'official'},w={$id:'w1',slug:'test-work',title:'Work',profile_id:'p1',image_id:'f1',status:'published'};const ctx={window:win,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},localStorage:{setItem(){}},Event,URLSearchParams,AbortSignal,Blob,btoa,crypto,console,fetch:async(url,opt)=>{const u=new URL(url),body=opt.body?JSON.parse(opt.body):undefined;requests.push({u,opt,body});assert.equal(u.origin,'https://fra.cloud.appwrite.io');let result;if(u.pathname.endsWith('/profiles/rows'))result={rows:[p]};else if(u.pathname.endsWith('/member_levels/rows'))result={rows:[l]};else if(u.pathname.endsWith('/works/rows'))result={rows:[w,{...w,$id:'w2',slug:'pending',status:'pending'}]};else if(u.pathname.endsWith('/account')&&opt.method==='GET'){if(!current)return new Response(JSON.stringify({type:'user_unauthorized'}),{status:401});result={$id:'u1',email:'test@example.invalid'};}else if(u.pathname.endsWith('/account/sessions/email')){current=true;result={$id:'session',userId:'u1'};}else if(u.pathname.endsWith('/executions')){const out=body.path==='/me'?{ok:true,user:{id:'u1',name:'Teacher',role:'teacher'},profile:p,level:l}:{ok:true,id:'new',status:'pending'};result={status:'completed',responseStatusCode:200,responseBody:JSON.stringify(out)};}else throw Error('Unexpected request: '+url);return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});}};for(const f of ['assets/aesh-config.js','assets/aesh-core.js','members/portal-api.js'])vm.runInNewContext(read(f),ctx,{filename:f});return{win,requests};}
test('public client only reads permission-filtered Appwrite rows and omits credentials',async()=>{const{win,requests}=context();const c=win.AESHCore;const s=await c.publicSnapshot(true);assert.equal(s.works.length,1);assert.equal(s.people.length,1);assert.equal(s.people[0].user_id,undefined);assert.equal(requests.length,3);assert.ok(requests.every(x=>x.opt.method==='GET'&&x.opt.credentials==='omit'));assert.ok(!/apiKey|secret/i.test(Object.keys(win.AESH_APPWRITE_CONFIG).join(' ')));await assert.rejects(c.rpc('aesh_5_work_buckets_private'));assert.equal(requests.length,3);});
test('member submission and edit go only through protected Function; no owner or title override',async()=>{const{win,requests}=context();const c=win.AESHCore,api=win.AESHPortalAPI;const me=await c.login('test@example.invalid','not-a-password');assert.equal(me.role,'teacher');await api.submitWork(me,'New title','Description',new Blob([new Uint8Array([255,216,255,217])]),{role:'admin'});await api.editWork(me,{id:'w1'},{title:'Forbidden',description:'Allowed'});const exec=requests.filter(x=>x.u.pathname.endsWith('/executions'));assert.deepEqual(exec.map(x=>x.body.path),['/me','/works/create','/works/edit']);assert.equal(JSON.parse(exec[1].body.body).profile_id,undefined);assert.deepEqual(JSON.parse(exec[2].body.body),{id:'w1',description:'Allowed'});assert.ok(!requests.some(x=>x.u.pathname.includes('/storage/')));});
test('500 KB cap enforced before any upload',async()=>{const{win,requests}=context();await assert.rejects(win.AESHCore.base64(new Blob([new Uint8Array(500001)])));assert.equal(requests.length,0);});
test('entry pages and realtime subscribe contract exist',()=>{for(const f of ['index.html','teachers/index.html','students/index.html','portfolio/index.html'])assert.ok(read(f).includes('aesh-live.js?v=9.0.0'));assert.ok(read('index.html').includes('data-live-count="teachers"'));assert.ok(read('index.html').includes('data-live-count="students"'));assert.ok(read('index.html').includes('data-live-count="works"'));assert.ok(read('assets/aesh-realtime.js').includes("type:'subscribe'"));assert.ok(read('404.html').includes('work-view/?slug='));});
test('Realtime subscribes only to three public table channels and refreshes on events without using payload',()=>{let socket,refreshed=0,timer,handlers={};class FakeWS{static OPEN=1;constructor(url){this.url=url;this.readyState=1;this.listeners={};this.sent=[];socket=this;}addEventListener(e,fn){this.listeners[e]=fn;}send(x){this.sent.push(JSON.parse(x));}close(){this.readyState=3;this.listeners.close?.();}emit(type,data){this.listeners.message({data:JSON.stringify({type,data})});}}const w={AESH_APPWRITE_CONFIG:{endpoint:'https://fra.cloud.appwrite.io/v1',database:'db',project:'project'},WebSocket:FakeWS,addEventListener(){},removeEventListener(){}};const ctx={window:w,WebSocket:FakeWS,document:{hidden:false,addEventListener(e,f){handlers[e]=f;},removeEventListener(){}},URL,Math,setTimeout(fn){timer=fn;return 1;},clearTimeout(){},setInterval(){return 2;},clearInterval(){}};vm.runInNewContext(read('assets/aesh-realtime.js'),ctx);const stop=w.AESHRealtime.watch(()=>refreshed++);assert.equal(socket.url,'wss://fra.cloud.appwrite.io/v1/realtime?project=project');socket.emit('connected',{});const sub=socket.sent[0];assert.equal(sub.type,'subscribe');assert.deepEqual(sub.data[0].channels,['tablesdb.db.tables.profiles.rows','tablesdb.db.tables.member_levels.rows','tablesdb.db.tables.works.rows']);timer();assert.equal(refreshed,1);socket.emit('event',{subscriptions:[sub.data[0].subscriptionId],payload:{private:'never rendered'}});timer();assert.equal(refreshed,2);stop();});

// Model independent browser cookies plus tab-scoped fallback tokens.
// This is an offline contract test, not a live Appwrite session test.
function sessionHarness(){
 const active=new Map(),requests=[];let serial=0;
 const accounts={
  'member@example.invalid':{$id:'u1',email:'member@example.invalid',name:'Member',role:'teacher'},
  'admin@example.invalid':{$id:'u2',email:'admin@example.invalid',name:'Admin',role:'admin'}
 };
 const response=(data,status=200,headers={})=>new Response(status===204?null:JSON.stringify(data),{status,headers:{'content-type':'application/json',...headers}});
 function browser({cookie=true}={}){return {cookie,token:null,networkDown:false,failMe:false,raceAccount:null,forceConflict:false};}
 function issue(b,a){const id='s'+(++serial);active.set(id,a);if(b.cookie)b.token=id;return id;}
 function tab(b,storage=new Map()){
  const win={dispatchEvent(){}},ctx={window:win,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},localStorage:{setItem(){}},Event,URLSearchParams,AbortSignal,Blob,btoa,crypto,console,fetch:async(url,opt)=>{
   const u=new URL(url),p=u.pathname,method=opt.method,body=opt.body?JSON.parse(opt.body):undefined;
   let fallbackId;try{fallbackId=JSON.parse(opt.headers['X-Fallback-Cookies']||'{}').session;}catch{}
   const token=b.token||fallbackId,a=active.get(token);
   requests.push({browser:b,path:p,method,body});assert.equal(u.origin,'https://fra.cloud.appwrite.io');assert.equal(opt.credentials,'include');
   if(b.networkDown)throw Error('offline');
   if(p.endsWith('/account')&&method==='GET')return a?response({$id:a.$id,email:a.email,name:a.name}):response({type:'user_unauthorized'},401);
   if(p.endsWith('/account/sessions/email')&&method==='POST'){
    if(b.raceAccount){issue(b,accounts[b.raceAccount]);b.raceAccount=null;return response({type:'user_session_already_exists'},401);}
    if(a||b.forceConflict)return response({type:'user_session_already_exists'},401);
    if(body.password!=='valid-password'||!accounts[body.email])return response({type:'user_invalid_credentials'},401);
    const user=accounts[body.email],id=issue(b,user);
    return response({$id:id,userId:user.$id},201,{'X-Fallback-Cookies':JSON.stringify({session:id})});
   }
   if(p.endsWith('/account/sessions/current')&&method==='DELETE'){
    if(!a)return response({type:'user_unauthorized'},401);
    active.delete(token);b.token=null;return response(null,204,{'X-Fallback-Cookies':'{}'});
   }
   if(p.endsWith('/executions')&&method==='POST'){
    if(!a)return response({type:'user_unauthorized'},401);
    const out=b.failMe?{ok:false,error:'APPWRITE_UNREACHABLE'}:{ok:true,user:{id:a.$id,name:a.name,role:a.role},profile:a.role==='admin'?null:{$id:'p1',name:a.name,slug:'member',user_id:a.$id},level:a.role==='admin'?null:{profile_id:'p1',role:a.role}};
    return response({status:'completed',responseStatusCode:b.failMe?502:200,responseBody:JSON.stringify(out)});
   }
   throw Error('Unexpected request: '+method+' '+p);
  }};
  for(const f of ['assets/aesh-config.js','assets/aesh-core.js'])vm.runInNewContext(read(f),ctx,{filename:f});
  return win.AESHCore;
 }
 return {browser,tab,active,requests,accounts,issue};
}
const loginMember=c=>c.login('member@example.invalid','valid-password');
const creationCount=h=>h.requests.filter(r=>r.path.endsWith('/account/sessions/email')).length;
const deletionCount=h=>h.requests.filter(r=>r.method==='DELETE').length;
test('same account stays signed in independently on desktop, laptop and phone',async()=>{
 const h=sessionHarness(),devices=Array.from({length:3},()=>h.browser()),clients=devices.map(b=>h.tab(b));
 for(const c of clients)assert.equal((await loginMember(c)).user_id,'u1');
 assert.equal(h.active.size,3);assert.equal(creationCount(h),3);
 await clients[0].logout();assert.equal(h.active.size,2);assert.equal(deletionCount(h),1);
 for(const c of clients.slice(1))assert.equal((await c.restoreSession()).user_id,'u1');
 assert.ok(h.requests.filter(r=>r.method==='DELETE').every(r=>r.path.endsWith('/account/sessions/current')));
});
test('new tab or site update with valid browser cookie restores session without duplicate login',async()=>{
 const h=sessionHarness(),b=h.browser();await loginMember(h.tab(b));const fresh=h.tab(b);
 assert.equal((await fresh.restoreSession()).user_id,'u1');assert.equal((await loginMember(fresh)).user_id,'u1');assert.equal(creationCount(h),1);assert.equal(deletionCount(h),0);
});
test('race between account check and login recovers the existing same-account session',async()=>{
 const h=sessionHarness(),b=h.browser();b.raceAccount='member@example.invalid';const c=h.tab(b);
 assert.equal((await loginMember(c)).user_id,'u1');assert.equal(h.active.size,1);assert.equal(creationCount(h),1);assert.equal(deletionCount(h),0);
});
test('an active different account is never silently switched or signed out',async()=>{
 const h=sessionHarness(),b=h.browser(),c=h.tab(b);await loginMember(c);
 await assert.rejects(c.login('admin@example.invalid','valid-password'),e=>e.code==='CURRENT_SESSION_OTHER_ACCOUNT');
 assert.equal(h.active.size,1);assert.equal(creationCount(h),1);assert.equal(deletionCount(h),0);
 await c.logout();assert.equal((await c.login('admin@example.invalid','valid-password')).role,'admin');assert.equal(h.active.size,1);
});
test('blocked third-party cookies retain tab fallback after page reload',async()=>{
 const h=sessionHarness(),b=h.browser({cookie:false}),storage=new Map();await loginMember(h.tab(b,storage));assert.equal(b.token,null);
 assert.equal((await h.tab(b,storage).restoreSession()).user_id,'u1');assert.equal(creationCount(h),1);
});
test('expired session or obsolete signed marker returns to login and allows fresh session',async()=>{
 const h=sessionHarness(),b=h.browser(),storage=new Map([['aesh:appwrite:session:v1','1'],['aesh:appwrite:fallback:v1','{"session":"expired"}']]),c=h.tab(b,storage);
 assert.equal(await c.restoreSession(),null);assert.equal(c.authenticated(),false);assert.equal(storage.has('aesh:appwrite:fallback:v1'),false);
 assert.equal((await loginMember(c)).user_id,'u1');assert.equal(deletionCount(h),0);
});
test('network and backend failures do not revoke any valid session',async()=>{
 const h=sessionHarness(),b=h.browser(),c=h.tab(b);await loginMember(c);
 b.networkDown=true;await assert.rejects(c.restoreSession());await assert.rejects(c.logout());assert.equal(c.authenticated(),true);assert.equal(h.active.size,1);
 b.networkDown=false;b.failMe=true;const deleted=deletionCount(h);await assert.rejects(loginMember(c),e=>e.code==='APPWRITE_UNREACHABLE');assert.equal(deletionCount(h),deleted);assert.equal(h.active.size,1);
 b.failMe=false;assert.equal((await c.restoreSession()).user_id,'u1');
});
test('invalid credentials and irrecoverable conflict fail closed without automatic revocation',async()=>{
 const h=sessionHarness(),b=h.browser(),c=h.tab(b);
 await assert.rejects(c.login('member@example.invalid','bad-password'),e=>e.code==='user_invalid_credentials');assert.equal(h.active.size,0);
 b.forceConflict=true;await assert.rejects(loginMember(c),e=>e.code==='SESSION_RECOVERY_FAILED');assert.equal(deletionCount(h),0);
});
