import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parsePack} from './app/pack-schema.mjs';
import {installRules} from './app/registry.mjs';
import {catalog} from './app/catalog.mjs';
import {makeSamples,changePack,eventPanel} from './app/packs.mjs';
import {inspect,fromText,toText} from './app/roster.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {resetPlan,cohorts,applyChange,editsFor,resized,writePlan} from './app/kit-edit.mjs';
import {addMissing} from './app/tournament.mjs';
import {renderMatch} from './app/match.mjs';
import {backup,decode} from './app/library.mjs';
import {portablePage} from './app/backup-view.mjs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const starter=JSON.parse(read('demo.json'));
const p=parsePack(starter,true);
installRules(p);
const db=catalog(p),samples=makeSamples(p,db);
const program=['standard','rules','engine'].map(n=>read('app/matrix-'+n+'.js')).join('\n');
const math=new Function('army',program+'\nreturn {units,defaults,calculate}');
test('Five distinct examples, one per faction, automatically matched after a text round trip',()=>{
 assert.deepEqual(db.allNames,starter.factions.map(x=>x.name));assert.equal(samples.length,5);
 for(const s of samples){
  const q=inspect(db,s);assert.equal(q.alerts,0);assert.equal(q.total,500);
  const r=fromText(db,toText(db,s)),q2=inspect(db,r);
  assert.equal(q2.alerts,0);assert.equal(q2.total,q.total);
  assert.deepEqual(r.units.map(x=>x.members[0].cardId),s.units.map(x=>x.members[0].cardId))
 }
 assert.equal(new Set(eventPanel().match(/https:\/\/listhammer.info\/list\/[a-f0-9]{18}/g)).size,5)
});
test('Restoring deleted demos preserves user edits',()=>{
 const list=decode(backup(samples.slice(1)));list[0].name='编辑过';
 assert.equal(addMissing(list,makeSamples(p,db)),1);assert.equal(list[0].name,'编辑过');
 assert.equal(addMissing(list,makeSamples(p,db)),0)
});
test('One replacement per five models, cost and resizing',()=>{
 const r=structuredClone(samples[0]),m=r.units[1].members[0],small=resetPlan(db,m);
 const first=x=>editsFor(x,cohorts(x)[0])[0];
 assert.equal(first(small).max,1);
 assert.equal(applyChange(small,first(small),2),null);
 const ten=resized(small,[10]),edited=applyChange(ten,first(ten),2);
 assert.equal(first(ten).max,2);writePlan(db,m,edited);
 assert.equal(m.gear.find(x=>x.name==='破风枪').count,2);
 assert.equal(inspect(db,r).total,636);
 assert.ok(fitMember(db,m).ok);writePlan(db,m,resized(edited,[5]));
 assert.equal(m.gear.find(x=>x.name==='破风枪').count,1);
 assert.equal(inspect(db,r).total,508);assert.equal(inspect(db,fromText(db,toText(db,r))).alerts,0)
});
test('Leadership, support and bodyguard roles use actual card relationships',()=>{
 const r=samples[0],a=r.units.map(g=>g.members[0]),f=inspect(db,r).formation;
 assert.deepEqual(f.errors([a[0],a[1]],['领导','护卫']),[]);
 assert.ok(f.errors([a[0],a[2]],['领导','护卫']).length);
 assert.ok(f.errors([a[0],a[1]],['辅助','护卫']).length)
});
test('Repeated validation rejects unsafe pack fields, executable links and invalid profile / kit references',()=>{
 const trial=fn=>{const x=structuredClone(starter);x.id='fixture';fn(x);assert.throws(()=>parsePack(x))};
 trial(x=>x.factions[0].units[0].t=0);
 trial(x=>x.factions[0].units[0].weapons[0].a='999D6');
 trial(x=>x.factions[0].sample.units.push('missing'));
 trial(x=>x.factions[1].units[0].name='<svg onload=x>');
 trial(x=>x.factions[0].units[1].weapons[1].replaces='no');
 trial(x=>x.constructor='constructor');
 trial(x=>x.factions[0].units.push(x.factions[0].units[0]));
 const expanded={...structuredClone(p),id:'fixture',format:'rosterlab:pack:1'};
 expanded.cards[0].url='javascript:alert(1)';assert.throws(()=>parsePack(expanded),/HTTPS/);
 expanded.cards[0].url='https://example.org/cards';assert.equal(parsePack(expanded).cards.length,20);
 assert.throws(()=>parsePack(starter),/starter/);
 assert.throws(()=>parsePack(JSON.parse('{"__proto__":{}}')),/保留字段/)
});
test('Failed pack import cannot replace the active card rules',async()=>{
 const file={size:140,text:async()=>JSON.stringify({...starter,id:'trial',factions:[starter.factions[1]]})};
 await assert.rejects(changePack('import',file,{current:p},()=>{throw Error('failure')}),/failure/);
 const fresh=catalog(p),m=makeSamples(p,fresh)[0].units[1].members[0],plan=resetPlan(fresh,m);
 assert.equal(editsFor(plan,cohorts(plan)[0])[0].max,1);
 await assert.rejects(changePack('import',{size:14*1024*1024},{},()=>{}),/12 MiB/)
});
test('Portable page embeds its own pack and escapes markup in user data',()=>{
 const r=structuredClone(samples[0]);r.name='</script><img src=x>';
 const page=portablePage('<script>/*SEED*/</script><script>/*SCRIPT*/</script>','trusted()',[r],starter);
 const seed=JSON.parse(page.match(/^<script>(.*?)<\/script>/s)[1]);
 assert.equal(seed.portable.pack.title,starter.title);assert.equal(page.includes('<img'),false);
 assert.equal(decode(JSON.stringify(seed.portable.data))[0].name,r.name)
});
test('All ten matchups, two directions, four phases, with and without modifiers',()=>{
 let n=0;
 const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y);
 for(const [i,a]of samples.entries())for(const b of samples.slice(i+1)){
  const {errors,army}=renderMatch(db,[a,b],'');assert.deepEqual(errors,[]);
  const {units,defaults,calculate}=math(army);
  for(const dir of ['A','B'])for(const source of army[dir])for(const target of army[dir==='A'?'B':'A']){
   for(const phase of ['shoot','fight','snap','both'])for(const opts of [{},{dist:9,cover:true,atkCP:true,defCP:true,charge:true}]){
    const hit=calculate(units[source.id],units[target.id],{...defaults,dir,phase,...opts},true);
    close(hit.mass,1);close(hit.hit.reduce((s,v)=>s+v,0),1);
    close(hit.hit.reduce((s,v,k)=>s+k*v,0),hit.dmg);close(hit.hit.at(-1),hit.wipe);
    assert.ok(hit.kills>=-1e-8&&hit.kills<=target.count+1e-8);
    for(const key of ['dmg','kills','wipe'])close(hit.totals.reduce((s,v)=>s+v[key],0),hit[key]);n++
   }
  }
 }
 assert.equal(n,2560)
});
