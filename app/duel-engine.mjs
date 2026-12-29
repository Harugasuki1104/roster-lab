import {processDistributions,distributionStats,fires} from './duel-probability.mjs';

// The PK entry uses a fresh, private instance of the matrix hook table.
// Preparations happen before the same +/-1 caps and save ordering as the matrix.
function install(engine){
 const {hooks,basicWeapon,dice,convolve}=engine;
 const {modify,layer,phase}=hooks;
 hooks.layer=(v,t,o,stage,i)=>{
  layer(v,t,o,stage,i);
  const d=o.defend;
  if(d.save)v.sv=d.save;
  if(d.inv)v.iv=d.inv;
  if(d.fnp)v.fn=d.fnp;
  if(d.reduce)v.dr+=d.reduce;
  if(o.attack.ignoreInv)v.iv=7
 };
 hooks.phase=(a,t,o,stage)=>{
  const p=phase(a,t,o,stage),m=o.attack;
  p.free=(p.free||0)|(m.hitRR==='once'?1:0)|(m.woundRR==='once'?2:0);
  return p
 };
 hooks.modify=(z,a,t,base,env,o)=>{
  const m=o.attack,d=o.defend;
  z.s=Math.max(1,z.s+(m.strength||0));
  if(!env.snap)z.hit+=(m.hit||0)-(d.hitPenalty||0);
  z.wound+=(m.wound||0)-(d.woundPenalty||0);
  z.ap+=(m.pierce||0)-(d.soften||0);
  if(m.hitRR==='1')z.hitOnes=true;
  if(m.woundRR==='1')z.woundOnes=true;
  if(m.hitRR==='failed')z.hfull=true;
  if(m.woundRR==='failed')z.wfull=true;
  if(m.hitCrit)z.critHit=Math.min(z.critHit,m.hitCrit);
  if(m.woundCrit)z.crit=Math.min(z.crit,m.woundCrit);
  if(m.anti&&m.antiAt&&t[m.anti]){z.crit=Math.min(z.crit,m.antiAt);z.notes.push('针对 '+m.antiAt+'+')}
  if(m.lethal)z.lethal=true;
  if(m.dev)z.dev=true;
  if(m.ignoreCover)z.ignores=true;
  if(m.damage&&typeof m.damage==='number')z.dBonus+=m.damage;
  if(m.lance&&env.melee&&o.charge&&!base.lance&&!o.lance)z.wound++;
  if(m.blast&&!env.melee)z.extra+=Math.max(0,m.blast-(base.blast||0))*Math.floor(env.alive/5)*base.n;
  modify(z,a,t,base,env,o)
 };
 hooks.weapon=(a,t,b,env,o)=>{
  const w=basicWeapon(a,t,b,env,o),m=o.attack;
  if(m.attacks)w.a=convolve(w.a,dice(m.attacks,w.n));
  if(typeof m.damage==='string'&&m.damage)w.addDice=m.damage;
  if(m.sustain){
   w.sust=m.sustain==='D3'?0:m.sustain;
   w.sustDice=m.sustain==='D3'?'D3':null;
   w.notes=w.notes.filter(s=>!s.startsWith('连击 '));
   if(!env.snap)w.notes.push('连击 '+m.sustain)
  }
  if(!env.snap)w.hFaces=Number(m.hitRR)||0;
  w.wFaces=Number(m.woundRR)||0;
  if(m.ignoreInv)w.notes.push('无视特保');
  if(m.attacks)w.notes.push('每件 A +'+m.attacks);
  if(m.damage)w.notes.push('D +'+m.damage);
  if(m.torrent){w.ht=0;w.notes.push('自动命中')}
  if(!env.melee&&!env.snap&&m.indirect&&w.ht){w.ht=Math.max(w.ht,m.indirect);w.critHit=Math.max(w.critHit,m.indirect)}
  return w
 };
}
const custom=new Set(['hit1','wound1','hitPlus','woundPlus','hitMinus','woundMinus','damageMinus']);
export function defaultDuel(){
 return {dir:'A',phase:'both',dist:9,charge:true,ownAura:true,uplink:true,cpChoice:'wound',attack:{},defend:{},atkCP:false,defCP:false}
}
export function duelKernel(mountMatrix,army,state){
 const engine=mountMatrix(army,null,null,true),a=army.A[0],t=army.B[0],rules=[];
 install(engine);
 const raw={...defaultDuel(),...state,dir:'A'};
 const me=['fight','both'].includes(raw.phase),sh=['shoot','both'].includes(raw.phase),snap=raw.phase==='snap';
 const opt=(g,k,title,txt,visible)=>{
  if(visible===false||k==='marked'&&!raw.station||custom.has(k)||['aura','decree','tag'].includes(k))return;
  if(k==='rend'&&!(t.monster||t.vehicle)||k==='dac'&&(t.monster||t.vehicle))return;
  rules.push({g:k==='cover'?3:g,k,title,txt})
 };
 engine.hooks.options({opt,C:true,me,sh,snap,range:sh||snap,o:raw});
 const o={dir:'A',phase:raw.phase,dist:raw.dist,attack:raw.attack,defend:raw.defend,
  atkCP:!snap&&!!raw.atkCP,defCP:!!raw.defCP,cpChoice:raw.cpChoice};
 for(const {k}of rules)o[k]=!!raw[k];
 if(o.defend.toughness)t.t=t.leaderT=o.defend.toughness;
 const active=w=>o.phase==='both'?fires(engine,a,t,w,o,w.r?'shoot':'fight'):
   fires(engine,a,t,w,o,o.phase);
 function run(){
  const jobs=a.weapons.filter(active);
  // The ordinary/devastating joint polynomial can be quadratic or cubic.
  // Reject oversized manual scenarios explicitly before allocating those arrays.
  for(const base of jobs){
   const w=engine.hooks.weapon(a,t,base,{melee:!base.r,snap,alive:t.count,T:t.t,bg:true,healthy:true,lead:true},o);
   const cap=w.a.at(-1)[0]*(1+w.sust+(w.sustDice?engine.dice(w.sustDice).at(-1)[0]:0));
   if(cap>600||w.dev&&cap>210)throw Error('这组武器的攻击池过大。请减少同时攻击的件数或附加连击，未截断概率。')
  }
  const exact=engine.calculate(a,t,o,true);
  if(!exact.contact)throw Error('没有可结算的攻击，请检查射距、攻防阶段、武器数量和手枪选项。');
  const {layers,...process}=processDistributions(engine,a,t,o);
  const hist={damage:Array.from(exact.hit),kills:Array.from(exact.dead),...process};
  for(const values of Object.values(hist))distributionStats(values,0);
  return {hist,layers,exact,attacker:a.long,target:t.long,hp:t.hp,models:t.count}
 }
 return {rules,o,run,active,a,t}
}
