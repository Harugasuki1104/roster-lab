import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultDuel,duelKernel} from './app/duel-engine.mjs';
import {distributionStats} from './app/duel-probability.mjs';
import {chartBody} from './app/duel-chart.mjs';
import {selectEntry,copyGroup,allChoices,joinChoices,joined,withoutMember,gearChange,changeDet,planDuel} from './app/duel-side.mjs';
import {catalog} from './app/catalog.mjs';
import {compilePair,compileSide} from './app/match.mjs';
import {makeSamples} from './app/packs.mjs';
import {installRules} from './app/registry.mjs';
import {fitMember} from './app/kit-fit.mjs';
import {cohorts,editsFor} from './app/kit-edit.mjs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const api=read('build.py').match(/api='if\(duel\)return (\{[^\n]+\});'/)[1];
const mount=new Function('army','window','document','duel',['standard','rules','engine'].map(k=>read('app/matrix-'+k+'.js')).join('\n')+'\nreturn '+api);
const close=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-9,x+' != '+y);
const weapon={name:'demo',n:1,r:0,bs:4,s:4,a:1,ap:0,d:1};
function unit(side,options={}){
 return {side,id:side+'1',long:'example',t:4,models:[[1,8,4,0,0,0,0,0]],weapons:[weapon],anchors:[],tags:[],upgrade:[],det:[],modelKeys:['regular'],...options}
}
function duel(state={},guns=[weapon],target={},a={}){
 const army={A:[unit('A',{weapons:guns,...a})],B:[unit('B',target)]};
 return duelKernel(mount,army,{...defaultDuel(),phase:'fight',...state}).run()
}
const mean=a=>distributionStats(a,0).mean;
test('independent one-die probabilities, full wound and kill histograms',()=>{
 const {hist,exact}=duel({},[weapon],{models:[[1,1,4,0,0,0,0,0]]});
 for(const [key,v]of Object.entries({damage:1/8,kills:1/8,hits:1/2,wounds:1/4,saves:1/8})){
  close(hist[key][0],1-v);close(hist[key][1],v);close(mean(hist[key]),v)
 }
 close(exact.wipe,1/8);close(exact.kills,mean(hist.kills));close(exact.dmg,mean(hist.damage));
 const dist=distributionStats([.1,.3,.6],1);
 close(dist.lte,.4);close(dist.eq,.3);close(dist.gte,.9);
 assert.throws(()=>distributionStats([.1,.1],1),/概率/);
 assert.match(chartBody({hist},'damage',1),/12.5%/)
});
test('command rerolls cross weapon boundaries exactly once and reset across stages',()=>{
 for(const cpChoice of ['hit','wound'])for(const defCP of [true,false]){
  const o={defCP,atkCP:true,cpChoice};
  const {hist:a}=duel(o,[weapon,weapon]),{hist:b}=duel(o,[{...weapon,a:2}]);
  for(const k in a)for(const [i,p]of a[k].entries())close(p,b[k][i]);
  close(mean(a.wounds),mean(a.saves)+mean(a.damage));
  const {hist:c}=duel({...o,phase:'both'},[weapon,{...weapon,r:12}]);
  const {hist:d}=duel(o);
  for(const k in c)close(mean(c[k]),mean(d[k])*2);
  close(mean(c.damage),defCP?3/16:3/8)
 }
});
test('reroll faces, strength, Anti, cover, Torrent, critical hits and save overrides',()=>{
 close(mean(duel({attack:{hitRR:'1'}}).hist.hits),7/12);
 close(mean(duel({attack:{hitRR:'once'}}).hist.hits),.75);
 close(mean(duel({attack:{hitRR:'6'}}).hist.hits),5/12);
 close(mean(duel({attack:{hitRR:'7',sustain:1}}).hist.hits),8/9);
 close(mean(duel({attack:{woundRR:'failed',hitRR:'failed'}}).hist.wounds),.75**2);
 close(mean(duel({attack:{hitCrit:5,lethal:true,sustain:'D3'}}).hist.hits),7/6);
 close(mean(duel({attack:{woundCrit:4,dev:true}}).hist.saves),0);
 close(duel({attack:{anti:'vehicle',antiAt:2}},[weapon],{vehicle:true}).exact.dmg,5/24);
 close(duel({attack:{anti:'vehicle',antiAt:2}}).exact.dmg,1/8);
 close(duel({attack:{torrent:true},defend:{save:7,fnp:4}}).exact.dmg,1/4);
 close(duel({attack:{strength:1,hit:1,wound:1}}).exact.dmg,2/3*5/6/2);
 close(duel({defend:{reduce:1} },[{...weapon,d:3}]).exact.dmg,.25);
 close(duel({attack:{ignoreInv:true}},[weapon],{models:[[1,8,7,2,0,0,0,0]]}).exact.dmg,.25);
 const gun={...weapon,r:12};
 close(mean(duel({phase:'shoot',cover:true},[gun]).hist.hits),1/3);
 close(mean(duel({phase:'shoot',cover:true,attack:{ignoreCover:true}},[gun]).hist.hits),.5);
 close(mean(duel({phase:'shoot',attack:{indirect:6,hitCrit:4}},[gun]).hist.hits),1/6);
 assert.throws(()=>duel({phase:'shoot',dist:13},[gun]),/没有可结算/);
 assert.throws(()=>duel({},[{...weapon,n:0}]),/没有可结算/)
});
test('overkill does not spill, a full volley still counts, and random bonuses convolve',()=>{
 const victim={models:[[2,1,7,0,0,0,0,0]]};
 const {hist,exact}=duel({attack:{torrent:true}},[{...weapon,a:3,d:6}],victim);
 close(mean(hist.hits),3);close(mean(hist.wounds),1.5);close(mean(hist.saves),0);
 close(exact.dmg,1.375);close(exact.kills,1.375);close(exact.wipe,.5);close(hist.kills[2],.5);
 close(duel({attack:{damage:'D3'}}).exact.dmg,3/8);
 close(mean(duel({attack:{attacks:'D3'}},[{...weapon,n:2}]).hist.hits),3);
 const test=duel({precision:true},[{...weapon,precision:true,d:4}],{bodyguard:1,models:[[1,2,2,0,0,0,0,0],[1,4,4,0,0,0,0,0]],modelKeys:['guard','leader']});
 close(test.exact.leader,1/8);close(test.hist.kills[1],1/8);close(test.hist.damage[4],1/8)
});
test('real bundle: every default card, legal support, changes, copies, and matrix parity',
 {skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'},async()=>{
 const {pack}=await snapshotForTests();installRules(pack);
 const db=catalog(pack),options=defaultDuel(),choices=allChoices(db).all;
 const make=label=>{const item=choices.find(c=>c.name===label);return selectEntry(db,item.faction,item.u.pid)};
 const join=(a,s)=>joined(db,a,joinChoices(db,a).find(t=>t.name===s).u.pid);
 assert.equal(choices.length,1015);
 const rosters=makeSamples(pack,db),clone=copyGroup(db,rosters[0],0);
 clone.r.units[0].members[0].name='Trial';
 assert.notEqual(clone.r.units[0].members[0].name,rosters[0].units[0].members[0].name);
 const alpha=make('阿拉琉斯终结者'),joinedA=join(alpha,'图拉真元帅');
 assert.equal(alpha.r.units[0].members.length,1);
 assert.equal(withoutMember(db,joinedA,1).r.units[0].members[0].role,'');
 const r=joinedA.r;
 gearChange(db,r,0,'kitsize',1);
 const {plan}=fitMember(db,r.units[0].members[0]);
 assert.equal(plan.counts[0],3);
 const action=editsFor(plan,cohorts(plan)[0]).find(e=>/斧|axe/i.test(e.label));
 assert.ok(action);gearChange(db,r,0,'kitapply',action,1);
 assert.ok(r.units[0].members[0].gear.some(g=>g.count===3&&/斧|axe/i.test(g.name)));
 changeDet(db,r,'帝皇亲选',true);
 assert.throws(()=>changeDet(db,r,'帝谕使',true),/不允许/);
 const beta=join(join(make('突击终结者小队'),'终结者装甲旗手'),'终结者装甲连长');
 assert.deepEqual(beta.r.units[0].members.map(x=>x.role),['护卫','辅助','领导']);
 assert.throws(()=>joined(db,beta,alpha.r.units[0].members[0].pid),/联合/);
 const opts=planDuel(db,[joinedA,beta],{...options,phase:'fight',shackle:true},mount);
 assert.ok(opts.engine.run().exact.dmg>0);
 assert.ok(opts.engine.rules.some(k=>k.k==='chosen'));
 let required=0,passive=0,ran=0;
 const sides=choices.map(({u,faction})=>{
  const side=selectEntry(db,faction,u.pid),result=compileSide(db,side.r,'A');
  if(!result.errors.length)return side;
  assert.match(result.errors[0],/必须加入/);required++;
  return joined(db,side,joinChoices(db,side)[0].u.pid)
 });
 for(const [i,left]of sides.entries()){
  const right=sides[(i*11+7)%sides.length],pair=[left,right];
  const p=planDuel(db,pair,{...options,dist:4,station:true,atkCP:i%2===0,defCP:i%3===0,
   cpChoice:i%4?'hit':'wound',precision:i%2===1,cover:true},mount);
  assert.deepEqual(p.errors,[]);
  if(!p.engine.a.weapons.length){passive++;continue}
  const {exact,hist}=p.engine.run(),army=compilePair(db,pair.map(s=>s.r)).army;
  const reference=mount(army).calculate(army.A[0],army.B[0],p.engine.o,true);
  close(reference.wipe,hist.kills.at(-1));close(reference.dmg,mean(hist.damage));close(reference.kills,mean(hist.kills));
  close(exact.wipe,hist.damage.at(-1));ran++
 }
 assert.deepEqual({required,passive,ran},{required:48,passive:8,ran:1007})
});
