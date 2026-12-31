// One real item may have several firing modes and a melee profile. The atomic
// inventory uses the item key, never a weapon profile index or its display name.
import {gearTitle} from './labels-zh.mjs';
import {norm,profiles,simple} from './catalog.mjs';
import {supportTurret} from './equipment-effects.mjs';
import {kitIndex} from './registry.mjs';
import {reviewedKit,inBudget,allowance} from './kit-review.mjs';
const compiled=new WeakMap();
export function sum(xs){return xs.reduce((a,b)=>a+b,0)}
export function bag(entries){
 const out=Object.create(null);
 for(const key of entries)out[key]=(out[key]||0)+1;
 return out
}
function sequences(c,entry){
 const result=[],roles=c.composition,tag=c.anchor,tiers=entry.costs.filter(x=>x.from===1);
 const high=Math.max(...tiers.map(v=>v.n)),low=Math.min(...tiers.map(v=>v.n));
 if(tag==='Wolf-Guard-Headtakers')return [[0,3],[3,3],[0,6],[6,6]];
 if(c.compositionOptions.length){
  const original=roles.map(p=>p.min);
  if(tag==='Death-Korps-Grenadier-Squad')return [original,[1,7,1]];
  return [original,roles.map(p=>p.max)]
 }
 function visit(xs,n){
  if(n>high)return;
  const p=roles[xs.length];
  if(p){
   for(let k=p.min;k<=p.max;k++)visit([...xs,k],n+k);
   return
  }
  if(n<low)return;
  if(tag==='Atalan-Jackals'&&xs[1]===2&&xs[0]!==8)return;
  if(tag==='Neurogaunts'&&xs[0]===2&&xs[1]!==20)return;
  if(tag==='Inquisitorial-Agents'&&xs[1]===2&&xs[0]!==10)return;
  if(tag==='Crusader-Squad'&&![[1,4,5],[1,8,11]].some(seq=>seq.join()===xs.join()))return;
  if(tag==='Victrix-Honour-Guard'&&n!==3&&n!==6)return;
  result.push(xs)
 }
 visit([],0);
 return result.sort((a,b)=>sum(a)-sum(b))
}
function itemNames(db,c,entry,source){
 const index=new Map(),byProfile=[];
 const add=(k,en,indices=[])=>{
  if(index.has(k))return;
  const fee=entry.gear.find(p=>norm(p.en)===k);
  const label=db.localize?gearTitle(en,c):en;
  const name=label!==en?label:fee?.name||db.wp.get(k)||en;
  const x={key:k,name,en,indices,charge:fee?.points||0};
  index.set(k,x);for(const i of indices)byProfile[i]=k
 };
 for(const w of profiles(c))add(w.key,w.name,w.indices);
 for(const v of c.equipment)add(norm(v.name),v.name);
 // An auxiliary with a parenthetical condition is one physical item. Avoid
 // creating a second key for the shortened caption (e.g. a token or aura).
 for(const v of c.wargearAbilities){
  if(source.aux?.[norm(v)]===v)continue;
  const name=simple(v);add(norm(name),name)
 }
 for(const [k,v] of Object.entries(source.aux||{}))add(k,v);
 // Preserve a meaningful name for rules without an attack profile, e.g. Vexilla.
 return {index,byProfile}
}
export function getKit(db,m){
 const entry=db.byId.get(m.pid),c=db.card.get(m.cardId);
 if(!entry||!c||c.id!==entry.cardId)return null;
 if(compiled.get(entry)?.c===c)return compiled.get(entry);
 const raw=kitIndex[c.id]||{},source=db.localize?reviewedKit(c,raw):raw,stale=!!(source.digest&&source.digest!==c.ruleDigest);
 const roles=c.composition.map((role,i)=>{
  const common=c.equipment.filter(e=>!e.fixed&&(e.carrier==='*'||e.carrier===role.name)).flatMap(e=>Array(e.n).fill(norm(e.name)));
  if(i===0&&supportTurret(c))common.push('supportturret');
  const sets=(source.fixed?.[i]||[[]]).map((items,j)=>({role:i,base:common.concat(items),serial:j}));
  return {...role,sets}
 });
 const kit={c,entry,...itemNames(db,c,entry,source),source,roles,rules:stale?[]:source.rules||[],sizes:source.sizes||sequences(c,entry),stale,
  pending:source.pending||[],unit:{role:-1,base:[],serial:0}};
 compiled.set(entry,kit);return kit
}
export function intrinsicKey(kit,gear,aliases){
 if (gear.indices.length){
  const key=kit.byProfile[gear.indices[0]],w=kit.index.get(key);
  if(!w||gear.indices.length!==w.indices.length||!w.indices.every(i=>gear.indices.includes(i)))return null;
  if(gear.pick>=0&&!w.indices.includes(gear.pick))return null;
  return key
 }
 const names=[gear.name,...(aliases.weapons[gear.name]||[]),...(aliases.pricedWeapons?.[kit.c.id]?.[gear.name]||[])].map(norm);
 const hits=[...kit.index.values()].filter(w=>!w.indices.length&&(names.includes(w.key)||norm(gear.name)===norm(w.name)));
 return hits.length===1?hits[0].key:null
}
export function quantityLimit(rule,counts){
 const n=sum(counts);
 if(rule.size&&rule.size!==n||rule.min&&n<rule.min||rule.until&&n>rule.until)return 0;
 const d=rule.perRole==null?n:counts[rule.perRole];
 return rule.per?Math.floor(d/rule.per)*(rule.max||1):rule.max??Infinity
}
export function distinctLimit(rule,counts){
 const n=sum(counts);
 if(rule.distinctPer)return Math.floor(n/rule.distinctPer);
 return rule.double&&n>=rule.double?2:rule.distinct||Infinity
}
export function legalRoles(kit,rule){
 return rule.unit?[-1]:rule.roles|| (rule.who!=null?[rule.who]:kit.roles.map((_,i)=>i))
}
function draw(stock,take){
 const rest=stock.slice();
 for(const k of take){
  const i=rest.indexOf(k);
  if(i<0)return null;
  rest.splice(i,1)
 }
 return rest
}
function localVariants(kit,set){
 // Apply a whole squad exchange before individual upgrades. Some army cards
 // consume a weapon awarded by another option, e.g. the Desolation Sergeant.
 const rules=kit.rules.map((r,i)=>({...r,id:i})).filter(r=>legalRoles(kit,r).includes(set.role))
  .sort((a,b)=>Number(!!b.all)-Number(!!a.all)||Number(!!a.need)-Number(!!b.need));
 const variants=[],idMap=new Map(),picks=kit.rules.map(()=>[]),src=kit.source;
 const ranged=k=>kit.index.get(k)?.indices.some(i=>kit.c.weapons[i].range!=='Melee');
 const pistol=k=>kit.index.get(k)?.indices.some(i=>kit.c.weapons[i].traits.some(t=>/pistol/i.test(t)));
 function save(items,assigned,need,ban,once,locks){
  const owned=bag(items);
  if(need.some(k=>!owned[k])||ban.some(k=>owned[k])||once.some(k=>owned[k]>1)||locks.some(xs=>sum(xs.map(k=>owned[k]||0))>1))return;
  if(src.maxRanged&&items.filter(ranged).length>src.maxRanged)return;
  if(src.pistolPair&&items.filter(ranged).length===2&&items.filter(pistol).length!==1)return;
  if(src.cyclonePair&&items.filter(ranged).length>=2&&
    !(owned.cyclonemissilelauncher===1&&((owned.stormbolter||0)+(owned.combiweapon||0))===1&&items.filter(ranged).length===2))return;
  for(const [idx] of assigned){
   const r=kit.rules[idx];
   if(r.perItem&&picks[idx].length>(owned[r.perItem]||0))return
  }
  const code=encodePicks(picks);
  if(idMap.has(code))return;
  const v={items,owned,picks:picks.slice(),assigned,code};
  variants.push(v);idMap.set(code,v)
 }
 let budget=200000;
 function next(i,items,assigned,need,ban,once,locks,exclusions){
  if(--budget===0)throw Error('配装组合过多，请精简本地数据包中的换装规则');
  if(i===rules.length){save(items,assigned,need,ban,once,locks);return}
  const r=rules[i],idx=r.id;
  next(i+1,items,assigned,need,ban,once,locks,exclusions);
  if(r.alternate&&assigned.some(([t])=>kit.rules[t].lockAlt===r.alternate))return;
  if(r.lockAlt&&assigned.some(([t])=>kit.rules[t].alternate===r.lockAlt))return;
  const conflict=r.exclude||r.exclusive;
  if(conflict&&exclusions.includes(conflict))return;
  if(r.need&&!draw(items,r.need)||r.no?.some(k=>items.includes(k)))return;
  function select(stock,ids,start){
   const takes=[r.take||[],...(r.other||[])];
   for(const take of takes){
    const rest=draw(stock,take);if(!rest)continue;
    for(let y=start;y<r.give.length;y++){
     const given=r.give[y],more=[...ids,y];
     const total=rest.concat(given);
     if(!r.perItem||total.includes(r.perItem)){
      picks[idx]=more;
      const must=[...new Set([...need,...(r.need||[]).filter(k=>!take.includes(k)),...more.flatMap(q=>r.locked?.[q]||[])])];
      next(i+1,total,assigned.concat(more.map(v=>[idx,v])),must,ban.concat((r.no||[]).filter(k=>!given.includes(k))),
       once.concat(r.once||[]),r.incompatible?[...locks,r.incompatible]:locks,conflict?[...exclusions,conflict]:exclusions);
      picks[idx]=[]
     }
     if(more.length<(r.repeat||1))select(total,more,r.unique?y+1:y)
    }
   }
  }
  select(items,[],0)
 }
 next(0,set.base,[],[],[],[],[],[]);
 return {variants,idMap}
}
export function encodePicks(picks){return picks.map(x=>x.join('.')).join('|')}
export function variantsFor(kit,set){
 return set.compiled??=localVariants(kit,set)
}
export function slotsOf(kit,counts){
 const slots=[];
 for(const [i,n]of counts.entries()){
  const sets=kit.roles[i].sets;
  for(let j=0;j<n;j++)slots.push(sets[j%sets.length])
 }
 const extras=kit.rules.filter(r=>r.unit);
 if(extras.length){
  const n=Math.max(...extras.map(r=>quantityLimit(r,counts)),1);
  for(let j=0;j<n;j++)slots.push(kit.unit)
 }
 return slots
}
// This check is used by both import and the editor. Per-unit limits include the
// Sergeant in the denominator but never a leader in a different roster member.
export function substitutesUniform(kit,r,v){
 // The separately limited plasma pistols consume their heavy pistols before
 // the remaining Veterans choose one uniform loadout. Mixed shield + heavy is illegal.
 return kit.c.id==='space-marines/Vanguard-Veteran-Squad-With-Jump-Packs'&&
  r.all&&r.give[0]?.includes('combatshield')&&!!v?.owned?.plasmapistol
}
function checkSlots(kit,counts,slots,vs){
 const n=sum(counts);
 for(const b of kit.source.budgets||[]){
  const {cap,each}=allowance(b,n);
  let used=0;const uses=new Map();
  for(let j=0;j<vs.length;j++){
   const v=vs[j];
   if(!v||!inBudget(b,slots[j].role))continue;
   for(const group of b.items){
    const count=group.length===1?v.owned[group[0]]||0:group.length&&draw(v.items,group)?1:0;
    used+=count;
    if(each&&count){
     const total=(uses.get(group)||0)+count;
     if(total>each)return {code:'slot',i:-1,limit:each,items:[group]};
     uses.set(group,total)
    }
   }
   if(used>cap){
    const i=v.assigned.find(([idx,y])=>kit.rules[idx].give[y].some(k=>b.items.some(xs=>xs.includes(k))))?.[0]??-1;
    return {code:'slot',i,limit:cap,items:b.items}
   }
  }
 }
 return null
}
export function validatePlan(kit,counts,slots,vs,full=true){
 if(kit.source.budgets?.length){
  const issue=checkSlots(kit,counts,slots,vs);if(issue)return issue
 }
 const limits=kit.rules.map(r=>quantityLimit(r,counts)),totals=kit.rules.map(()=>0),choices=kit.rules.map(()=>[]),uniform=new Map();
 for(let j=0;j<vs.length;j++){
  const v=vs[j];if(!v)continue;
  for(const [i,y]of v.assigned){
   if(++totals[i]>limits[i])return {code:'cap',i,limit:limits[i]};
   const r=kit.rules[i],amount=choices[i][y]=(choices[i][y]||0)+1;
   const limit=distinctLimit(r,counts);
   if(amount>limit)return {code:'repeat',i,y,limit}
  }
  for(let i=0;i<kit.rules.length;i++){
   const r=kit.rules[i];
   if(r.uniform&&slots[j].role===r.who){
    const item=r.uniform.findIndex(xs=>draw(v.items,xs));
    if(item>=0){
     if(uniform.has(i)&&uniform.get(i)!==item)return {code:'all',i};
     uniform.set(i,item)
    }
   }
   if(!r.all||!legalRoles(kit,r).includes(slots[j].role)||substitutesUniform(kit,r,v))continue;
   const val=v.picks[i].join();
   if(uniform.has(i)&&uniform.get(i)!==val)return {code:'all',i};
   uniform.set(i,val)
  }
 }
 if(full){
  for(const [i,r]of kit.rules.entries())if(r.team&&totals[i]&&!(choices[i][0]===1&&choices[i][1]===1))return {code:'team',i}
 }
 return null
}
export function defaultsFor(kit,counts){
 const slots=slotsOf(kit,counts);
 return {kit,counts,slots,vs:slots.map(s=>variantsFor(kit,s).variants[0])}
}
export function labels(kit,items){
 return Object.entries(bag(items)).map(([k,n])=>(n>1?n+' × ':'')+(kit.index.get(k)?.name||k)).join(' ＋ ')
}
export function chargeFor(kit,key,ordinal){
 if(kit.c.anchor==='Gladiator-Valiant-1'&&key==='multimelta'&&ordinal<=2)return 0;
 return kit.index.get(key)?.charge||0
}
