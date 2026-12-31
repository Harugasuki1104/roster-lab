// Default tests are offline. Pass the unmodified public archive outside the
// repository in ROSTERLAB_ARCHIVE to enable the complete integration checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bundledSource} from './app/source-index.mjs';
import {planReview} from './app/source-review.mjs';
import {unpackSource,downloadSource,decodeSource,release} from './app/online-source.mjs';
import {convertSource} from './app/source-convert.mjs';
import {parsePack} from './app/pack-schema.mjs';
import {makeSamples} from './app/packs.mjs';
import {catalog,createMember} from './app/catalog.mjs';
import {installRules} from './app/registry.mjs';
import {inspect,price,empty} from './app/roster.mjs';
import {compileSide} from './app/match.mjs';
import {compileWeapons} from './app/weapon.mjs';
import {armament} from './app/armament.mjs';
import {getKit,defaultsFor,validatePlan} from './app/kit-rules.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {cohorts,editsFor,applyChange,writePlan} from './app/kit-edit.mjs';
import {formationContext} from './app/formation.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('HTML and Android share the fallback archive, with no general WebView network access',()=>{
 const host=read('android/MainActivity.java')+read('android/Downloads.java'),manifest=read('android/AndroidManifest.xml');
 assert.ok(host.includes('"'+release.url+'"'));
 assert.ok(host.includes('SOURCE_BYTES = '+release.bytes+';'));
 assert.ok(host.includes('setBlockNetworkLoads(true)')&&host.includes('setInstanceFollowRedirects(false)'));
 assert.ok(host.includes('setAllowFileAccess(false)')&&host.includes('setAllowContentAccess(false)'));
 assert.equal((manifest.match(/uses-permission/g)||[]).length,1);
 assert.ok(manifest.includes('"android.permission.INTERNET"'));
 assert.ok(manifest.includes('android:usesCleartextTraffic="false"'));
 assert.equal(new URL(release.url).origin,'https://files.pythonhosted.org')
});
test('one fixed GET, no credentials, referrer, redirects or request body',async()=>{
 const controller=new AbortController(),log=[];
 const stream=()=>new ReadableStream({start(c){
  c.enqueue(new Uint8Array(12));c.enqueue(new Uint8Array(release.bytes-12));c.close()
 }});
 const bytes=await downloadSource(controller.signal,(s,n)=>log.push(n),async(url,init)=>{
  assert.equal(url,release.url);
  assert.deepEqual(init,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal});
  return new Response(stream())
 });
 assert.equal(bytes.length,release.bytes);
 assert.ok(log.length>=3&&log.at(-1)===72);
 await assert.rejects(decodeSource(bytes),/SHA-256/);
 controller.abort();
 await assert.rejects(downloadSource(controller.signal,undefined,()=>assert.fail('must not connect')),{name:'AbortError'})
});
test('reject bad status, wrong length, truncated data and excess input',async()=>{
 const read=reply=>downloadSource(undefined,undefined,async()=>reply);
 await assert.rejects(read(new Response('denied',{status:403})),/403/);
 await assert.rejects(read(new Response('x',{headers:{'Content-Length':'1'}})),/大小/);
 await assert.rejects(read(new Response('x')),/不完整/);
 await assert.rejects(read(new Response(new Uint8Array(release.bytes+1))),/中断|长度/);
 await assert.rejects(decodeSource(new Uint8Array(128)),/原版/);
 await assert.rejects(downloadSource(undefined,undefined,()=>Promise.reject(Error('no network'))),/PyPI/)
});
for(const [variable,info] of [['ROSTERLAB_ARCHIVE',release],['ROSTERLAB_EMBED',bundledSource]]){
const file=process.env[variable];
test(info.version+' pinned package, structured conversion, roster editor and matrix',{skip:(!file||file==='--fetch')&&'Set '+variable+' to a local archive'},async t=>{
 const bytes=new Uint8Array(readFileSync(file));
 const {bundle:src}=await unpackSource(bytes,info);
 const review=await planReview(src,info);
 const pack=parsePack(convertSource(src,info,review)),db=catalog(pack);
 await t.test('unarmed omitted records do not invalidate the catalog, missing live weapons do',()=>{
  const skipped={id:'test-skipped',faction_id:'orks',is_legend:true};
  const appended={...src,units:[...src.units,skipped]};
  assert.equal(convertSource(appended,info,review).cards.length,pack.cards.length);
  const live=src.units.find(u=>u.id==='allarus-custodians');
  const altered=weapons=>({...src,units:src.units.map(u=>u===live?{...u,weapon_ids:weapons}:u)});
  assert.throws(()=>convertSource(altered(undefined),info,review),/缺少武器列表/);
  assert.throws(()=>convertSource(altered(['not-a-weapon']),info,review),/找不到武器/);
  const original=src.units.find(v=>v.id==='spore-mines');
  const next={...src,units:src.units.map(u=>u===original?{...u,weapon_ids:undefined,ability_ids:null}:u),
   weapons:[...src.weapons,{id:'gear-unused',faction_id:'orks'}],
   unit_compositions:src.unit_compositions.map(c=>c.unit_id==='spore-mines'?{...c,loadout:{...c.loadout,uniform:null,templates:undefined}}:c)};
  assert.equal(parsePack(convertSource(next,info,review)).cards.length,pack.cards.length);
  const weapon=live.weapon_ids[0];
  const invalid={...src,weapons:src.weapons.map(w=>w.id===weapon?{...w,profiles:w.profiles.map(p=>({...p,stats:{...p.stats,D:undefined}}))}:w)};
  assert.throws(()=>convertSource(invalid,info,review),e=>e.message.includes(weapon)&&e.message.includes('/ D'));
  const noProfile={...src,units:src.units.map(u=>u===live?{...u,profiles:[]}:u)};
  assert.throws(()=>convertSource(noProfile,info,review),/allarus-custodians.*profiles/);
  if(info===bundledSource){
   assert.equal(review.size,36);
   assert.equal(src.units.find(u=>u.id==='mekboy-workshop').weapon_ids,undefined);
   assert.equal(pack.cards.reduce((n,c)=>n+c.weapons.length,0),4857)
  }
 });
 installRules(pack);
 const card=(id,fid='space-marines')=>db.byId.get(fid+':'+fid+'/'+id);
 const member=(...args)=>createMember(db,card(...args));
 await t.test('coverage, provenance and isolation',()=>{
  assert.equal(pack.cards.length,1015);
  assert.equal(pack.points.factions.length,30);
  assert.equal(db.allNames.length,36);
  assert.equal(pack.points.date,release.date);
  assert.ok(!pack.events&&!pack.abilities&&!pack.units&&!pack.stratagems);
  assert.ok(pack.cards.every(c=>!c.effects&&!c.legendary&&!c.external_refs));
  assert.equal(new Set(pack.cards.map(c=>c.id)).size,pack.cards.length);
  assert.ok(db.all.every(e=>db.card.has(e.cardId)));
  const groups=makeSamples(pack,db);
  assert.equal(groups.length,5);
  for(const r of groups){
   assert.deepEqual(inspect(db,r).issues,[],r.name);
   assert.deepEqual(compileSide(db,r,'A').errors,[],r.name)
  }
 });
 await t.test('chapter boundaries, native and allied costs, support slots',()=>{
  assert.ok(db.detachments('火蜥蜴').some(d=>d.name==='铸造之父的探寻者'));
  assert.ok(!db.detachments('火蜥蜴').some(d=>d.name==='陶钢哨兵'));
  assert.ok(db.detachments('帝国之拳').some(d=>d.name==='陶钢哨兵'));
  const local=card('repulsor-executioner');
  assert.deepEqual(card('repulsor-executioner','dark-angels').costs,local.costs);
  assert.equal(db.allies('帝皇禁军').some(e=>e.ally.route==='agents'),true);
  assert.equal(db.allies('帝皇禁军').some(e=>e.ally.route==='knights'),true);
  const r=empty('QA','星际战士'),roles=['领导','辅助','护卫'];
  const ms=['captain-in-terminator-armour','ancient-in-terminator-armour','terminator-assault-squad'].map((k,i)=>({...member(k),role:roles[i]}));
  r.units=[{members:ms}];
  assert.deepEqual(formationContext(db,r).errors(ms),[])
 });
 await t.test('physical equipment, modes, caps, squad-wide changes and optional standard',()=>{
  const storm=member('storm-speeder-hammerstrike');
  assert.equal(storm.gear.find(g=>g.name==='穿甲风暴雷').count,2);
  assert.equal(compileWeapons(db.card.get(storm.cardId),storm).weapons.reduce((n,w)=>n+(w.r?w.a*w.n:0),0),7);
  const all=fitMember(db,member('allarus-custodians','adeptus-custodes')).plan;
  const edits=editsFor(all,cohorts(all)[0]);
  assert.ok(edits.some(e=>e.whole&&e.more.includes('castellanaxe')));
  assert.ok(edits.some(e=>!e.whole&&e.max===1&&e.more.includes('vexilla')));
  const scout=fitMember(db,member('scout-squad')).plan;
  for(const counts of [scout.kit.sizes[0],scout.kit.sizes.at(-1)]){
   const p=defaultsFor(scout.kit,counts),group=cohorts(p).find(g=>g.targets.length>1);
   const option=editsFor(p,group).find(e=>e.more.includes('missilelauncher'));
   assert.equal(option.max,Math.floor(counts.reduce((x,n)=>x+n,0)/5))
  }
  const plasma=member('assault-intercessors-with-jump-packs');
  const p=db.card.get(plasma.cardId);
  assert.ok(p.weapons.some(w=>/plasma pistol - supercharge/i.test(w.name)));
  assert.ok(!p.weapons.some(w=>/plasma pistol - plasma pistol/i.test(w.name)));
  const base=fitMember(db,plasma).plan;
  const swap=editsFor(base,cohorts(base)[0]).find(e=>e.more.includes('plasmapistol'));
  writePlan(db,plasma,applyChange(base,swap));
  const options=compileWeapons(p,plasma).weapons;
  assert.ok(options.some(w=>w.overcharge)&&options.some(w=>w.alternate));
  assert.ok(db.card.get(member('judiciar').cardId).invulnerableNotes.some(t=>/melee/.test(t)));
  assert.ok(db.card.get(member('knight-paladin','imperial-knights').cardId).invulnerableNotes.some(t=>/ranged/.test(t)));
  const sk=k=>db.card.get(member(k,'adeptus-custodes').cardId).invulnerable;
  assert.deepEqual(sk('caladius-grav-tank'),sk('caladius-annihilator-grav-tank'))
 });
 await t.test('every distinct card and size, then every offered first change at both extremes',()=>{
  const seen=new Set();let sizes=0,edits=0;
  for(const e of db.all){
   if(seen.has(e.cardId))continue;
   seen.add(e.cardId);
   const m=createMember(db,e),c=db.card.get(e.cardId),kit=getKit(db,m);
   assert.ok(fitMember(db,m).ok,e.cardId);
   const verify=(plan,note)=>{
    const other=structuredClone(m);
    writePlan(db,other,plan);
    const result=fitMember(db,other);
    assert.ok(result.ok,c.id+' '+note+' '+result.errors.join(','));
    const prior=compileWeapons(c,other);
    assert.deepEqual(prior.errors,[],c.id+' '+note);
    const allocated=armament(db,{fits:new Map([[other,result]]),upgrades:{held:new Map()}},other);
    assert.deepEqual(allocated.errors,[],c.id+' '+note);
    const always=w=>w.r||w.extraAttack;
    assert.deepEqual(allocated.weapons.filter(always),prior.weapons.filter(always),c.id+' '+note);
    const selected=allocated.weapons.filter(w=>!always(w)&&!w.overcharge).reduce((n,w)=>n+w.n,0);
    assert.ok(selected<=result.plan.slots.length,c.id+' '+note);
    return result.plan
   };
   for(const counts of kit.sizes){
    const base=defaultsFor(kit,counts);
    assert.equal(validatePlan(kit,counts,base.slots,base.vs),null,c.id);
    assert.ok(price(e,counts.reduce((a,b)=>a+b,0)),e.id);
    const p=verify(base,counts.join('/'));
    sizes++;
    if(counts!==kit.sizes[0]&&counts!==kit.sizes.at(-1))continue;
    for(const group of cohorts(p))for(const edit of editsFor(p,group)){
     verify(applyChange(p,edit,edit.max),edit.label);edits++
    }
   }
  }
  assert.equal(seen.size,pack.cards.length);
  assert.ok(sizes>=seen.size&&edits>0);
  t.diagnostic(sizes+' compositions, '+edits+' edits')
 })
});
}
