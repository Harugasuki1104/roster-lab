import {modelTitle} from './labels-zh.mjs';
import {supportTurret} from './equipment-effects.mjs';
import {profileCopies} from './weapon-count.mjs';
import {norm} from './catalog.mjs';
import {getKit,quantityLimit,variantsFor,slotsOf,intrinsicKey,validatePlan,legalRoles,sum,bag,labels} from './kit-rules.mjs';
const memo=new WeakMap();
const roleNames=[
 [/士官|军士|中士|小队长/,/sergeant/i],[/骑士长/,/knight master/i],[/狩猎大师/,/huntmaster/i],
 [/旗手/,/ancient|standard bearer/i],[/药剂师/,/apothecary/i],[/勇士|冠军/,/champion/i],
 [/新兵|见习/,/neophyte/i],[/剑之兄弟/,/sword brother/i],[/狩猎野狼/,/hunting wolf/i],
 [/重型爆[矢弹]枪/,/heavy bolter/i],[/热熔步枪/,/melta rifle/i],[/跳跃背包/,/jump pack/i]
];
function possibleRoles(kit,p){
 const all=kit.roles.map((_,i)=>i);
 if(all.length===1)return all;
 const exact=all.filter(i=>norm(p.name)===norm(kit.roles[i].name));
 if(exact.length)return exact;
 const localized=all.filter(i=>norm(p.name)===norm(modelTitle(kit.roles[i].name)));
 if(localized.length===1)return localized;
 for(const [cn,en]of roleNames){
  const ids=all.filter(i=>en.test(kit.roles[i].name));
  if(cn.test(p.name)&&ids.length)return ids
 }
 // An unqualified trooper cannot act as a second Sergeant just because both
 // models have identical weapons. Do not apply this to a team of only officers.
 const others=all.filter(i=>!/\b(sergeant|knight master|huntmaster)\b/i.test(kit.roles[i].name));
 if(others.length===1&&/[\u3400-\u9fff]/.test(p.name)&&others.length<all.length)return others;
 return all
}
export function gearKeys(db,m,kit){
 return m.gear.map(g=>!g.unknown&&Array.isArray(g.indices)?intrinsicKey(kit,g,db.aliases):null)
}
function room(have,want){
 for(const k in want)if((have[k]||0)<want[k])return false;
 return true
}
function assignBag(kit,m,keys){
 const shared=bag([]),personal=m.models.map(()=>bag([])),total=bag([]),team=new Set(kit.rules.filter(r=>r.unit).flatMap(r=>r.give.flat()));
 const errors=[];
 for(const [i,g]of m.gear.entries()){
  const k=keys[i];
  if(!k){errors.push('「'+g.name+'」'+(g.unknown?'未匹配到本卡的装备':'与本卡的武器档位不符'));continue}
  if(!Number.isSafeInteger(g.count)||g.count<1||g.count>100){errors.push(g.name+' 数量需为 1 到 100 的整数');continue}
  let j=-1;
  if(g.carrier&&g.carrier!=='*'&&!team.has(k)){
   j=g.bin??m.models.findIndex(p=>p.name===g.carrier);
   if(!Number.isInteger(j)||m.models[j]?.name!==g.carrier){
    errors.push(g.name+' 的携带者「'+g.carrier+'」无法对应到模型');continue
   }
   if(g.bin==null&&m.models.filter(p=>p.name===g.carrier).length>1){
    errors.push(g.name+' 有多个同名携带组，需确认归属');continue
   }
  }
  const a=personal[j]||shared;
  const quantity=profileCopies(kit.c,g);
  a[k]=(a[k]||0)+quantity;total[k]=(total[k]||0)+quantity
 }
 // The turret is a conditional datasheet ability. Some list formats omit its token.
 if(supportTurret(kit.c)&&!total.supportturret)total.supportturret=shared.supportturret=1;
 return {total,personal,shared,errors}
}
// Exact multiset cover. A card can require a joint exchange, an optional item
// that depends on another weapon, or a uniform squad loadout. Counts alone
// cannot decide those cases. Never spend another carrier group's equipment.
function solve(kit,counts,bins,stock,budget){
 const slots=slotsOf(kit,counts),owners=[];
 for(let i=0;i<counts.length;i++)for(const [j,role]of bins.entries())if(i===role)owners.push(...Array(budget.models[j].count).fill(j));
 while(owners.length<slots.length)owners.push(-1);
 const vs=Array(slots.length),pool=new Map(),shared={...stock.shared},personal=stock.personal.map(x=>({...x}));
 const options=slots.map((s,i)=>{
  const id=owners[i]+'-'+s.role+'-'+s.serial;
  if(pool.has(id))return pool.get(id);
  const p=personal[owners[i]]||{},avail={...shared};
  for(const k in p)avail[k]=(avail[k]||0)+p[k];
  const list=variantsFor(kit,s).variants.filter(v=>room(avail,v.owned));
  pool.set(id,list);return list
 });
 if(options.some(o=>!o.length))return;
 // A homogeneous carrier group is unordered. Try each combination once, prefer
 // scarce special weapons first so that normal troops can fill the remaining slots.
 for(const xs of pool.values())if(xs.length>1)xs.sort((a,b)=>b.assigned.length-a.assigned.length);
 let left=sum(Object.values(stock.total));
 const lo=Array(slots.length+1).fill(0),hi=lo.slice();
 for(let i=slots.length-1;i>=0;i--){
  const sizes=options[i].map(v=>v.items.length);
  lo[i]=lo[i+1]+Math.min(...sizes);hi[i]=hi[i+1]+Math.max(...sizes)
 }
 const chosen=[];
 function next(i){
  if(--budget.steps<0||left<lo[i]||left>hi[i])return false;
  if(i===slots.length)return left===0&&!validatePlan(kit,counts,slots,vs);
  const j=owners[i],own=personal[j]||{},last=j>=0&&j!==owners[i+1];
  const start=i&&options[i]===options[i-1]?chosen[i-1]:0;
  for(let t=start;t<options[i].length;t++){
   if(--budget.steps<0)return false;
   const v=options[i][t],debited=[];
   let valid=true;
   for(const k of v.items){
    const from=own[k]?own:shared;
    if(!from[k]){valid=false;break}
    from[k]--;debited.push([from,k])
   }
   if(valid&&(!last||Object.values(own).every(x=>x===0))){
    vs[i]=v;chosen[i]=t;left-=v.items.length;
    const problem=validatePlan(kit,counts,slots,vs,false);
    if(!problem&&next(i+1))return true;
    if(problem)budget.violation=problem;
    left+=v.items.length;vs[i]=null
   }
   for(const [from,k]of debited)from[k]++
  }
  return false
 }
 if(next(0))return {kit,counts,slots,vs,owners,bins:bins.slice()}
}
export function roleLabel(kit,i){
 if(i===-1)return '全队装备';
 const name=kit.roles[i].name;
 if(kit.roles.length===1)return kit.entry.label;
 if(/sergeant/i.test(name)&&kit.roles.filter(p=>/sergeant/i.test(p.name)).length===1)return '士官';
 if(kit.roles.length===2&&kit.roles.some(p=>/sergeant/i.test(p.name)))return '普通队员';
 const translated={'Knight Master':'骑士长','Deathwing Knights':'死翼骑士','Ancient':'旗手','Company Champion':'连队冠军','Company Veteran with Bolt Rifle':'老兵 · 爆弹步枪','Company Veteran with Heavy Bolter':'老兵 · 重型爆弹枪','Ravenwing Apothecary':'鸦翼药剂师','Ravenwing Ancient':'鸦翼旗手','Ravenwing Champion':'鸦翼勇士','Ravenwing Huntmaster':'鸦翼狩猎大师','Ravenwing Black Knight':'鸦翼黑骑士','Victrix Honour Guard':'常胜护卫'};
 return translated[name]||modelTitle(name)
}
export function allowance(kit,r,counts){
 const scope=r.perRole!=null?'名'+roleLabel(kit,r.perRole):'人';
 return (r.per?'每 '+r.per+' '+scope+'可选 '+(r.max||1)+' 件，':'')+'当前上限 '+quantityLimit(r,counts)
}
function explain(kit,counts,stock,m,choices,problem){
 const messages=[],base=new Set(kit.roles.flatMap(r=>r.sets.flatMap(s=>s.base)));
 const rules=kit.rules,total=stock.total;
 if(problem?.code==='slot')messages.push(problem.items.map(g=>labels(kit,g)).join(' / ')+' · 合计上限 '+problem.limit+' 件');
 const other=new Map();
 for(const [i,r]of rules.entries())for(const k of r.give.flat())other.set(k,other.has(k)&&other.get(k)!==i?-1:i);
 for(const [i,r]of rules.entries()){
  const tag=r.give.map(g=>labels(kit,g)).join(' / ');
  const eligible=legalRoles(kit,r);
  if(r.all){
   const used=r.give.filter(g=>g.some(k=>!base.has(k)&&total[k]));
   if(used.length>1||used.length&&(r.take||[]).some(k=>total[k]&&!used[0].includes(k))||problem?.code==='all'&&problem.i===i){
    messages.push((r.who!=null?roleLabel(kit,r.who)+'须统一换装':'全队须统一换装')+'，'+[labels(kit,r.take||[]),tag].filter(Boolean).join('、')+' 不能混装')
   }
  }
  let n=0;
  for(const items of r.give){
   const unique=[...new Set(items.filter(k=>!base.has(k)&&other.get(k)===i))];
   if(!unique.length)continue;
   const used=Math.max(...unique.map(k=>(total[k]||0)/items.filter(v=>v===k).length));
   n+=used;
   if(used>0&&r.who!=null)for(const [j,personal]of stock.personal.entries()){
    if(!choices[j].includes(r.who)&&unique.some(k=>personal[k]))messages.push(m.models[j].name+' 不能携带'+labels(kit,items)+'，仅限'+roleLabel(kit,r.who))
   }
  }
  if(n>quantityLimit(r,counts)||problem?.code==='cap'&&problem.i===i)messages.push(tag+' · '+allowance(kit,r,counts)+(n?'，已选 '+n:''));
  if(problem?.code==='repeat'&&problem.i===i)messages.push(labels(kit,r.give[problem.y])+' 同一选项最多 '+problem.limit+' 次');
  if(problem?.code==='team'&&problem.i===i)messages.push('必须同时配齐小组的两个模型')
 }
 const required=bag(slotsOf(kit,counts).flatMap(s=>s.base)),expendable=new Set(rules.flatMap(r=>[...(r.take||[]),...(r.other||[]).flat()]));
 for(const [k,n]of Object.entries(required)){
  if(!expendable.has(k)&&(total[k]||0)<n)messages.push('缺少必带装备 · '+labels(kit,[k])+' 需 '+n+' 件，现有 '+(total[k]||0)+' 件')
 }
 for(const k in total)if(!base.has(k)&&!other.has(k))messages.push(labels(kit,[k])+' 不属于本卡可选配装');
 if(!messages.length){
  for(const [j,own]of stock.personal.entries()){
   const actors=choices[j].flatMap(t=>kit.roles[t].sets);
   for(const k in own)if(!actors.some(s=>variantsFor(kit,s).variants.some(v=>v.owned[k])))messages.push(m.models[j].name+' 不能携带'+labels(kit,[k]))
  }
 }
 if(!messages.length)messages.push('当前数量或携带者无法组成合法配装。请检查同一模型的互斥武器、随附装备和换装条件。');
 return [...new Set(messages)].slice(0,6)
}
function evaluate(db,m,kit){
 const bad=(...errors)=>({kit,ok:false,errors:[...new Set(errors)]});
 if(!kit)return bad('尚未绑定当前价目和单位卡');
 if(kit.stale)return bad('换装规则与数据卡版本不一致，请更新配装数据库');
 const keys=gearKeys(db,m,kit),stock=assignBag(kit,m,keys);
 if(stock.errors.length)return bad(...stock.errors);
 const models=m.models;
 if(!models.length||models.some(p=>!Number.isSafeInteger(p.count)||p.count<1||p.count>100))return bad('模型数量不合法');
 const n=sum(models.map(p=>p.count)),sizes=kit.sizes.filter(s=>sum(s)===n);
 if(!sizes.length)return bad('人数不合法 · 当前 '+n+' 人，可选 '+[...new Set(kit.sizes.map(sum))].join('、')+' 人');
 const choices=models.map(p=>possibleRoles(kit,p)),indices=models.map((_,i)=>i).sort((a,b)=>choices[a].length-choices[b].length);
 const budget={steps:90000,models},bins=[];let matched;
 for(const counts of sizes){
  const remain=counts.slice();
  function visit(i){
   if(--budget.steps<0)return;
   if(i===indices.length){
    matched??=counts;
    return solve(kit,counts,bins,stock,budget)
   }
   const j=indices[i],p=models[j];
   for(const k of choices[j]){
    if(remain[k]<p.count)continue;
    bins[j]=k;remain[k]-=p.count;
    const answer=visit(i+1);if(answer)return answer;
    remain[k]+=p.count
   }
  }
  const plan=visit(0);
  if(plan)return {ok:true,kit,errors:[],plan}
 }
 if(budget.steps<0)return bad('配装组合过多，未能确认。请按携带者分组或在编辑器中选择配装。');
 if(!matched)return bad('模型组成不符 · 请核对士官、队员及特殊模型的分别数量');
 return bad(...explain(kit,matched,stock,m,choices,budget.violation))
}
export function fitMember(db,m){
 const kit=getKit(db,m),cache=memo.get(m);
 const sig=JSON.stringify([m.models.map(p=>[p.name,p.count]),m.gear.map(g=>[g.name,g.count,g.carrier,g.bin,g.indices,g.unknown,g.pick])]);
 if(cache&&cache.kit===kit&&cache.sig===sig)return cache.value;
 const value=evaluate(db,m,kit);memo.set(m,{kit,sig,value});return value
}


// Resolve a genuine name collision only if exactly one legal interpretation
// survives on this card. Never use legality to guess a wholly unknown name.
export function reconcileKit(db,m){
 const kit=getKit(db,m);if(!kit)return;
 const pending=m.gear.filter(x=>x.unknown);
 if(pending.length&&pending.every(g=>g.candidates?.length)&&pending.reduce((n,g)=>n*g.candidates.length,1)<=48){
  const trial=structuredClone(m),idx=pending.map(g=>m.gear.indexOf(g)),answers=[];
  function choose(i){
   if(answers.length>1)return;
   if(i===idx.length){
    if(fitMember(db,trial).ok)answers.push(idx.map(j=>trial.gear[j].indices));
    return
   }
   const g=trial.gear[idx[i]];g.unknown=false;
   for(const indices of g.candidates){g.indices=indices;choose(i+1)}
  }
  choose(0);
  if(answers.length===1)pending.forEach((g,i)=>{
   g.indices=answers[0][i];g.unknown=false;delete g.note;delete g.candidates;
   m.notes=m.notes.filter(v=>!v.startsWith(m.name+' 的“'+g.name+'”匹配到不同武器'))
  })
 }
 const result=fitMember(db,m);
 if(result.ok){
  delete m.checkGear;
  for(const [j,t]of result.plan.bins.entries()){
   const profile=kit.roles[t].profile;
   if(profile!=null&&!m.models[j].profileName)m.models[j].profile=profile
  }
 }
}

