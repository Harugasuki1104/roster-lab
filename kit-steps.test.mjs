import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
import {catalog,createMember} from './app/catalog.mjs';
import {installRules} from './app/registry.mjs';
import {getKit,defaultsFor,validatePlan} from './app/kit-rules.mjs';
import {compileSide} from './app/match.mjs';
import {empty,inspect,fromText,toText} from './app/roster.mjs';
import {refreshCosts,stamp,restoreBindings} from './app/snapshot.mjs';
import {backup,decode} from './app/library.mjs';
import {equipmentSteps,stepFor,adjustItem,resizeLoose} from './app/kit-steps.mjs';
import {applyChange,writePlan} from './app/kit-edit.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {compactKit} from './app/kit-compact.mjs';

const cfg={skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'};
let memo;
async function sample(){
 if(!memo)memo=snapshotForTests().then(({pack})=>{installRules(pack);return catalog(pack)});
 const db=await memo;
 const entry=key=>db.all.find(x=>x.cardId.endsWith('/'+key));
 return {db,entry,kit:key=>getKit(db,entry(key))}
}
function row(p,key,role=0){return equipmentSteps(p).groups.find(g=>g.role===role).rows.find(r=>r.key===key)}
function put(db,m,key,dir='plus',role=0){
 const f=fitMember(db,m),p=f.plan||f.loose;
 adjustItem(db,m,row(p,key,role)[dir]);
 const next=fitMember(db,m);
 return next.plan||next.loose
}
test('剑之兄弟会自由加减，链锯剑、手枪、雷霆锤、闪电爪互不自动替换，超额不锁定',cfg,async()=>{
 const {db,entry,kit}=await sample(),k=kit('Sword-Brethren-Squad');
 for(const [n]of k.sizes){
  const cap=Math.floor(n/4),m=createMember(db,k.entry);
  writePlan(db,m,defaultsFor(k,[n]));
  let p=fitMember(db,m).plan;
  assert.deepEqual(equipmentSteps(p).groups[0].rows.slice(0,3).map(r=>r.key),['heavyboltpistol','chainsword','mastercraftedpowerweapon']);
  assert.equal(row(p,'twinlightningclaws').minus,-1);
  for(let i=0;i<cap;i++){
   put(db,m,'thunderhammer');p=put(db,m,'twinlightningclaws');
   assert.equal(row(p,'heavyboltpistol').count,n-i);
   assert.equal(row(p,'chainsword').count,n-2*i);
   assert.equal(p.loose,true);
   put(db,m,'chainsword','minus');put(db,m,'heavyboltpistol','minus');put(db,m,'chainsword','minus');
   assert.ok(fitMember(db,m).ok);
  }
  p=put(db,m,'thunderhammer');put(db,m,'chainsword','minus');
  assert.match(fitMember(db,m).errors.join(' '),/雷霆锤/);
  put(db,m,'thunderhammer','minus');put(db,m,'chainsword');
  for(let i=0;i<cap;i++)for(const k of ['plasmapistol','handflamer','handflamer']){
   put(db,m,'heavyboltpistol','minus');p=put(db,m,k);
  }
  assert.deepEqual(fitMember(db,m).errors,[]);
  assert.equal(row(p,'handflamer').count,cap*2);
  const html=compactKit(db,m,p);
  assert.match(html,/每 4 人可选 1 件/);
  assert.match(html,/step-weapon/);assert.match(html,/连击/);assert.match(html,/致命一击/);
  assert.doesNotMatch(html,/<details class="step-weapon" [^>]*open|undefined|stepapply/);
 }
});
test('武器超额和空配可以计算、存档、恢复，缺少实际武器绑定仍报错',cfg,async()=>{
 const {db,entry}=await sample(),r=empty('双锤','黑色圣堂'),m=createMember(db,entry('Sword-Brethren-Squad'));
 r.units=[{members:[m]}];
 put(db,m,'thunderhammer');put(db,m,'thunderhammer');
 const q=inspect(db,r);assert.ok(q.lines[0].warnings.length);
 for(const list of [r,refreshCosts(db,restoreBindings(db,decode(backup([stamp(db,r)]))[0])),fromText(db,toText(db,r))]){
  const c=compileSide(db,list,'A');
  assert.deepEqual(c.errors,[]);
  const ws=c.units[0].weapons;
  assert.equal(ws.find(w=>w.en==='Thunder Hammer').n,2);
  assert.equal(ws.find(w=>w.en==='Chainsword').n,4);
  assert.match(c.units[0].loadout,/按所列数量/);
 }
 for(const key of ['chainsword','heavyboltpistol','thunderhammer'])while(m.gear.some(g=>g.name===({chainsword:'链锯剑',heavyboltpistol:'重型爆弹手枪',thunderhammer:'雷霆锤'})[key]))put(db,m,key,'minus');
 assert.deepEqual(m.gear,[]);
 assert.deepEqual(compileSide(db,r,'A').errors,[]);
 assert.deepEqual(compileSide(db,r,'A').units[0].weapons,[]);
 resizeLoose(db,m,fitMember(db,m).kit.sizes[1]);assert.equal(m.models[0].count,5);
 put(db,m,'thunderhammer');assert.equal(m.gear[0].count,1);
 m.gear[0].unknown=true;assert.ok(compileSide(db,r,'A').errors.length)
});
test('士官和普通队员的同名武器可分别加减，共用限额只提示',cfg,async()=>{
 const {db,kit}=await sample(),k=kit('Outrider-Squad');
 for(const n of [2,5]){
  const m=createMember(db,k.entry);writePlan(db,m,defaultsFor(k,[n,1]));
  for(const role of [0,1]){
   put(db,m,'plasmapistol','plus',role);put(db,m,'heavyboltpistol','minus',role);
  }
  const f=fitMember(db,m);
  assert.equal(f.ok,n===5);
  for(const role of [0,1])assert.equal(row(f.plan||f.loose,'plasmapistol',role).count,1)
 }
});
test('逐一检查全库编制的自由加减、原数量和另行提供的合法批量换装',cfg,async t=>{
 const {db}=await sample(),seen=new Set();
 let plans=0,changes=0;
 for(const e of db.all){
  if(seen.has(e.cardId))continue;
  seen.add(e.cardId);
  const kit=getKit(db,e);
  for(const counts of kit.sizes){
   const m=createMember(db,e);writePlan(db,m,defaultsFor(kit,counts));
   const p=fitMember(db,m).plan,ui=equipmentSteps(p);
   const stock=parts=>parts.vs.flatMap(v=>v.items).sort();
   plans++;
   for(const g of ui.groups){
    assert.equal(new Set(g.rows.map(r=>r.key)).size,g.rows.length);
    for(const r of g.rows){
     assert.ok(kit.index.has(r.key),e.cardId+' '+r.key);
     assert.equal(g.items.filter(x=>x===r.key).length,r.count);
     for(const dir of ['plus','minus']){
      if(r[dir]<0)continue;
      const ctrl=stepFor(p,r[dir]);
      assert.equal(ctrl.dir,dir);assert.equal(ctrl.key,r.key);
      assert.equal(ctrl.role,g.role);assert.equal(ctrl.ask,undefined);
      const trial=structuredClone(m),note=[e.cardId,counts,r.key,dir].join(' ');
      adjustItem(db,trial,r[dir]);changes++;
      const f=fitMember(db,trial),z=f.plan||f.loose;
      assert.ok(z,note+' '+f.errors.join(' '));
      const expect=stock(p);
      if(dir==='plus')expect.push(r.key);else expect.splice(expect.indexOf(r.key),1);
      assert.deepEqual(stock(z),expect.sort(),note);
     }
    }
    for(const {actions}of g.groups)for(const a of actions){
     const z=applyChange(p,a,1);assert.ok(z,e.cardId);
     assert.equal(validatePlan(kit,z.counts,z.slots,z.vs),null,e.cardId);
    }
   }
  }
 }
 assert.equal(seen.size,db.cards.length);
 assert.ok(plans>=seen.size&&changes>0);
 t.diagnostic(plans+' plans, '+changes+' choices')
})
