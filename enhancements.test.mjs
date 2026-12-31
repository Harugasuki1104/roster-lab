// Run the full checks against the same pinned archive used to package the offline app.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
import {installRules} from './app/registry.mjs';
import {catalog,createMember} from './app/catalog.mjs';
import {empty,inspect,fromText,toText} from './app/roster.mjs';
import {backup,decode} from './app/library.mjs';
import {compileSide} from './app/match.mjs';
import {compileWeapons} from './app/weapon.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {armament,chooseMelee} from './app/armament.mjs';
import {choicesFor,conditionText,addEnhancement,removeEnhancement,checkTarget} from './app/upgrades.mjs';
import {enhancementInfo,sameEnhancement,chosenTitles,readDetachments} from './app/enhancement-info.mjs';
import {enhancementText,legacyGrants} from './app/enhancement-text.mjs';
import {unpackSource} from './app/online-source.mjs';
import {bundledSource} from './app/source-index.mjs';
import {convertSource} from './app/source-convert.mjs';
import {parsePack} from './app/pack-schema.mjs';

const cn=/[\u3400-\u9fff]/;
const primary=b=>b.weapons.filter(w=>!w.r&&!w.extraAttack);
const copies=ws=>ws.reduce((n,w)=>n+w.n,0);
const stat=w=>[w.r,w.a,w.bs,w.s,w.ap,w.d];
const real=process.env.ROSTERLAB_EMBED;
const integration=(name,fn)=>test(name,{skip:!real},fn);
let db,pack;
if(real){
 ({pack}=await snapshotForTests());
 installRules(pack);db=catalog(pack)
}
function member(r,en,role=''){
 const entry=db.units(r.faction,r.det).find(u=>u.en===en);
 assert.ok(entry,'no '+en);
 const m=createMember(db,entry);m.role=role;return m
}
function form(f,en,dets){
 const r=empty('强化验证',f);
 r.det=dets;r.mission=db.detachments(f).find(d=>r.det.includes(d.name))?.missions[0]||'';
 const m=member(r,en);m.warlord=true;r.units=[{members:[m]}];
 return {r,m}
}
function take(r,m,title){
 const {upgrades:a}=inspect(db,r);
 const i=a.available.findIndex(e=>e.title===title);
 assert.notEqual(i,-1,title);
 addEnhancement(a,r.units[0],m,i)
}
function run(r){
 const built=compileSide(db,r,'A');assert.deepEqual(built.errors,[]);
 return built.units[0]
}

test('reference summaries are present and old caches cannot resurrect retired weapons in newer data',()=>{
 assert.equal(Object.keys(enhancementText).length,816);
 assert.equal(Object.keys(legacyGrants).length,8);
 for(const [id,[zh,desc]] of Object.entries(enhancementText)){
  assert.ok(cn.test(zh)||zh==='TL-4ø9',id);
  assert.ok(cn.test(desc)&&desc.length>=7,id)
 }
 const d={id:'dark-angels/det-assault-brethren',name:'突击兄弟会'};
 const old={name:'帝国之剑',en:"Imperium's Sword",points:30};
 const e=enhancementInfo(d,old);
 assert.equal(e.granted.length,1);
 assert.equal(e.granted[0].A,'6');
 assert.ok(sameEnhancement({...old,...e,detId:d.id},{name:'Imperium’s Sword'}));
 assert.ok(!sameEnhancement({...old,...e,detId:d.id},{name:'帝国之剑',detId:'different'}));
 const fresh=enhancementInfo(d,{...old,ruleStamp:'new-version'});
 assert.equal(fresh.current,false);
 assert.match(fresh.description,/变更/);
 assert.deepEqual(fresh.granted,[]);
 assert.deepEqual(enhancementInfo(d,{...old,ruleStamp:'new',granted:[{name:'New'}]}).granted,[{name:'New'}])
});

integration('all 816 descriptions & conditions resolve in Chinese and display labels round-trip without conflating detachments',()=>{
 const rows=new Map(pack.points.factions.flatMap(f=>f.detachments.flatMap(choicesFor)).map(e=>[e.ruleId,e]));
 assert.equal(rows.size,816);
 for(const e of rows.values()){
  assert.ok(e.current&&e.spec&&!e.brokenGrant,e.ruleId);
  assert.ok(cn.test(e.detTitle),e.ruleId);
  assert.doesNotMatch(conditionText(e),/[a-z]/i,e.ruleId)
 }
 const eyes=rows.get('crusher-stampede|enhancedsensesupgrade');
 assert.equal(eyes.title,'强化感官');
 assert.match(eyes.description,/BS/);assert.ok(eyes.upgrade);
 assert.ok(sameEnhancement(eyes,{name:'Null Nodules'}));
 const prelude=rows.get('exhibition-of-slaughter|preludeperformer');
 assert.equal(prelude.title,'序曲表演者');assert.match(prelude.description,/侦察 8/);
 assert.ok(sameEnhancement(prelude,{name:'Periapt of Torments'}));
 const amulet=rows.get('spectacle-of-spite|periaptoftorments');
 assert.equal(amulet.title,'苦痛护符');assert.match(amulet.description,/警戒射击/);
 assert.ok(!sameEnhancement(amulet,{name:'Prelude Performer'}));
 for(const f of db.allNames){
  const r=empty('',f);r.det=db.detachments(f).map(d=>d.name);
  assert.deepEqual(readDetachments(db,r,chosenTitles(db,r).join(',')),r.det,f)
 }
 const {r,m}=form('黑暗天使','Chaplain on Bike',['巨石之怒']);
 const q=inspect(db,r),lord=q.upgrades.available.find(e=>e.title==='鸦翼领主');
 const c=db.card.get(m.cardId);
 assert.equal(checkTarget(c,lord,m),'');
 const legacy={...c};delete legacy.wing;
 assert.equal(checkTarget(legacy,lord,m),'');
 assert.match(checkTarget(c,q.upgrades.available.find(e=>e.title==='死翼突袭'),m),/死翼/)
});

integration('old attached roster keeps its supporting characters and pays only once for the sword',()=>{
 const {r,m}=form('黑暗天使','Chaplain on Bike',['巨石之怒','突击兄弟会']);
 m.role='领导';
 const aux=member(r,'Ravenwing Command Squad','辅助');
 r.units[0].members.unshift(member(r,'Outrider Squad','护卫'),aux);
 const cost=inspect(db,r).total,original=run(r);
 assert.equal(copies(primary(original)),7);
 take(r,m,'帝国之剑');
 assert.throws(()=>take(r,aux,'远古神兵'),/已有/);
 const withSword=run(r),sword=primary(withSword).find(w=>w.grantedBy);
 assert.deepEqual(stat(sword),[0,6,2,7,3,3]);
 assert.equal(sword.n,1);
 assert.equal(copies(primary(withSword)),7);
 assert.equal(withSword.primary.length,1);
 assert.equal(withSword.primary[0].member,2);
 assert.ok(!primary(withSword).some(w=>w.name==='牧师权杖'));
 assert.equal(inspect(db,r).total,cost+30);
 const exported=toText(db,r);
 for(const text of [exported,exported.replace('帝国之剑',"Imperium's Sword")]){
  const saved=fromText(db,text);
  assert.equal(inspect(db,saved).total,cost+30);
  assert.deepEqual(stat(primary(run(saved)).find(w=>w.grantedBy)),stat(sword))
 }
 chooseMelee(db,inspect(db,r),m,0,1);
 assert.deepEqual(primary(run(r)).map(w=>w.name),primary(original).map(w=>w.name));
 const json=backup([r]),[saved]=decode(json);
 assert.equal(run(saved).primary[0].index,1);
 assert.equal(inspect(db,saved).total,cost+30);
 const invalid=JSON.parse(json);
 invalid.rosters[0].units[0].members[2].meleeChoices[0].key=7;
 assert.throws(()=>decode(JSON.stringify(invalid)),/近战武器/);
 removeEnhancement(inspect(db,r).upgrades,db.card.get(m.cardId),m,0);
 assert.equal(run(r).primary.length,0);
 assert.equal(inspect(db,r).total,cost);
 take(r,aux,'帝国之剑');
 const support=run(r);
 assert.match(support.primary[0].model,/鸦翼勇士/);
 assert.equal(copies(primary(support)),7);
 assert.equal(copies(primary(support).filter(w=>w.name==='渡鸦之锤')),2);
 assert.equal(copies(primary(support).filter(w=>w.name==='牧师权杖')),1);
 assert.equal(copies(primary(support).filter(w=>w.name==='帝国之剑')),1)
});

integration('extra attacks stay alongside the primary and added guns never displace melee',()=>{
 const cases=[
  ['帝皇禁军','Shield-Captain','帝皇之光',[0,3,2,5,2,2]],
  ['死亡守望','Watch Master','秘密窃取者',[0,6,2,6,3,2]],
  ['帝皇禁军','Shield-Captain','黄金球体',[12,3,2,1,0,1]],
  ['机械修会','Tech-Priest Dominus','TL-4ø9',[24,3,2,11,2,'D3+2']],
  ['欧克蛮人','Warboss','“雷霆之吻”爆射枪',[24,6,4,7,2,2]],
  ['欧克蛮人','Weirdboy','碾压术',[24,3,4,5,1,1]],
  ['欧克蛮人','Weirdboy','爆脑术',[24,2,4,6,3,3]]
 ];
 for(const [f,en,title,stats] of cases){
  const d=db.detachments(f).find(d=>choicesFor(d).some(e=>e.title===title));
  const {r,m}=form(f,en,[d.name]);
  if(en==='Weirdboy'){m.role='辅助';r.units[0].members.unshift(member(r,'Boyz','护卫'))}
  const original=run(r);
  take(r,m,title);
  const built=run(r),grant=built.weapons.filter(w=>w.grantedBy);
  assert.equal(grant.length,1,title);
  const [w]=grant;
  assert.equal(w.n,1);
  assert.deepEqual(stat(w),stats,title);
  assert.equal(copies(primary(built)),copies(primary(original)));
  if(w.r||w.extraAttack)assert.deepEqual(primary(built),primary(original));
  if(title==='帝皇之光')assert.ok(w.extraAttack&&!built.primary.length);
  if(title==='秘密窃取者')assert.equal(built.primary.length,1);
  if(title==='黄金球体')assert.ok(w.vsLight.crit===2&&w.dev&&!w.crit);
  if(title==='碾压术')assert.ok(w.psychic&&w.blast===3&&w.lethal&&w.hazardous);
  if(title==='爆脑术')assert.ok(w.psychic&&w.precision&&w.hazardous);
  if(title.includes('雷霆之吻'))assert.ok(w.vsLight.lethal&&w.rf===6&&!w.lethal);
  assert.equal(built.weapons.filter(z=>z.r).length,original.weapons.filter(z=>z.r).length+Number(!!w.r));
  removeEnhancement(inspect(db,r).upgrades,db.card.get(m.cardId),m,0);
  assert.deepEqual(run(r).weapons,original.weapons)
 }
});

integration('Ancient Weapons changes the champion only, including when the unit also has a Leader',()=>{
 const {r,m}=form('黑暗天使','Chaplain on Bike',['巨石之怒']);
 m.role='领导';
 const aux=member(r,'Ravenwing Command Squad','辅助');
 r.units[0].members.unshift(member(r,'Outrider Squad','护卫'),aux);
 const before=primary(run(r));
 take(r,aux,'远古神兵');
 const after=primary(run(r));
 assert.equal(after.filter(w=>w.ancient).length,1);
 const changed=after.find(w=>w.ancient),base=before.find(w=>w.name===changed.name);
 assert.match(changed.name,/大师级动力武器/);
 assert.equal(changed.s,base.s+2);assert.equal(changed.ap,base.ap+1);
 assert.deepEqual(before.filter(w=>w.name!==changed.name),after.filter(w=>!w.ancient))
});

integration('all regular models choose independently and may change to the same weapon together',()=>{
 const {r,m}=form('吞世者','Goremongers',[]);
 const original=run(r);
 assert.equal(original.primary.length,8);
 chooseMelee(db,inspect(db,r),m,2,1);
 const single=run(r);
 assert.equal(copies(primary(single)),8);
 assert.deepEqual(single.primary.map(row=>row.index),[0,0,1,0,0,0,0,0]);
 assert.equal(copies(primary(single).filter(w=>w.name==='格斗武器')),1);
 chooseMelee(db,inspect(db,r),m,0,1,true);
 const whole=run(r);
 assert.equal(copies(primary(whole).filter(w=>w.name==='格斗武器')),8);
 assert.deepEqual(whole.weapons.filter(w=>w.r),original.weapons.filter(w=>w.r));
 assert.throws(()=>chooseMelee(db,inspect(db,r),m,0,9),/重新选择/)
});

integration('all base kits keep ranged weapons and extra attacks, all eligible weapon grants have exactly one bearer',()=>{
 const seen=new Set(),targets=new Set(),menus=new Set();
 for(const f of db.allNames)for(const u of db.units(f)){
  if(seen.has(u.cardId))continue;
  const c=db.card.get(u.cardId);
  assert.ok(c,u.en);seen.add(u.cardId);
  const m=createMember(db,u),fit=fitMember(db,m);
  assert.ok(fit.plan,u.en);
  const built=armament(db,{fits:new Map([[m,fit]]),upgrades:{held:new Map()}},m),old=compileWeapons(c,m);
  assert.deepEqual(built.errors,[],u.en);
  if(built.menus.length)menus.add(c.id);
  const always=w=>w.r||w.extraAttack;
  assert.deepEqual(built.weapons.filter(always),old.weapons.filter(always),u.en);
  assert.equal(copies(primary(built)),copies(primary(old)),u.en)
 }
 assert.equal(seen.size,1015);assert.equal(menus.size,28);
 for(const f of db.allNames)for(const d of db.detachments(f))for(const e of choicesFor(d)){
  if(!e.granted.length)continue;
  for(const u of db.units(f,[d.name])){
   const c=db.card.get(u.cardId),id=e.ruleId+'@'+c.id;
   if(targets.has(id)||checkTarget(c,e,null,null,[d.name]))continue;
   const m=createMember(db,u),fit=fitMember(db,m);
   if(checkTarget(c,e,m,null,[d.name]))continue;
   targets.add(id);
   const up={name:e.name,detId:e.detId,points:e.points};
   m.upgrades=[up];
   const built=armament(db,{fits:new Map([[m,fit]]),upgrades:{held:new Map([[up,e]])}},m);
   assert.deepEqual(built.errors,[],id);
   const granted=built.weapons.filter(w=>w.grantedBy);
   assert.equal(copies(granted),1,id);
   if(!granted[0].r&&!granted[0].extraAttack)assert.ok(built.menus.length,id)
  }
 }
 assert.equal(targets.size,65)
});

integration('updated weapon stats win over bundled defaults, a missing grant is isolated, other units survive',async()=>{
 const {bundle,info}=await unpackSource(new Uint8Array(readFileSync(real)),bundledSource);
 const sword=bundle.weapons.find(w=>w.id==='imperiums-sword-assault-brethren');
 assert.ok(sword);
 sword.profiles[0].stats.A=7;
 const get=(p,name)=>p.points.factions.flatMap(f=>f.detachments).flatMap(choicesFor).find(e=>e.title===name);
 const converted=()=>parsePack(convertSource(bundle,info));
 const revised=get(converted(),'帝国之剑');
 assert.equal(revised.granted[0].A,'7');
 sword.profiles=[];
 const partial=converted(),broken=get(partial,'帝国之剑');
 assert.equal(partial.cards.length,1015);
 assert.ok(broken.brokenGrant);assert.equal(broken.granted.length,0);
 assert.match(broken.description,/无法结算/);
 const {m}=form('黑暗天使','Chaplain on Bike',['突击兄弟会']);
 assert.match(checkTarget(db.card.get(m.cardId),broken,m),/不完整/);
 assert.equal(get(partial,'帝皇之光').granted[0].A,'3')
});
