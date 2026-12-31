import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
import {catalog,createMember} from './app/catalog.mjs';
import {installRules} from './app/registry.mjs';
import {inspect,empty} from './app/roster.mjs';
import {compileSide,compilePair} from './app/match.mjs';
import {assignRide,changeGun,deckSize,forgetRide,reconcileRides} from './app/transport.mjs';
import {backup,decode} from './app/library.mjs';
import {stamp,restoreBindings,refreshCosts} from './app/snapshot.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {adjustItem,equipmentSteps} from './app/kit-steps.mjs';
import {compileWeapons} from './app/weapon.mjs';

const cfg={skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'};
let memo;
const mount=new Function('army',['standard','rules','engine'].map(k=>readFileSync('./app/matrix-'+k+'.js','utf8')).join('\n')+'\nreturn {calculate,defaults}');
const boat='Impulsor',gunner='Eradicator-Squad-with-melta-rifles';
const close=(got,expected)=>assert.ok(Math.abs(got-expected)<1e-10,got+' vs '+expected);
async function sample(keys=[boat,boat,gunner,gunner]){
 const db=await(memo??=snapshotForTests().then(({pack})=>{installRules(pack);return catalog(pack)}));
 const r=empty('试搭乘','火蜥蜴');r.det=['钢铁风暴矛头'];r.mission='肃清敌人';
 const add=key=>{
  const e=db.all.find(x=>x.cardId.endsWith('/'+key));
  const m=createMember(db,e);r.units.push({members:[m]});return m;
 };
 const members=keys.map(add);
 const q=()=>inspect(db,r);
 const ride=(who,vehicle)=>assignRide(db,r,who,vehicle);
 const step=(index,key,dir='plus',role=0)=>{
  const m=members[index],f=fitMember(db,m),row=equipmentSteps(f.plan||f.loose).groups.find(g=>g.role===role).rows.find(s=>s.key===key);
  adjustItem(db,m,row[dir]);
 };
 function compile(){
  const compiled=compilePair(db,[r,r]);assert.deepEqual(compiled.errors,[]);
  const {army}=compiled,{calculate,defaults}=mount(army);
  return {army,defaults,calc:(i=0,j=0,opts={})=>calculate(army.A.at(i),army.B.at(j),{...defaults,...opts},true)}
 }
 return {db,r,members,q,add,step,ride,compile}
}
test('两辆同名冲击者分别载两队根除者，原队与两条组合均可双向比较，军表不多算分',cfg,async()=>{
 const {r,q,step,ride,compile}=await sample();
 step(1,'ironhailskytalonarray');
 step(2,'multimelta','plus',1);step(2,'meltarifle','minus',1);
 const before=q();assert.equal(before.total,405);assert.deepEqual(before.lines.map(x=>x.points),[90,95,110,110]);
 ride(2,0);ride(3,1);
 const after=q();assert.equal(after.total,before.total);assert.equal(after.models,8);
 assert.deepEqual(after.rides.list.map(v=>[v.max,v.taken,v.deck,v.used,v.notes]),[[7,6,7,3,[]],[7,6,7,3,[]]]);
 const {army,defaults,calc}=compile();
 assert.equal(defaults.phase,'shoot');assert.equal(defaults.iron,true);
 for(const side of ['A','B']){
  const arr=army[side];assert.equal(arr.length,6);assert.equal(army.meta[side].points,405);
  assert.equal(new Set(arr.map(u=>u.id)).size,6);
  assert.deepEqual(arr.map(u=>u.points),[90,95,110,110,200,205]);
  for(const i of [0,1]){
   const d=arr[i+4],vehicle=arr[i],crew=arr[i+2];
   assert.equal(d.deck.source,vehicle.id);assert.deepEqual(d.deck.riders,[crew.id]);
   assert.deepEqual(d.models,vehicle.models);assert.deepEqual(d.modelKeys,vehicle.modelKeys);
   assert.equal(d.hp,11);assert.equal(d.count,1);assert.equal(d.vehicle,true);
   assert.deepEqual(d.anchors,vehicle.anchors);assert.equal(d.infantry,false);
   assert.ok(crew.weapons.some(w=>w.damageReroll));
   assert.ok(d.weapons.every(w=>!w.damageReroll&&!w.hunter?.damageReroll&&!w.hero));
   assert.deepEqual(d.weapons.filter(w=>w.deck).map(w=>[w.en,w.n]),i?[['Melta Rifle',3]]:[['Multi-melta',1],['Melta Rifle',2]]);
   assert.deepEqual(d.weapons.filter(w=>!w.deck),vehicle.weapons);
  }
 }
 for(const i of [0,1,2,3,4,5])for(const j of [0,1]){
  close(calc(i,j).dmg,calc(i,j+4).dmg);
  close(calc(i,j).wipe,calc(i,j+4).wipe)
 }
 assert.equal(r.units.length,4);
});
test('射击孔的猎手档与车载枪共用钢铁风暴各一次重投，不获得乘员的重投伤害',cfg,async()=>{
 const {r,ride,compile}=await sample([boat,gunner]);ride(1,0);
 const {calc}=compile();
 // Independent per-die enumeration, 9", fresh T9 3+ 11W, no cover.
 // Three S12 BS2+ AP-3 D3+4 shots, then eight S5 BS3+ AP-1 D1.
 const on=calc(2,0,{dist:9,iron:true}),off=calc(2,0,{dist:9,iron:false});
 close(off.dmg,7.772089179759944);close(off.wipe,0.4306766263988);
 close(on.dmg,9.531075209347911);close(on.wipe,0.699328738118426);
 close(calc(1).dmg,7.422672507390284);close(calc(1).dmg,calc(1,0,{iron:false}).dmg);
 assert.equal(on.totals[0].wp.s,12);assert.equal(on.totals[0].wp.n,3);
 assert.match(on.totals[0].info,/猎手档/);assert.doesNotMatch(on.totals[0].name,/常规/);
 assert.equal(calc(2,1).totals[0].wp.s,10);
 for(const opts of [{phase:'fight'},{phase:'snap'},{phase:'shoot',dist:19}]){
  close(calc(2,0,opts).dmg,calc(0,0,opts).dmg);assert.ok(!calc(2,0,opts).totals.some(t=>t.wp.deck))
 }
 assert.ok(calc(2,0,{phase:'both'}).totals.some(t=>t.wp.deck));
 r.det=[];const plain=compile();assert.equal(!!plain.defaults.iron,false);
 close(plain.calc(2,0,{iron:true}).dmg,off.dmg)
});

test('选枪按不同模型逐一占孔，手枪与同一名射手的长枪不能兼取，手选优先',cfg,async()=>{
 const {q,ride,step,r,compile}=await sample([boat,gunner,gunner]);
 step(1,'multimelta','plus',1);step(1,'meltarifle','minus',1);ride(1,0);
 const squad=()=>q().rides.byRider.get(1);
 const nums=()=>squad().guns.map(g=>g.n);
 assert.deepEqual(nums(),[1,2,0]);
 assert.throws(()=>changeGun(squad(),2,1),/每名乘员/);
 changeGun(squad(),1,-1);changeGun(squad(),2,1);
 assert.deepEqual(nums(),[1,1,1]);
 assert.equal(compile().army.A[3].weapons.filter(w=>w.deck).reduce((s,w)=>s+w.n,0),3);
 ride(2,0);assert.match(q().rides.list[0].notes.join(','),/超过容量/);
 assert.equal(q().rides.list[0].used,6);
 assert.equal(compile().army.A.length,4);
 r.units[1].ride.fire=false;
 assert.equal(q().rides.list[0].used,3);
 assert.deepEqual(compile().army.A[3].deck.riders,['A3']);
 r.units[1].ride.fire=true;assert.deepEqual(nums(),[1,1,1]);
 step(1,'multimelta','minus',1);step(1,'meltarifle','plus',1);
 assert.match(squad().notes.join(','),/重新选枪/);
 assert.deepEqual(nums(),[1,1]);
 delete r.units[1].ride.selected;assert.deepEqual(nums(),[3,0]);
 const first=squad().guns[0];
 for(let n=0;n<first.n;n++)changeGun(squad(),0,-1);
 assert.deepEqual(nums(),[0,0]);
 ride(2,-1);assert.equal(compile().army.A.length,3)
});
test('射击孔 2 限制多个乘员单位的总数，等离子两档只占一孔，单发不进候选',cfg,async()=>{
 const {r,q,ride,compile,db,members}=await sample(['Rhino','Hellblaster-Squad','Hellblaster-Squad']);
 ride(1,0);ride(2,0);
 const get=i=>q().rides.byRider.get(i);
 assert.deepEqual([get(1).used,get(2).used],[2,0]);
 assert.equal(get(1).guns[0].weapons.length,2);
 assert.ok(get(2).guns[0].more);
 changeGun(get(2),0,1);assert.deepEqual([get(1).used,get(2).used],[1,1]);
 changeGun(get(1),0,-1);changeGun(get(2),0,1);
 assert.deepEqual([get(1).used,get(2).used],[0,2]);
 assert.equal(get(1).guns[0].more,false);
 for(const plasma of [false,true]){
  const hits=compile().calc(3,0,{plasma}).totals.filter(x=>x.wp.deck);
  assert.equal(hits.length,1);
  assert.equal(hits[0].wp.n,2);
  assert.equal(!!hits[0].wp.overcharge,plasma)
 }
 const card=structuredClone(db.card.get(members[1].cardId));
 for(const p of card.weapons)if(/plasma incinerator/i.test(p.name))p.traits.push('ONE SHOT');
 const guns=compileWeapons(card,members[1],{deckOnly:true});
 assert.ok(guns.length);assert.ok(guns.every(g=>g.weapons.every(w=>/pistol/i.test(w.en))));
 r.units[2].ride.fire=false;r.units[1].ride.fire=false;assert.equal(compile().army.A.length,3)
});
test('搭乘关系按载具身份保存，重排、恢复、拷贝、改乘和删除不会错绑到同名车',cfg,async()=>{
 const {db,r,ride,q}=await sample();
 ride(2,0);ride(3,1);
 changeGun(q().rides.byRider.get(2),0,-1);
 const original=backup([stamp(db,r)]);
 const saved=refreshCosts(db,restoreBindings(db,decode(original)[0]));
 assert.equal(inspect(db,saved).rides.byIndex.get(0).used,2);
 const [a,b,p1,p2]=saved.units;
 const acopy=forgetRide(structuredClone(a)),pcopy=forgetRide(structuredClone(p1));
 assert.ok(!acopy.vehicleKey&&!pcopy.ride);
 saved.units=[p2,b,p1,a];reconcileRides(db,saved);
 const after=inspect(db,saved).rides;
 assert.equal(after.byRider.get(2).vehicle.u,a);assert.equal(after.byRider.get(2).used,2);
 assert.equal(after.byRider.get(0).vehicle.u,b);
 saved.units.pop();reconcileRides(db,saved);
 assert.ok(!p1.ride);assert.equal(p2.ride.vehicle,b.vehicleKey);
 ride(2,1);assert.ok(!r.units[2].ride.selected);assert.equal(q().rides.byIndex.get(0).used,0);
 assert.throws(()=>ride(0,0),/选择/);assert.throws(()=>ride(2,3),/选择/);
 const again=decode(original)[0];again.units[1].vehicleKey=again.units[0].vehicleKey;
 assert.throws(()=>decode(backup([again])),/重复/);
 again.units[1].vehicleKey='different';again.units[2].ride.selected[0][1]=-1;
 assert.throws(()=>decode(backup([again])))
});
test('完整联合小队一起上车，不能向组合转移角色属性，普通运输车只记搭乘',cfg,async()=>{
 const {r,members,q,compile,ride}=await sample([boat,'Land-Raider','Intercessor-Squad','Captain']);
 members[2].role='护卫';members[3].role='领导';r.units[2].members.push(r.units.pop().members[0]);
 ride(2,0);assert.equal(q().rides.list[0].taken,6);assert.equal(q().rides.list[0].used,6);
 const {army}=compile(),extra=army.A[3];assert.equal(army.A.length,4);
 assert.equal(extra.character,false);assert.equal(army.A[2].character,true);
 assert.equal(extra.weapons.filter(w=>w.deck).reduce((s,w)=>s+w.n,0),6);
 assert.ok(extra.weapons.every(w=>!w.hero));assert.ok(!extra.leader);
 ride(2,1);assert.equal(q().rides.list[1].taken,6);
 assert.equal(q().rides.list[1].used,0);assert.equal(compile().army.A.length,3)
});
test('所有随包运输单位均有入口，只有火力平台生成射击孔，禁搭关键词给出提示',cfg,async()=>{
 const {db,r,add,q,ride,compile}=await sample(['Rhino',gunner]);
 ride(1,0);assert.match(q().rides.list[0].notes.join(','),/GRAVIS/);
 assert.equal(compile().army.A.length,3);
 const all=[...db.card.values()].filter(c=>c.keywords.includes('TRANSPORT')||c.keywords.includes('DEDICATED TRANSPORT')||deckSize(c));
 assert.equal(all.length,81);assert.equal(all.filter(c=>deckSize(c)).length,35);
 r.units=[];for(const c of all)if(db.all.some(e=>e.cardId===c.id))r.units.push({members:[createMember(db,db.all.find(e=>e.cardId===c.id))]});
 const list=q().rides.list;assert.equal(list.length,all.length);
 for(const v of list)assert.equal(v.deck,deckSize(v.card));
 assert.ok(!list.some(v=>v.used));
});
test('移除强化所要求的武器只记编军提示，仍按已选装备进入矩阵',cfg,async()=>{
 const {r,q,step,members,compile}=await sample(['Kahl']);
 r.faction='沃坦联盟';r.det=['Needgaârd Oathband'];
 const e=q().upgrades.available.find(v=>v.spec?.weapon);
 members[0].upgrades.push({name:e.name,points:e.points,detId:e.detId});
 const cost=q().total;
 step(0,'autochpatterncombibolter','minus');
 assert.ok(q().upgrades.issues.some(s=>s.includes('须装备')));
 assert.equal(q().total,cost);
 assert.equal(compile().army.A[0].weapons.filter(w=>w.r).length,0);
 step(0,'autochpatterncombibolter');assert.equal(q().upgrades.equipmentAdvice.size,0)
});
