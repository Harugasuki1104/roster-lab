// A step changes one inventory item only. The optional bulk editor still
// uses the card's legal exchange plans whenever a legal fit exists.
import {cohorts,editsFor,gearEntry} from './kit-edit.mjs';
import {fitMember,gearKeys,gearOwners} from './kit-fit.mjs';
import {krakstormGroup,newEquipment,profileCopies} from './weapon-count.mjs';
import {bag,labels,legalRoles,quantityLimit,sum,chargeFor} from './kit-rules.mjs';
import {allowance,inBudget} from './kit-review.mjs';

const cache=new WeakMap();
const distinct=xs=>[...new Set(xs)];
function missing(xs,ys){
 const counts=bag(ys);
 return xs.filter(k=>!counts[k]||!counts[k]--)
}
function caption(plan,role,key,base,offers){
 const {kit,counts}=plan,n=sum(counts);
 if(base)return '默认装备';
 const texts=[],names=new Set();
 for(const offer of offers){
  const {rule,take}=offer;
  if(rule.all)names.add(rule.roles?'全队统一更换':'同类模型统一更换');
  else if(rule.team)names.add('双人组一起更换');
  else if(rule.uniform?.length>1&&rule.uniform.some(s=>s.includes(key)))names.add('同类常规武器统一更换');
  if(rule.per)names.add('每 '+rule.per+' '+(rule.perRole!=null?'名同类模型':'人')+'可选 '+(rule.max||1)+' 件');
  else if(rule.max&&!rule.unit&&quantityLimit(rule,counts)<counts[role])names.add('最多 '+quantityLimit(rule,counts)+' 件');
  if(take.length)texts.push(labels(kit,take));
 }
 for(const b of kit.source.budgets||[]){
  if(!inBudget(b,role)||!b.items.some(g=>g.includes(key)))continue;
  const {cap,each}=allowance(b,n);
  const by=b.steps[0]?.[0],initial=b.steps[0]?.[1];
  const rate=by>1&&initial>0&&b.steps.every(([limit,value],i)=>limit===by*(i+1)&&value===initial*(i+1));
  const scope=b.items.length>1?'合计':'';
  const label=rate?'每 '+by+' 人'+scope+'可选 '+initial+' 件':'全队'+scope+'限 '+cap+' 件';
  names.add(label+(each?'，每种限 '+each+' 件':''));
  if(b.items.length>1&&b.items.length<=5&&b.items.every(g=>g.length===1))names.add(b.items.map(g=>labels(kit,g)).join('、')+'共用名额')
 }
 const src=distinct(texts);
 const from=src.length&&src.length<4?'替换'+src.join('或'):offers.some(x=>x.take.length)?'按组合更换':'可加装';
 return [from,...names].join(' · ')
}
export function equipmentSteps(p){
 if(cache.has(p))return cache.get(p);
 const {kit,slots,vs}=p,groups=new Map(),controls=[];
 for(const [j,s]of slots.entries()){
  const role=s.role;
  if(!groups.has(role))groups.set(role,{role,n:0,stock:new Set(),items:[],slots:[],groups:[],rows:[]});
  const g=groups.get(role);
  g.n++;g.slots.push(j);g.items.push(...vs[j].items);
  for(const k of s.base)g.stock.add(k)
 }
 if(!p.loose)for(const group of cohorts(p)){
  const actions=editsFor(p,group);
  if(!actions.length)continue;
  groups.get(group.role).groups.push({group,actions});
 }
 for(const g of groups.values()){
  const counts=bag(g.items),offers=new Map(),{role}=g;
  for(const k of g.stock)offers.set(k,[]);
  for(const rule of kit.rules){
   if(!legalRoles(kit,rule).includes(role))continue;
   for(const option of rule.give){
    const take=missing(rule.take||[],option);
    for(const k of distinct(missing(option,rule.take||[]))){
     if(!offers.has(k))offers.set(k,[]);
     offers.get(k).push({rule,take,bundle:option})
    }
   }
  }
  for(const k of g.items)if(!offers.has(k))offers.set(k,[]);
  const typeOf=key=>{
   const item=kit.index.get(key);
   return item?.indices?.length?Number(kit.c.weapons[item.indices[0]].range==='Melee'):2
  };
  const stock=[...g.stock].sort((a,b)=>typeOf(a)-typeOf(b));
  const order=new Map(),origins=new Map(stock.reverse().map((k,i)=>[k,i+1]));
  for(const [key,choices]of offers){
   const base=g.stock.has(key),count=counts[key]||0;
   const size=Math.min(...choices.map(v=>v.take.length+missing(v.bundle,v.rule.take||[]).length));
   const minimal=choices.filter(v=>v.take.length+missing(v.bundle,v.rule.take||[]).length===size);
   const title=caption(p,role,key,base,minimal);
   if(!order.has(title))order.set(title,order.size);
   // Use the simplest exchange shown in the heading, not a larger loadout
   // that also happens to include this weapon (e.g. a sword and a pistol).
   const slot=base?0:Math.min(...minimal.flatMap(x=>x.take.map(k=>origins.get(k)||99)),99);
   const row={key,base,count,title,slot,stable:role+'|'+key,order:order.get(title),type:typeOf(key)};
   row.minus=count>0?controls.push({dir:'minus',role,key})-1:-1;
   row.plus=count<100?controls.push({dir:'plus',role,key})-1:-1;
   g.rows.push(row)
  }
  // Keep the alternatives that consume the same stock item next to each
  // other. The menu must stay in place as quantities change.
  g.rows.sort((l,r)=>l.slot-r.slot||l.order-r.order||l.type-r.type);
 }
 const result={groups:[...groups.values()],controls};
 cache.set(p,result);return result
}
export function stepFor(plan,index){
 const step=Number.isInteger(index)&&plan&&equipmentSteps(plan).controls[index];
 if(!step)throw Error('配装已变化，请重新选择武器。');
 return step
}

// If a file was imported with pooled equipment, pin only that item to the
// roles that actually own it. The next click must keep targeting the same
// row, even if the intermediate counts cannot be solved as a legal kit.
function pinPooled(m,p,owners,keys,key){
 const fresh=[];
 for(const [i,g]of m.gear.entries()){
  if(keys[i]!==key||g.carrier&&g.carrier!=='*'||p.kit.roles.length===1||!owners[i].length){fresh.push(g);continue}
  const split=new Map();
  for(const slot of owners[i]){
   const j=p.owners[slot];
   if(j<0)continue;
   split.set(j,(split.get(j)||0)+1)
  }
  if(!split.size){fresh.push(g);continue}
  for(const [bin,count] of split)fresh.push({...g,bin,carrier:m.models[bin].name,count})
 }
 m.gear=fresh
}
function consolidate(m,p,role){
 const bin=p.bins.indexOf(role);
 if(bin<0)return;
 const ids=p.bins.flatMap((r,i)=>r===role?[i]:[]);
 if(ids.length<2||!ids.every(i=>m.models[i].name===m.models[bin].name&&m.models[i].profile===m.models[bin].profile))return;
 // Identical models may be split into arbitrary numbered bins by bulk edits.
 // Allow a legal arrangement across those bins without losing their counts,
 // individual weapon profiles or individual prices.
 const next=[],index=[];
 for(const [i,x]of m.models.entries()){
  if(p.bins[i]!==role||i===bin){index[i]=next.length;next.push({...x});continue}
  index[i]=index[bin];next[index[bin]].count+=x.count
 }
 for(const g of m.gear)if(g.bin!=null)g.bin=index[g.bin];
 m.models=next
}
export function adjustItem(db,m,index){
 const fit=fitMember(db,m),p=fit.plan||fit.loose,{role,key,dir}=stepFor(p,index);
 const {kit}=p,item=kit.index.get(key),pair=krakstormGroup(kit.c,item.indices);
 const next={...m,gear:m.gear.map(g=>({...g})),directGear:true};
 const keys=gearKeys(db,m,kit),owners=gearOwners(db,m,p);
 pinPooled(next,p,owners,keys,key);
 const ids=gearKeys(db,next,kit),same=next.gear.filter((g,i)=>ids[i]===key);
 const rows=same.filter(g=>role<0||!g.carrier||g.carrier==='*'||p.bins[g.bin??m.models.findIndex(x=>x.name===g.carrier)]===role);
 const last=rows.at(-1);
 if(dir==='minus'){
  if(last){
   if(pair||last.count===1)next.gear.splice(next.gear.indexOf(last),1);
   else last.count--
  }else if(key!=='supportturret')throw Error('当前装备数量已为零。')
 }else{
  const qty=sum(same.map(g=>profileCopies(kit.c,g))),fee=chargeFor(kit,key,qty+1);
  if(last&&!pair&&last.count<100&&last.charge===fee&&!last.manualFee)last.count++;
  else{
   const g=newEquipment(kit.c,gearEntry(db,kit,key,fee));
   const bin=last?.bin??p.bins.indexOf(role);
   if(bin>=0&&role>=0){g.bin=bin;g.carrier=m.models[bin].name}
   if(last?.pick>=0&&g.indices.includes(last.pick))g.pick=last.pick;
   next.gear.push(g)
  }
 }
 if(!fitMember(db,next).ok&&p.bins.indexOf(role)!==p.bins.lastIndexOf(role))consolidate(next,p,role);
 if(next.gear.length>500)throw Error('此成员的装备行数已达保存上限。');
 Object.assign(m,next);
 return m
}
// For an unfinished kit keep the exact weapon inventory when the user
// changes model count. Reassign only roles that no longer exist.
export function resizeLoose(db,m,counts){
 const p=fitMember(db,m).loose;
 if(!p||!p.kit.sizes.includes(counts))throw Error('无效的模型组成');
 const models=[],lookup=new Map();
 for(const [role,n]of counts.entries())if(n){
  lookup.set(role,models.length);
  const existing=m.models[p.bins.indexOf(role)],data=p.kit.roles[role];
  models.push({...existing,name:existing?.name||data.name,count:n,profile:existing?.profile??data.profile??0})
 }
 for(const g of m.gear){
  if(!g.carrier||g.carrier==='*')continue;
  const role=p.bins[g.bin??m.models.findIndex(x=>x.name===g.carrier)];
  if(!lookup.has(role)){delete g.bin;g.carrier='';continue}
  g.bin=lookup.get(role);g.carrier=models[g.bin].name
 }
 m.models=models;m.directGear=true
}
