import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,createMember,norm} from './app/catalog.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {getKit} from './app/kit-rules.mjs';
import {installRules} from './app/registry.mjs';
import {resolveWeapon} from './app/importer.mjs';
import {compileWeapons} from './app/weapon.mjs';
import {equipmentKey} from './app/equipment-effects.mjs';
import {cardView} from './app/views.mjs';
import {memberTitle,modelTitle,gearTitle,profileTitle,displayMode,traitTitle,abilityTitle,keywordTitle,searchable} from './app/labels-zh.mjs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';

test('Translations preserve custom text, keep English aliases and distinguish cards and models',()=>{
 assert.equal(gearTitle('Flamer'),'喷火器');
 assert.equal(gearTitle('Flamer',{anchor:'Witchseeker-Squad'}),'猎巫喷火器');
 assert.equal(modelTitle('Flamer'),'火妖');
 assert.equal(memberTitle({cardId:'x',name:'Hammerhead Gunship'}),'锤头鲨炮艇');
 assert.equal(memberTitle({cardId:'x',name:'我的 Hammerhead'}),'我的 Hammerhead');
 assert.equal(profileTitle('Ion cannon - Overcharge'),'离子炮 · 过载');
 assert.equal(displayMode('Ion cannon - Overcharge'),'过载 / Overcharge');
 assert.equal(traitTitle('SUSTAINED HITS D3'),'连击 D3');
 assert.equal(abilityTitle('Feel No Pain 5+'),'不怕疼 5+');
 assert.equal(keywordTitle('VEHICLE'),'载具');
 for(const x of ['My own equipment','unknown - variant','constructor','toString']){
  assert.equal(gearTitle(x),x);
  assert.equal(modelTitle(x),x)
 }
 for(const key of ['gun drone','MV15 Gun Drone','Shield Drone','Recon Drone','Missile Drone','Guardian Drone','Combat Shield'])
  assert.equal(equipmentKey(gearTitle(key)),norm(key));
});

test('Pinned data: every profile, role and equipment label has a Chinese caption and maps to its own card',
 {skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'},async()=>{
 const {pack}=await snapshotForTests();
 installRules(pack);
 const original=JSON.stringify(pack),db=catalog(pack),zh=/[\u3400-\u9fff]/;
 assert.ok(db.localize);
 for(const u of db.all){
  assert.match(u.label,zh,u.en);
  for(const name of [u.label,u.en])assert.ok(norm(searchable(u)).includes(norm(name)));
 }
 let profiles=0,items=0,tagCount=0;
 for(const c of db.cards){
  const entry=db.all.find(u=>u.cardId===c.id&&u.fid===c.faction)||db.all.find(u=>u.cardId===c.id);
  const m=createMember(db,entry),kit=getKit(db,m);
  assert.deepEqual(fitMember(db,m).errors,[],c.id);
  const html=cardView(db,entry,c.id);
  assert.doesNotMatch(html,/undefined|\[object Object\]/,c.id);
  for(const p of [...c.composition,...c.profiles])assert.match(modelTitle(p.name),zh,p.name);
  for(const x of c.keywords)assert.match(keywordTitle(x),zh,x);
  for(const x of [...c.core,...c.rules])assert.match(abilityTitle(x,c),zh,x);
  for(const g of m.gear){assert.ok(!g.unknown,c.id+' '+g.name);assert.match(g.name,zh,c.id)}
  for(const g of kit.index.values()){
   items++;
   assert.match(g.name,zh,c.id+' '+g.en);
   const r=resolveWeapon(c,g.name,db.aliases);
   assert.deepEqual(r.indices,g.indices,c.id+' '+g.name);
   if(!g.indices.length)assert.equal(r.note,'非攻击装备',c.id)
  }
  for(const w of c.weapons){
   profiles++;
   assert.match(gearTitle(w.name.split(/\s+[-–—]\s+/)[0],c),zh,w.name);
   if(displayMode(w.name))assert.match(displayMode(w.name),zh,w.name);
   for(const x of w.traits){assert.match(traitTitle(x),zh,x);tagCount++}
  }
  // Changing display language must not add, drop or duplicate a weapon.
  const translated=compileWeapons(c,m).weapons;
  const english=structuredClone(m);
  for(const g of english.gear)g.name=[...kit.index.values()].find(q=>q.name===g.name)?.en||g.name;
  const summary=ws=>ws.map(w=>[w.en,w.index,w.carrier,w.n,w.a,w.s,w.ap,w.d,w.vsLight]);
  assert.deepEqual(summary(translated),summary(compileWeapons(c,english).weapons),c.id)
 }
 assert.deepEqual([db.cards.length,profiles,items,tagCount],[1015,4857,4620,5616]);
 const id='space-marines/Captain-Titus',c=db.card.get(id);
 assert.ok(c.weapons.some(w=>w.traits.includes('Anti-Non-Monster/Vehicle 2+')));
 const old=structuredClone(c);
 for(const w of old.weapons)w.traits=w.traits.map(t=>t.replace('Non-Monster/Vehicle','undefined'));
 const legacy=catalog({...pack,cards:pack.cards.map(v=>v.id===id?old:v)});
 assert.ok(legacy.card.get(id).weapons.some(w=>w.traits.includes('Anti-Non-Monster/Vehicle 2+')));
 assert.ok(old.weapons.some(w=>w.traits.includes('Anti-undefined 2+')));
 assert.equal(JSON.stringify(pack),original);
 assert.equal(db.resolve('帝皇禁军','阿拉鲁斯终结者').en,'Allarus Custodians');
 assert.equal(db.resolve('钛帝国','锤头鲨炮艇').en,'Hammerhead Gunship')
});
