import test from 'node:test';
import assert from 'node:assert/strict';
import {installRules} from './app/registry.mjs';
import {catalog,createMember} from './app/catalog.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {empty,inspect} from './app/roster.mjs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
import {pickTags,toggleTag,filterChoices,typeFilters,rosterPick} from './app/roster-pick.mjs';

test('picker filters use exact card keywords and mutually exclusive HQ shortcuts',()=>{
 const meta=(keys,entry={})=>pickTags(entry,{keywords:keys});
 assert.deepEqual(meta(['Vehicle','MONSTER HUNTER','ANTI-INFANTRY']),['nonhq','VEHICLE']);
 assert.deepEqual(meta(['FLY','MOUNTED','CHARACTER']),['hq','MOUNTED']);
 assert.deepEqual(meta(['Epic Hero','Monster']),['hq','MONSTER']);
 assert.deepEqual(meta(['INFANTRY'],{supports:['Bodyguard']}),['hq','INFANTRY']);
 assert.deepEqual(meta([],{leads:['Bodyguard']}),['hq']);
 assert.deepEqual(pickTags({section:'character'},undefined),['hq']);
 assert.deepEqual(pickTags({section:'battleline'},undefined),['nonhq','BATTLELINE']);
 assert.deepEqual(meta(['DEDICATED TRANSPORT','VEHICLE']),['nonhq','VEHICLE']);
 let tags=toggleTag([], 'hq');
 tags=toggleTag(tags,'INFANTRY');tags=toggleTag(tags,'BATTLELINE');
 assert.deepEqual(toggleTag(tags,'nonhq'),['INFANTRY','BATTLELINE','nonhq']);
 assert.deepEqual(toggleTag(tags,'hq'),['INFANTRY','BATTLELINE']);
 assert.deepEqual(toggleTag(tags,''),['INFANTRY','BATTLELINE']);
 assert.deepEqual(toggleTag(tags,'made-up'),tags)
});
test('picker intersects roles and types with search, allied source and Legends',()=>{
 const entry=(search,tags,route='',legends=false)=>({search,tags,entry:{ally:route?{route}:null,legends}});
 const a=entry('中文test',['nonhq','INFANTRY','BATTLELINE']);
 const b=entry('中文test',['nonhq','INFANTRY']),c=entry('test',['hq','INFANTRY']);
 const d=entry('中文test',['hq','VEHICLE'],'knights'),e=entry('test',['nonhq'],'agents',true);
 const pool=[a,b,c,d,e];
 assert.deepEqual(filterChoices(pool),[a,b,c]);
 assert.deepEqual(filterChoices(pool,{tags:['nonhq','INFANTRY','BATTLELINE'],query:' 中 文 '}),[a]);
 assert.deepEqual(filterChoices(pool,{tags:['hq'],query:'Test'}),[c]);
 assert.deepEqual(filterChoices(pool,{tags:['INFANTRY','VEHICLE']}),[]);
 assert.deepEqual(filterChoices(pool,{allies:true,tags:['VEHICLE']}),[d]);
 assert.deepEqual(filterChoices(pool,{allies:true,group:'agents'}),[]);
 assert.deepEqual(filterChoices(pool,{allies:true,group:'agents',legends:true}),[e])
});

const skip=!process.env.ROSTERLAB_EMBED&&'Requires the local data archive';
let shared;
async function database(){
 if(!shared)shared=snapshotForTests().then(({pack})=>{installRules(pack);return catalog(pack)});
 return shared
}
const find=(p,name)=>p.choices.find(u=>!u.entry.ally&&u.entry.en===name)?.entry;
test('every faction exposes its legal choices, HQ split and exact type subsets', {skip},async()=>{
 const db=await database();
 for(const name of db.allNames){
  const r=empty('list',name),p=rosterPick(db,r);
  const ids=xs=>xs.map(u=>u.pid).sort();
  assert.deepEqual(ids(p.choices.map(t=>t.entry)),ids(db.available(name,r.det,true)),name);
  for(const allies of [true,false]){
   const all=filterChoices(p.choices,{allies}),by=(...tags)=>filterChoices(p.choices,{allies,tags});
   assert.equal(new Set([...by('hq'),...by('nonhq')]).size,all.length,name);
   assert.equal(by('hq').length+by('nonhq').length,all.length);
   for(const [key]of typeFilters)assert.deepEqual(by(key).map(t=>t.entry.pid),
    all.filter(t=>db.card.get(t.entry.cardId).keywords.includes(key)).map(t=>t.entry.pid),name+' '+key);
   for(const {entry:u}of all)assert.ok(Number.isFinite(p.quote(u.pid).points),u.pid)
  }
 }
});
test('leaders, support HQ and independent characters stay searchable in their chapter', {skip},async()=>{
 const db=await database(),p=rosterPick(db,empty('test','星际战士')),q=rosterPick(db,empty('test','极限战士'));
 const names=(p,...tags)=>filterChoices(p.choices,{tags}).map(x=>x.entry.en);
 for(const n of ['Captain','Ancient in Terminator Armour','Lieutenant'])assert.ok(names(p,'hq','INFANTRY').includes(n),n);
 assert.ok(!names(p).includes('Roboute Guilliman'));
 assert.ok(names(q,'hq','MONSTER').includes('Roboute Guilliman'));
 assert.ok(names(p,'nonhq','INFANTRY','BATTLELINE').includes('Intercessor Squad'));
 assert.ok(names(p,'nonhq','MOUNTED').includes('Outrider Squad'));
 assert.ok(!names(p,'hq').includes('Company Heroes'));
 const g=find(q,'Roboute Guilliman');q.adjust(g.pid,1);
 assert.throws(()=>q.adjust(g.pid,1),/史诗英雄/);
 assert.throws(()=>p.adjust(g.pid,1),/不能加入/);
 const guard=rosterPick(db,empty('test','帝皇禁军'));
 assert.ok(names(guard,'hq','MOUNTED').includes('Shield-Captain on Dawneagle Jetbike'));
 assert.ok(names(guard,'nonhq','MOUNTED').includes('Vertus Praetors'))
});
test('batch editing is reversible and all subtotals include repeat pricing', {skip},async()=>{
 const db=await database(),r=empty('test','星际战士'),p=rosterPick(db,r);
 const id=find(p,'Astraeus').pid,other=find(p,'Intercessor Squad').pid;
 const before=structuredClone(r),initial=p.quote(id).points;
 p.adjust(id,1);p.adjust(other,1);
 const next=p.quote(id).points;
 assert.ok(next>initial);
 assert.equal(p.quote(id).subtotal,initial);
 p.adjust(id,1);
 assert.equal(p.size,3);assert.equal(p.selected().length,2);
 assert.equal(p.quote(id).subtotal,initial+next);
 assert.equal(p.summary.total,p.quote(other).subtotal+initial+next);
 assert.equal(p.summary.total,inspect(db,{...r,units:p.pending()}).total);
 p.adjust(id,-1);assert.equal(p.quote(id).subtotal,initial);
 p.adjust(id,-1);p.adjust(id,-1);p.adjust(other,-1);
 assert.equal(p.size,0);assert.equal(p.summary.total,0);assert.deepEqual(r,before);
 r.units.push({members:[createMember(db,find(p,'Astraeus'))]});
 const existing=rosterPick(db,r);existing.adjust(id,-1);
 assert.equal(existing.size,0);assert.equal(existing.quote(id).existing,1);
 assert.equal(existing.quote(id).points,next);assert.equal(existing.summary.total,initial);
 const replacement=rosterPick(db,r,{i:0,j:0});
 assert.equal(replacement.quote(id).points,initial);assert.equal(replacement.summary.total,0);
 assert.equal(r.units.length,1);assert.throws(()=>replacement.adjust(id,1),/更换数据卡/)
});
test('full roster and pending allies share the same slot and copy limits', {skip},async()=>{
 const db=await database(),r=empty('test','帝皇禁军'),p=rosterPick(db,r);
 const slot=key=>p.choices.find(t=>t.entry.ally?.route==='knights'&&t.entry.ally.slot===key).entry.pid;
 const little=slot('侍从'),big=slot('大型骑士');
 p.adjust(little,1);assert.throws(()=>p.adjust(big,1),/互斥/);
 p.adjust(little,-1);p.adjust(big,1);assert.throws(()=>p.adjust(little,1),/互斥/);
 assert.equal(r.units.length,0);
 const ork=empty('test','欧克蛮人'),q=rosterPick(db,ork),id=find(q,'Gretchin').pid;
 assert.ok(!filterChoices(q.choices,{tags:['BATTLELINE']}).some(x=>x.entry.pid===id));
 for(let i=0;i<3;i++)q.adjust(id,1);
 assert.throws(()=>q.adjust(id,1),/同名上限/);
 ork.det=['矮精集群'];const unlocked=rosterPick(db,ork);
 assert.ok(filterChoices(unlocked.choices,{tags:['BATTLELINE']}).some(x=>x.entry.pid===id));
 for(let i=0;i<6;i++)unlocked.adjust(id,1);
 assert.throws(()=>unlocked.adjust(id,1),/同名上限/);
 assert.equal(unlocked.size,6)
});

test('incomplete units explain missing weapons without inventing a carrier restriction', {skip},async()=>{
 const db=await database();
 const first=db.units('黑暗天使').find(u=>u.en==='Inceptor Squad');
 const m=createMember(db,first),weapons=db.card.get(m.cardId).weapons;
 const plasma=weapons.flatMap((w,i)=>w.name.startsWith('Plasma Exterminators')?[i]:[]);
 const bolter=g=>g.indices.some(i=>weapons[i].name==='Assault Bolters');
 m.gear=m.gear.filter(g=>!(bolter(g)&&g.count===1));
 const guns=m.gear.find(bolter);
 Object.assign(guns,{name:'等离子绝灭者',indices:plasma});
 const before=structuredClone(m),errors=fitMember(db,m).errors.join(' / ');
 assert.match(errors,/远程武器不足.*3 件.*2 件.*Sergeant/);
 assert.doesNotMatch(errors,/仅限士官/);assert.deepEqual(m,before);
 m.gear.push({...guns,count:1,carrier:m.models[0].name});
 assert.ok(fitMember(db,m).ok);
 const second=db.units('黑色圣堂').find(u=>u.en==='Sword Brethren Squad');
 const squad=createMember(db,second);
 squad.models[0].count=5;
 for(const g of squad.gear)g.count=g.indices.some(i=>db.card.get(squad.cardId).weapons[i].range==='Melee')?4:5;
 assert.match(fitMember(db,squad).errors.join(' / '),/近战武器不足.*5 件.*4 件/)
});
