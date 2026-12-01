/* One source of truth for public lists and counters; archive and live records share slugs. */
(function(root){'use strict';
 const norm=x=>String(x??'').normalize('NFC');
 const roles=new Set(['teacher','student','admin']);
 const key=(role,slug)=>role+':'+norm(slug);
 const date=w=>Number.isFinite(Date.parse(w.published_at))?Date.parse(w.published_at):null;
 const compare=(a,b)=>(date(b)??-Infinity)-(date(a)??-Infinity)||0;
 function combine(archive,snapshot,media){
  const people=new Map(),works=new Map();
  for(const p of archive.people||[])if(roles.has(p.role)&&p.role!=='admin'&&p.slug)people.set(key(p.role,p.slug),{...p,provider:'archive'});
  for(const p of snapshot.people||[]){if(!roles.has(p.role)||p.role==='admin'||!p.owner_slug)continue;const k=key(p.role,p.owner_slug),old=people.get(k)||{};people.set(k,{...old,role:p.role,slug:p.owner_slug,name:p.display_name||old.name||'',specialty:p.specialty??old.specialty??'',bio:p.bio??old.bio??'',rubika:p.rubika||'',skills:p.skills||'',rank:p.rank||'',cover:media(p.cover_id)||'',image:media(p.avatar_path||p.image_path)||old.image||'',path:old.path||'/directory-profile/?role='+encodeURIComponent(p.role)+'&slug='+encodeURIComponent(p.owner_slug),id:p.id,provider:'appwrite'});}
  for(const w of archive.works||[])if(w.slug)works.set(norm(w.slug),{...w,provider:'archive'});
  for(const w of snapshot.works||[]){if(!w.id||!w.slug||w.status!=='published'||!roles.has(w.owner_role))continue;const image=media(w.object_path||w.thumb_path);if(!image)continue;const old=works.get(norm(w.slug));works.set(norm(w.slug),{...w,image,path:old?.path||'/work-view/?slug='+encodeURIComponent(w.slug),provider:'appwrite'});}
  const allPeople=[...people.values()],allWorks=[...works.values()];
  const sorted=[...allWorks.filter(w=>w.provider==='appwrite').sort(compare),...allWorks.filter(w=>w.provider==='archive')];
  return {people:allPeople,works:sorted,latest:sorted.slice(0,12),counts:{teachers:allPeople.filter(p=>p.role==='teacher').length,students:allPeople.filter(p=>p.role==='student').length,works:allWorks.length}};
 }
 const api=Object.freeze({combine,key});if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AESHLiveModel=api;
})(typeof window==='undefined'?globalThis:window);
