// Embarkation is a relation between existing roster units. Never move an
// attached member into the transport's unit or add it to the points ledger.
import {uuid} from './library.mjs';
import {count,norm} from './catalog.mjs';
import {additionalRules} from './card-extras.mjs';
import {gearOwners} from './kit-fit.mjs';
import {compileWeapons} from './weapon.mjs';
import {memberTitle,showWeapon} from './labels-zh.mjs';

const has=(c,k)=>c?.keywords?.includes(k);
const name=u=>u.members.map(memberTitle).join('＋');
const onlyPassengers=(u,db)=>!u.members.some(m=>isTransport(db.card.get(m.cardId)));
const sum=(xs,fn)=>xs.reduce((n,v)=>n+fn(v),0);
export function deckSize(c){
 const m=c?.core?.map(t=>/^Firing Deck\s+(\d+)$/i.exec(t)).find(Boolean);
 return Math.min(100,Number(m?.[1])||0)
}
function isTransport(c){return !!c&&(has(c,'TRANSPORT')||has(c,'DEDICATED TRANSPORT')||deckSize(c)>0)}
function transportCard(db,u){return u?.members.map(m=>db.card.get(m.cardId)).find(isTransport)}
function seats(c,u){
 // Reviewed card notes include platform upgrades, dual-cost models and
 // exceptions missing in the source package's single capacity field.
 const note=additionalRules(c).find(x=>x.id==='transport')?.body.split('|')[0]||'';
 let max=Number(note.match(/^(\d+) 个运输位/)?.[1])||(+c.transportSeats||0);
 if(c.anchor==='Tidewall-Shieldline'&&u.members.some(m=>m.gear.some(g=>g.count&&/defence platform|防御平台/i.test(g.name))))max=22;
 if(c.anchor==='Orion-Assault-Dropship')max=12;
 if(c.anchor==='Night-Scythe')max=1;
 if(c.anchor==='Tyrannocyte')max=20;
 if(['Ghost-Ark','Manta','Harridan'].includes(c.anchor))max=0;
 return {max,note}
}
function places(c,vehicle,m,db){
 const card=db.card.get(m.cardId),n=count(m.models),rules=vehicle.note,key=c.anchor;
 if(!card)return n;
 const kw=k=>has(card,k);
 if(key==='Orion-Assault-Dropship'&&kw('DREADNOUGHT'))return n*6;
 if(key==='Stormraven-Gunship'&&kw('DREADNOUGHT'))return 0;
 if(key==='Tyrannocyte'&&kw('MONSTER'))return n*20;
 if(c.faction==='tyranids'&&kw('INFANTRY'))return sum(m.models,p=>p.count*(Number(card.profiles[p.profile]?.W)>1?3:1));
 if(c.faction==='space-marines'){
  if(kw('MOUNTED')&&key==='Thunderhawk-Gunship')return n*4;
  if(kw('GRAVIS')||kw('TERMINATOR')||kw('JUMP PACK')||kw('WULFEN'))return n*2
 }
 if(kw('TERMINATOR')&&/各占 2 位/.test(rules))return n*2;
 if(c.faction==='astra-militarum'&&kw('OGRYN'))return n*3;
 if(c.faction==='aeldari'&&kw('WRAITH CONSTRUCT'))return n*2;
 if(c.faction==='orks'){
  if(/Ghazghkull/i.test(card.anchor))return sum(m.models,p=>p.count*(/makari|马克里|马卡里/i.test(p.name)?1:4));
  if(kw('MEGA ARMOUR')||kw('JUMP PACK'))return n*2
 }
 if(c.faction==='leagues-of-votann'&&(kw('EXOARMOUR')||kw('EXOFRAME')||kw('IRONKIN STEELJACKS')))return n*2;
 if(/Chaos-Land-Raider/.test(key)&&['POSSESSED','MUTILATORS','FLAWLESS BLADES','EIGHTBOUND'].some(kw))return n*2;
 return n
}
export function rideCost(db,v,u){
 const {card:c}=v;
 const size=c.anchor==='Night-Scythe'?1:sum(u.members,m=>places(c,v,m,db));
 const notes=[];
 for(const m of u.members){
  const card=db.card.get(m.cardId);
  if(!card)continue;
  const kw=k=>has(card,k),special=(c.anchor==='Orion-Assault-Dropship'||c.anchor==='Stormraven-Gunship')&&kw('DREADNOUGHT')||c.anchor==='Thunderhawk-Gunship'&&kw('MOUNTED')||c.anchor==='Tyrannocyte'&&kw('MONSTER');
  if(v.note.includes('步兵')&&!kw('INFANTRY')&&!special&&c.anchor!=='Manta')notes.push(memberTitle(m)+' 缺少步兵关键词');
  if(card.faction!==c.faction&&!['INQUISITOR','DEATHWATCH'].some(kw))notes.push(memberTitle(m)+' 与载具阵营不同，请核对搭乘资格');
  const no=new Set(Array.isArray(c.transportExcluded)?c.transportExcluded:[]);
  if(c.faction==='space-marines'){
   if(!['Thunderhawk-Gunship','Corvus-Blackstar','Repulsor-1','Repulsor-Executioner-1'].includes(c.anchor))no.add('JUMP PACK');
   if(['Impulsor','Impulsor-1','Drop-Pod','Rhino'].includes(c.anchor))no.add('TERMINATOR');
   if(['Rhino','Drop-Pod'].includes(c.anchor))no.add('GRAVIS')
  }
  if(/终结者不能搭乘/.test(v.note))no.add('TERMINATOR');
  if(/跳跃背包不能搭乘/.test(v.note))no.add('JUMP PACK');
  if(c.faction==='astra-militarum')no.add('ARTILLERY');
  if(c.faction==='tau-empire'&&c.anchor!=='Manta')for(const k of ['BATTLESUIT','KROOT','VESPID'])no.add(k);
  if([...no].some(kw))notes.push(memberTitle(m)+' 含禁搭关键词 '+[...no].filter(kw).join('、'));
  if(c.anchor==='Anathema-Psykana-Rhino'&&!kw('ANATHEMA PSYKANA')&&!card.rules?.includes('Daughters of the Abyss'))notes.push('此车仅限寂静修女');
 }
 return {size,notes:[...new Set(notes)]}
}
export function assignRide(db,r,who,where){
 const u=r.units[who],vehicle=r.units[where];
 if(!u)throw Error('乘员单位已删除');
 if(where===-1){delete u.ride;return}
 const card=transportCard(db,vehicle);
 if(!card||u===vehicle||!onlyPassengers(u,db))throw Error('请重新选择运输载具和乘员');
 vehicle.vehicleKey??=uuid();
 if(u.ride?.vehicle!==vehicle.vehicleKey)u.ride={vehicle:vehicle.vehicleKey,fire:!!deckSize(card)}
}
export function forgetRide(u){delete u.vehicleKey;delete u.ride;return u}
export function reconcileRides(db,r){
 const active=new Set();
 for(const u of r.units)if(transportCard(db,u)){
  delete u.ride;if(u.vehicleKey)active.add(u.vehicleKey)
 }else delete u.vehicleKey;
 for(const u of r.units)if(u.ride&&!active.has(u.ride.vehicle))delete u.ride
}
export function boardingCandidates(db,r){
 return r.units.flatMap((u,i)=>onlyPassengers(u,db)?[{i,u,title:name(u),models:sum(u.members,m=>count(m.models))}]:[])
}

// Group equivalent shots by physical item and active firing mode. The ID is
// independent of the roster index, data-array index and display language.
// A plasma gun with two modes and a hunter profile each consume ONE port.
export function deckGuns(db,q,u){
 const result=new Map(),serial=new Map();
 for(const m of u.members){
  const c=db.card.get(m.cardId),f=q.fits.get(m),p=f?.plan||f?.loose;
  if(!c)continue;
  const k=serial.get(m.cardId)||0;serial.set(m.cardId,k+1);
  const key=m.cardId+'#'+k,owners=p?gearOwners(db,m,p):[];
  const enhancement=m.upgrades.map(e=>q.upgrades.held.get(e)).find(e=>e?.granted?.length);
  const guns=compileWeapons(c,m,{deckOnly:true,enhancement});
  for(const g of guns){
   const w=g.weapons[0],id=JSON.stringify([key,g.upgrade?.ruleId||'',norm(w.en),!!w.hunter,!!w.alternate]);
   if(!result.has(id)){
    const label=showWeapon(w.name,c);
    result.set(id,{id,label,member:memberTitle(m),weapons:g.weapons,owners:new Set(),n:0,
     score:[Number(!w.close),w.s,w.ap,parseFloat(w.a)||1,w.r]})
   }
   const gun=result.get(id);
   if(p){
    const bearer=g.upgrade?[Math.max(0,p.slots.findIndex(s=>s.role===0))]:(owners[g.row]||[]);
    for(const slot of bearer)if(p.owners[slot]>=0)gun.owners.add(key+':'+slot)
   }else{
    for(let i=0;i<Math.min(w.n,count(m.models));i++)gun.owners.add(key+':'+i)
   }
  }
 }
 const rows=[...result.values()].filter(g=>g.owners.size);
 rows.sort((a,b)=>{
  for(const [j,x]of a.score.entries())if(x!==b.score[j])return b.score[j]-x;
  return 0
 });
 return rows
}
// Maximum matching protects multi-gun specialists. Reassign an earlier
// choice only when another bearer can fire that very same gun instead.
function matchOwner(gun,assigned,seen=new Set()){
 for(const id of gun.owners){
  if(seen.has(id))continue;
  seen.add(id);
  const previous=assigned.get(id);
  if(!previous||matchOwner(previous,assigned,seen)){assigned.set(id,gun);return true}
 }
 return false
}
function planDeck(v){
 let left=v.deck;
 const participants=v.riders.filter(b=>b.fire).sort((a,b)=>Number(b.manual)-Number(a.manual));
 for(const b of participants){
  const assigned=new Map(),requested=new Map(b.u.ride.selected||[]);
  for(const g of b.guns){
   const want=b.manual?requested.get(g.id)||0:g.owners.size;
   requested.delete(g.id);
   while(left&&g.n<want&&matchOwner(g,assigned)){left--;g.n++;b.used++}
   if(b.manual&&g.n<want)b.notes.push(g.label+' 的可用数量或射击孔不足，实际选用 '+g.n+' 件')
  }
  if(requested.size)b.notes.push('原来指定的武器已变更，请重新选枪或恢复自动');
  b.assigned=assigned;
  if(!b.guns.length)b.notes.push('没有可通过射击孔使用的远程武器');
  else if(!b.used&&!b.manual)b.notes.push('射击孔已由其他乘员占用')
 }
 for(const b of participants)for(const g of b.guns){
  // Manual requests are resolved before automatic ones. Let the player
  // reclaim a port used by another automatic squad, never another manual one.
  const spare=v.deck-sum(participants,x=>x===b||x.manual?x.used:0);
  g.more=spare>0&&g.owners.size>g.n&&matchOwner(g,new Map(b.assigned))
 }
 v.used=v.deck-left
}
export function changeGun(b,index,dir){
 const g=b.guns[index];
 if(!b.fire||!g||dir===1&&!g.more||dir===-1&&!g.n||![1,-1].includes(dir))throw Error('每个射击孔和每名乘员只能选一把枪，请先减少另一项。');
 b.u.ride.selected=b.guns.map(x=>[x.id,x.n+(x===g?dir:0)]).filter(x=>x[1]>0)
}
export function inspectRides(db,r,q){
 const list=[],byIndex=new Map(),byRider=new Map(),byKey=new Map();
 for(const [i,u]of r.units.entries()){
  const card=transportCard(db,u);if(!card)continue;
  const v={i,u,card,title:name(u),...seats(card,u),deck:deckSize(card),taken:0,used:0,riders:[],notes:[]};
  list.push(v);byIndex.set(i,v);if(u.vehicleKey)byKey.set(u.vehicleKey,v)
 }
 for(const [i,u]of r.units.entries()){
  if(!u.ride)continue;
  const v=byKey.get(u.ride.vehicle);
  if(!v||byIndex.has(i))continue;
  const b={i,u,title:name(u),vehicle:v,fire:!!(u.ride.fire&&v.deck),manual:Array.isArray(u.ride.selected),used:0,...rideCost(db,v,u)};
  b.guns=b.fire?deckGuns(db,q,u):[];
  byRider.set(i,b);v.taken+=b.size;v.riders.push(b)
 }
 for(const v of list){
  if(v.max&&v.taken>v.max)v.notes.push('搭乘超过容量 · 已用 '+v.taken+' / '+v.max+(v.card.anchor==='Night-Scythe'?' 队':' 位'));
  if(v.deck&&v.riders.length)planDeck(v);
  for(const b of v.riders)for(const s of b.notes)v.notes.push('第 '+(b.i+1)+' 队 · '+s)
 }
 return {list,byIndex,byRider}
}
