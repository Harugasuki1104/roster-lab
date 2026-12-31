import {newEquipment,profileCopies,krakstormGroup} from './weapon-count.mjs';
import {resolveWeapon} from './importer.mjs';
import {findProfile,count} from './catalog.mjs';
import {modelTitle} from './labels-zh.mjs';
import {fitMember,gearKeys,roleLabel} from './kit-fit.mjs';
import {substitutesUniform,sum,bag,labels,encodePicks,defaultsFor,legalRoles,variantsFor,validatePlan,getKit,chargeFor} from './kit-rules.mjs';

function delta(xs,ys){
 const b=bag(ys);return xs.filter(k=>!b[k]||!(b[k]--))
}
export function inventory(p){return p.vs.flatMap(v=>v.items)}
function planCost(kit,items){
 const seen=Object.create(null);
 return sum(items.map(k=>chargeFor(kit,k,seen[k]=(seen[k]||0)+1)))
}
export function changeText(kit,before,after){
 const less=labels(kit,delta(before,after)),more=labels(kit,delta(after,before));
 return less&&more?less+' → '+more:more?'加装 '+more:less?'移除 '+less:'调整携带者'
}
export function cohorts(p){
 const groups=new Map();
 for(const [i,v]of p.vs.entries()){
  const s=p.slots[i],id=s.role+':'+s.serial+':'+v.code;
  if(!groups.has(id))groups.set(id,{role:s.role,v,s,idx:i,targets:[]});
  groups.get(id).targets.push(i)
 }
 return [...groups.values()]
}
function variantWith(kit,slot,v,i,list){
 const choices=v.picks.slice(),cache=variantsFor(kit,slot);
 choices[i]=list;
 const direct=cache.idMap.get(encodePicks(choices));if(direct)return direct;
 // Permit a direct exchange between alternatives which consume the same
 // starting gear, e.g. the Captain's spear+shield and axe. Never invent a
 // prerequisite item, and never silently clear an unrelated selection.
 const r=kit.rules[i],taken=new Set([...(r.take||[]),...(r.other||[]).flat()]);
 let affected=false;
 for(const [j,t]of kit.rules.entries())if(i!==j&&choices[j].length){
  const shared=(t.take||[]).some(k=>taken.has(k))||r.exclude&&r.exclude===t.exclude||r.exclusive&&r.exclusive===t.exclusive;
  if(shared&&list.length){choices[j]=[];affected=true}
 }
 return affected?cache.idMap.get(encodePicks(choices)):null
}
function actions(r,cur){
 const repeat=r.repeat||1,paths=new Map();
 function push(xs){
  xs=xs.slice().sort((a,b)=>a-b);
  if(xs.join()!==cur.join())paths.set(xs.join(),xs)
 }
 for(let j=0;j<cur.length;j++)push(cur.filter((v,k)=>k!==j));
 for(let y=0;y<r.give.length;y++){
  if(cur.length<repeat)push([...cur,y]);
  for(let j=0;j<cur.length;j++)push(cur.map((x,k)=>k===j?y:x))
 }
 return paths.values()
}
function program(p,updates){
 const vs=p.vs.slice();
 for(const [j,w]of updates){if(!w)return null;vs[j]=w}
 if(validatePlan(p.kit,p.counts,p.slots,vs))return null;
 return {...p,vs}
}
export function applyChange(p,action,n=1){
 if(!action||!Number.isSafeInteger(n)||n<1||n>action.max)return null;
 return program(p,action.whole?action.updates:action.updates.slice(0,n))
}
export function editsFor(p,group){
 const {kit,vs,slots}=p,{s,v,idx,targets}=group,edits=[],seen=new Set();
 const first=inventory(p),base=planCost(kit,first);
 function add(i,updates,whole=false){
  const unit=whole?updates:updates.slice(0,1);
  const next=program(p,unit);if(!next)return;
  const after=inventory(next),more=delta(after,first),less=delta(first,after);
  if(!less.length&&!more.length)return;
  const id=JSON.stringify([i,less,more]);
  if(seen.has(id))return;
  seen.add(id);
  let max=1;
  if(!whole)while(max<updates.length&&program(p,updates.slice(0,max+1)))max++;
  edits.push({i,updates,whole,max,more,less,cost:planCost(kit,after)-base,
   label:changeText(kit,first,after),scope:whole?(kit.rules[i].team?'双人组':'统一换装'):s.role<0?'全队装备':'逐人换装'})
 }
 for(const [i,r]of kit.rules.entries()){
  const who=legalRoles(kit,r);
  if(!who.includes(s.role))continue;
  const active=slots.flatMap((t,j)=>who.includes(t.role)&&!substitutesUniform(kit,r,vs[j])?[j]:[]);
  if((r.all||r.team)&&idx!==active[0])continue;
  if(r.team){
   const current=active.filter(j=>vs[j].picks[i].length);
   if(current.length)add(i,current.map(j=>[j,variantWith(kit,slots[j],vs[j],i,[])]),true);
   else{
    outer:for(const a of active)for(const b of active)if(a!==b){
     const pair=[a,b].map((j,y)=>[j,variantWith(kit,slots[j],vs[j],i,[y])]);
     if(program(p,pair)){add(i,pair,true);break outer}
    }
   }
   continue
  }
  for(const list of actions(r,v.picks[i])){
   if(r.all)add(i,active.map(j=>[j,variantWith(kit,slots[j],vs[j],i,list)]),true);
   else{
    const to=variantWith(kit,s,v,i,list);
    if(!to)continue;
    add(i,targets.map(j=>[j,to]));
    // Some groups permit special models to keep their current weapon
    // while requiring everyone else to switch the standard weapon together.
    if(r.uniform?.length>1){
     const kind=w=>r.uniform.findIndex(set=>set.length&&set.every(k=>w.items.includes(k)));
     const current=kind(v),next=kind(to);
     if(current>=0&&next>=0&&current!==next){
      const affected=active.filter(j=>kind(vs[j])===current);
      if(affected.length>1&&affected[0]===idx){
       const others=affected.map(j=>{
        const t=slots[j],origin=vs[j],remove=r.uniform[current],give=r.uniform[next];
        const wanted=delta(origin.items,remove).concat(give).sort().join('|');
        return [j,variantsFor(kit,t).variants.find(w=>w.items.slice().sort().join('|')===wanted)]
       });
       add(i,others,true)
      }
     }
    }
   }
  }
 }
 return edits
}
export function resized(p,counts){
 const {kit}=p;
 if(!kit.sizes.some(s=>s.join()===counts.join()))return null;
 const out=defaultsFor(kit,counts),retained=new Set();
 for(const [i,r]of kit.rules.entries())if(r.all){
  const role=legalRoles(kit,r),j=p.slots.findIndex((s,k)=>role.includes(s.role)&&!substitutesUniform(kit,r,p.vs[k]));
  if(j<0||!p.vs[j].picks[i].length)continue;
  const changes=out.slots.flatMap((s,t)=>role.includes(s.role)?[[t,variantWith(kit,s,out.vs[t],i,p.vs[j].picks[i])]]:[]);
  const next=program(out,changes);if(next)out.vs=next.vs
 }
 // Keep special weapons first when shrinking, while rechecking the new caps.
 const old=p.vs.map((v,i)=>({v,s:p.slots[i]})).sort((a,b)=>b.v.assigned.length-a.v.assigned.length);
 for(const {v,s}of old){
  const j=out.slots.findIndex((t,i)=>t===s&&!retained.has(i));if(j<0)continue;
  let trial=v;
  for(let step=0;step<=v.assigned.length;step++){
   const next=out.vs.slice();next[j]=trial;
   const failure=validatePlan(kit,counts,out.slots,next,false);
   if(!failure){out.vs=next;retained.add(j);break}
   if(failure.code==='all'||failure.i<0||!trial.picks[failure.i].length)break;
   trial=variantWith(kit,s,trial,failure.i,trial.picks[failure.i].slice(0,-1));
   if(!trial)break
  }
 }
 const error=validatePlan(kit,counts,out.slots,out.vs);
 if(error?.code==='team')out.vs=out.vs.map((v,j)=>variantWith(kit,out.slots[j],v,error.i,[])||v);
 return validatePlan(kit,counts,out.slots,out.vs)?defaultsFor(kit,counts):out
}
export function resetPlan(db,m){
 const kit=getKit(db,m);if(!kit||kit.stale)return null;
 const before=fitMember(db,m),n=count(m.models);
 const counts=before.plan?.counts||kit.sizes.find(s=>sum(s)===n)||kit.roles.map(p=>p.default??p.min);
 return defaultsFor(kit,counts)
}
export function gearEntry(db,kit,x,charge){
 const w=kit.index.get(x),hit=resolveWeapon(kit.c,w.name,db.aliases);
 const name=hit.indices.join()===w.indices.join()&&(!w.indices.length?hit.note==='非攻击装备':true)?w.name:w.en;
 return {name,indices:w.indices.slice(),unknown:false,carrier:'',count:1,charge,...(!w.indices.length?{note:'非攻击装备'}:{})}
}
function cleanNotes(m){
 m.notes=m.notes.filter(t=>!(/未匹配武器|匹配到不同武器|无明确配装|模型或装备归属不清|装备数量异常|没有明确装备|待选择单位卡|模型防御档已变更/.test(t)));
 delete m.checkGear
}
export function writePlan(db,m,p){
 const kit=getKit(db,m);
 if(!p||kit!==p.kit||!kit.sizes.some(s=>s.join()===p.counts.join())||validatePlan(kit,p.counts,p.slots,p.vs))throw Error('配装不满足当前规则');
 const models=[],gear=[],ord=Object.create(null),oldKeys=gearKeys(db,m,kit);
 for(const {role,v,targets}of cohorts(p)){
  const n=targets.length,name=kit.roles[role]?.name||'',bin=models.length;
  if(role>=0)models.push({name,count:n,profile:findProfile(kit.c,name)});
  const rows=new Map();
  for(let j=0;j<n;j++)for(const k of v.items){
   const charge=chargeFor(kit,k,ord[k]=(ord[k]||0)+1),id=k+':'+charge;
   if(rows.has(id)){rows.get(id).count++;continue}
   const g=newEquipment(kit.c,gearEntry(db,kit,k,charge));
   const chosen=m.gear.filter((x,index)=>oldKeys[index]===k&&x.pick>=0&&g.indices.includes(x.pick));
   const picks=new Set(chosen.map(x=>x.pick));
   if(picks.size===1)g.pick=chosen[0].pick;
   if(role>=0){g.carrier=name;g.bin=bin}
   rows.set(id,g);gear.push(g)
  }
 }
 const candidate={...m,models,gear},check=fitMember(db,candidate);
 if(!check.ok)throw Error(check.errors.join('，'));
 Object.assign(m,{models,gear});delete m.directGear;cleanNotes(m);return m
}


// Propose the smallest explicit repair. Only a complete legal candidate can be
// applied, even if the original import was missing several parts of a bundle.
const repairCache=new WeakMap();
export function repairOptions(db,m){
 const fit=fitMember(db,m),{kit}=fit;
 if(fit.ok||!kit||kit.stale||!kit.sizes.some(s=>sum(s)===count(m.models)))return [];
 if(repairCache.has(fit))return repairCache.get(fit);
 const results=[],seen=new Set(),keys=gearKeys(db,m,kit),original=m.gear;
 const xkeys=[...new Set([...kit.roles.flatMap(r=>r.sets.flatMap(s=>s.base)),...kit.rules.flatMap(r=>r.give.flat(2))])];
 function add(rows,note){
  if(results.length>=16)return;
  const gear=rows.filter(g=>g.count>0);
  const proposed={...m,gear},test=fitMember(db,proposed);if(!test.ok)return;
  const id=test.plan.vs.map(v=>v.code).join('/');
  if(seen.has(id))return;seen.add(id);
  const updated={...m};writePlan(db,updated,test.plan);
  const after=inventory(test.plan),before=original.flatMap((g,i)=>Array(profileCopies(kit.c,g)).fill(keys[i]||g.name));
  const groupKey=Array.from(kit.index.values()).find(w=>krakstormGroup(kit.c,w.indices))?.key;
  if(groupKey&&before.filter(k=>k===groupKey).length!==after.filter(k=>k===groupKey).length){
   note='穿甲风暴雷调整为 2 具（1 组，共 2 发）'
  }
  results.push({plan:test.plan,label:note||changeText(kit,before,after),more:delta(after,before),less:delta(before,after)})
 }
 function replace(g,key,n=g.count){
  const entry=gearEntry(db,kit,key,chargeFor(kit,key,n));
  return {...entry,count:n,carrier:g.carrier||'',...(g.bin!=null?{bin:g.bin}:{})}
 }
 if(original.length>70||original.some(g=>g.count<=0||g.count>100||!Number.isSafeInteger(g.count)))return [];
 // Unknowns must be intentionally matched. A never-seen string is never
 // silently translated, even when only one legal weapon could fill that slot.
 const unknown=keys.flatMap((k,i)=>k?[]:[i]);
 if(unknown.length){
  if(unknown.length===1)for(const k of xkeys){
   const j=unknown[0];
   add(original.map((g,i)=>j===i?replace(g,k):g))
  }
  repairCache.set(fit,results);return results
 }
 // First look for missing or extra weapons. Preserve the other choices intact.
 for(const [i,g]of original.entries()){
  add(original.map((x,j)=>i===j?{...g,count:g.count-1}:x));
  if(g.count>1)add(original.filter((x,j)=>i!==j))
 }
 for(const k of xkeys){
  add([...original,replace({},k,1)]);
 }
 for(const r of kit.rules.filter(r=>r.all)){
  const sets=[r.take||[],...r.give],managed=new Set(sets.flat());
  if(r.who!=null&&kit.roles.length>1)continue;
  const keep=original.filter((g,i)=>!managed.has(keys[i]));
  for(const items of sets)add([...keep,...items.map(k=>replace({},k,count(m.models)))])
 }
 if(!results.length){
  for(let i=0;i<original.length;i++){
   const g=original[i];
   if(g.carrier&&m.models.length>1){
    for(const [j,model]of m.models.entries()){
     if(g.bin===j||!model.count)continue;
     add(original.map((x,n)=>n===i?{...g,carrier:model.name,bin:j}:x),'将'+g.name+'交给 '+modelTitle(model.name))
    }
   }
   for(const k of xkeys){
    if(keys[i]===k)continue;
    const rows=original.map((x,n)=>n===i?{...g,count:g.count-1}:x);
    add(rows.concat(replace(g,k,1)));
    if(g.count>1)add(original.map((x,n)=>n===i?replace(g,k):x))
   }
  }
 }
 repairCache.set(fit,results);return results
}


// Rebinding an unrecognized imported line is an explicit user decision. The
// member remains a draft until the entire card passes the same fit test.
export function matchLine(db,m,i,k){
 const kit=getKit(db,m),g=m.gear[i],keys=gearKeys(db,m,kit);
 if(!g||keys[i]||!kit.index.has(k)||!kit.roles.some(t=>t.sets.some(s=>s.base.includes(k)))&&!kit.rules.some(r=>r.give.some(xs=>xs.includes(k))))throw Error('请从当前卡片的装备中选择');
 const entry=gearEntry(db,kit,k,chargeFor(kit,k,g.count));
 m.gear[i]={...entry,carrier:g.carrier,count:g.count,...(g.bin!=null?{bin:g.bin}:{})};
 m.notes=m.notes.filter(x=>!x.startsWith(m.name+' 的“'+g.name+'”'));
 if(fitMember(db,m).ok)cleanNotes(m)
}

