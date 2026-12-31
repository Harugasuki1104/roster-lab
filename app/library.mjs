export const KEY='rosterlab:v1';
// Some document providers expose the Web Crypto RNG but no randomUUID.
export function uuid(){
 const rng=globalThis.crypto;
 if(rng.randomUUID)return rng.randomUUID();
 const bytes=rng.getRandomValues(new Uint8Array(16));
 bytes[6]=bytes[6]&15|64;bytes[8]=bytes[8]&63|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
export function cloneRoster(r,name=r.name+' · 副本'){
 return {...structuredClone(r),name,id:uuid(),modified:Date.now(),sample:false}
}
export function backup(rosters){return JSON.stringify({format:KEY,rosters},null,2)}
function check(x,msg='文件内容损坏或格式不符'){if(!x)throw Error(msg)}
export function decode(s){
 const x=JSON.parse(s);
 const text=t=>typeof t==='string'&&t.length<=1500;
 const list=(l,n=500)=>Array.isArray(l)&&l.length<=n;
 const n=(a,b=10000)=>Number.isInteger(a)&&a>=0&&a<=b;
 check(x?.format===KEY&&list(x.rosters,2000),'请选择军表工坊导出的 JSON 备份');
 const ids=new Set();
 for(const r of x.rosters){
  check(text(r.name)&&text(r.faction)&&text(r.id)&&!ids.has(r.id)&&n(r.limit,99999)&&list(r.det)&&r.det.every(text)&&list(r.units)&&text(r.mission)&&text(r.code)&&typeof r.source==='string');
  ids.add(r.id);
  const vehicles=new Set();
  for(const u of r.units){
   check(list(u.members,50)&&u.members.length);
   if(u.vehicleKey!=null){
    check(text(u.vehicleKey)&&u.vehicleKey&&!vehicles.has(u.vehicleKey),'运输载具标识缺失或重复');
    vehicles.add(u.vehicleKey)
   }
   if(u.ride!=null){
    const x=u.ride;
    check(text(x.vehicle)&&x.vehicle&&typeof x.fire==='boolean'&&!u.vehicleKey,'搭乘记录不完整');
    if(x.selected!=null)check(list(x.selected)&&x.selected.every(v=>list(v,2)&&v.length===2&&text(v[0])&&n(v[1],100)),'射击孔武器记录不完整')
   }
   for(const m of u.members){
    check(text(m.name)&&text(m.role)&&text(m.cardId)&&list(m.gear)&&list(m.models)&&list(m.upgrades)&&list(m.notes)&&m.notes.every(text)&&(m.override==null||n(m.override)));
    for(const g of m.gear)check(text(g.name)&&n(g.count,100)&&text(g.carrier)&&list(g.indices,100)&&g.indices.every(i=>n(i,200))&&n(g.charge));
    for(const p of m.models)check(text(p.name)&&n(p.count,100)&&n(p.profile,100));
    for(const e of m.upgrades)check(text(e.name)&&n(e.points));
    if(m.meleeChoices!=null)check(list(m.meleeChoices,200)&&m.meleeChoices.every(v=>text(v?.key)&&text(v.value)),'近战武器选择记录不完整');
   }
  }
 }
 return x.rosters
}
export function save(storage,rosters,key=KEY){const s=backup(rosters);decode(s);storage.setItem(key,s)}
export function read(storage,fn,key=KEY){const s=storage.getItem(key);return s==null?fn():decode(s)}
export function merge(rosters,more){
 const ids=new Set(rosters.map(x=>x.id));
 return [...more.map(r=>ids.has(r.id)?cloneRoster(r,r.name+' · 恢复'):r),...rosters];
}
