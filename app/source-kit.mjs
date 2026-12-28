// Convert structured equipment slots to the same model-by-model editor that
// validates pasted lists. A slot can grant multiple items or several picks.
import {norm} from './catalog.mjs';
function limited(n,max){
 if(!Number.isInteger(n)||n<0||n>max)throw Error('上游配装数量超出支持范围。');
 return n
}
function flat(items=[]){
 limited(items.length,100);
 return items.flatMap(x=>Array(limited(x.count,100)).fill(x.id))
}
const key=xs=>xs.slice().sort().join('|');
function minus(xs,ys){
 const pool=ys.slice();
 return xs.filter(k=>{const i=pool.indexOf(k);if(i<0)return true;pool.splice(i,1);return false})
}
function combos(s){
 limited(s.choices.length,120);limited(s.picks,10);
 const out=new Map(),options=s.choices.map(flat);
 let work=0;
 function visit(start,n,items){
  if(++work>6000||out.size>320||items.length>100)throw Error('换装组合超出支持范围。');
  if(!n){out.set(key(items),items);return}
  for(let i=start;i<options.length;i++)visit(s.repeats?i:i+1,n-1,items.concat(options[i]))
 }
 visit(0,s.picks,[]);
 return [...out.values()]
}
function sizes(c,models){
 limited(models.length,24);limited(c.tiers?.length||0,100);
 const out=new Map(),list=models.map(x=>x.name);let work=0;
 for(const tier of c.tiers||[]){
  const a=list.map(k=>tier.models.find(m=>m.name===k));
  function visit(i,xs){
   if(++work>50000||out.size>5000)throw Error('模型编制超出支持范围。');
   if(i===a.length){if(xs.some(Boolean))out.set(xs.join(),xs);return}
   for(let n=limited(a[i]?.min??0,100);n<=limited(a[i]?.max??0,100);n++)visit(i+1,[...xs,n])
  }
  visit(0,[])
 }
 if(!out.size)return [models.map(x=>x.min)];
 const sum=xs=>xs.reduce((n,k)=>n+k,0);
 return [...out.values()].sort((a,b)=>sum(a)-sum(b))
}
function roleName(models,i){
 const k=models[i].name;
 return models.filter(t=>t.name===k).length<2?k:k+'#'+models.slice(0,i+1).filter(t=>t.name===k).length
}
function toProfile(c,name){
 const k=norm(name),hit=c.profiles.findIndex(p=>norm(p.name)===k);
 if(hit!==-1)return hit;
 const loose=c.profiles.findIndex(p=>norm(p.name).length>3&&(k.startsWith(norm(p.name))||norm(p.name).startsWith(k)));
 return Math.max(0,loose)
}
function prefer(choices,expected){
 // Find the choice closest to the supplied template. Empty default slots
 // stay empty, even if their other choices contain equipment used elsewhere.
 const penalty=xs=>minus(xs,expected).length*100-xs.length;
 return choices.slice().sort((a,b)=>penalty(a)-penalty(b))[0]||[]
}
function preferSet(slots,expected){
 let left=expected.slice();
 return slots.map(slot=>{
  const base=prefer(slot,left);
  left=minus(left,base);
  return base
 })
}
export function sourceKit(card,layout,itemName,weaponIds){
 const kit={rules:[],aux:{},budgets:[]},models=layout.models,l=layout.loadout;
 const item=id=>{
  const name=itemName(id),k=norm(name);
  if(!weaponIds.has(id))kit.aux[k]=name;
  return k
 };
 const limits=kit.budgets;
 const nameOf=i=>roleName(models,i);
 const roleFor=name=>name==null?-1:models.findIndex((m,i)=>nameOf(i)===name||m.name===name);
 const pieces=s=>s.choices.map(choice=>flat(choice.items||choice).map(item));
 kit.sizes=sizes(layout,models);
 card.composition=models.map((m,i)=>{
  const seq=kit.sizes.map(xs=>xs[i]),name=nameOf(i);
  return {name,min:Math.min(...seq),max:Math.max(...seq),default:seq[0],profile:toProfile(card,m.name)}
 });
 function equip(ids,role){
  const counts=new Map();
  for(const id of ids){item(id);counts.set(id,(counts.get(id)||0)+1)}
  for(const [id,n]of counts)card.equipment.push({name:itemName(id),carrier:models.length===1?'*':nameOf(role),n,...(!weaponIds.has(id)?{auxiliary:true}:{})})
 }
 function exchange(role,base,choices,flags={}){
  const alternatives=choices.filter(x=>key(x)!==key(base));
  if(!alternatives.length)return;
  const r={i:kit.rules.length,take:base.map(item),give:alternatives.map(xs=>xs.map(item)),...flags};
  if(role>=0)r.who=role;
  else{r.unit=true;r.max=1}
  kit.rules.push(r)
 }
 for(const [i,m] of models.entries()){
  const name=nameOf(i),matches=t=>t.model===name||t.model===m.name;
  const template=l.templates.find(matches),stock=l.stock.find(matches);
  const fallback=stock?stock.items.flatMap(k=>Array(limited(Math.ceil(k.count/Math.max(1,stock.models)),100)).fill(k.id)):m.default_weapon_ids;
  const expected=template?flat(template.items):m.default_weapon_ids?.length?m.default_weapon_ids:fallback||[];
  const source=l.slots.filter(s=>matches(s)&&!s.alternate);
  const slots=source.map(combos),base=preferSet(slots,expected);
  if(!slots.length)equip(expected,i);
  for(const [j,choices] of slots.entries()){
   const chosen=base[j];
   equip(chosen,i);
   const group=(l.uniform||[]).find(v=>(!v.model||matches(v))&&v.choices.every(y=>choices.some(x=>!minus(flat(y.items),x).length)));
   // A standard and a weapon can share one source slot while only the weapon
   // must be common to all models. Split the product iff every pairing exists.
   if(group&&group.choices.every(y=>!y.substitute)){
    const options=group.choices.map(y=>flat(y.items));
    const groupOf=x=>options.find(y=>!minus(y,x).length);
    const rest=[...new Map(choices.map(x=>minus(x,groupOf(x)||[])).map(x=>[key(x),x])).values()];
    const all=new Set(choices.map(key));
    if(groupOf(chosen)&&all.size===options.length*rest.length&&options.every(x=>rest.every(y=>all.has(key(x.concat(y)))))){
     const use=groupOf(chosen),same=group.model==null&&kit.rules.find(r=>r.all&&r.sharedSlot&&key(r.take)===key(use.map(item))&&key(r.give.map(key))===key(options.filter(y=>key(y)!==key(use)).map(xs=>key(xs.map(item)))));
     if(same){same.roles??=[same.who];same.roles.push(i)}
     else exchange(i,use,options,{all:true,...(!group.model?{sharedSlot:true}:{})});
     exchange(i,minus(chosen,groupOf(chosen)),rest);
     continue
    }
   }
   if(choices.length>60){
    // A large repeated slot is a multiset. Keep the combinations as one
    // choice to avoid generating all permutations of equivalent copies.
    exchange(i,chosen,choices,{multiSlot:true})
   }else exchange(i,chosen,choices,group?{uniform:pieces(group).filter((_,t)=>!group.choices[t].substitute)}:{})
  }
  const alt=l.slots.filter(s=>matches(s)&&s.alternate);
  if(alt.length){
   for(const r of kit.rules)if(r.who===i)r.lockAlt=i+1;
   exchange(i,base.flat(),alt.flatMap(combos),{alternate:i+1})
  }
 }
 for(const s of l.slots.filter(s=>!s.model)){
  const choices=combos(s),free=choices.some(x=>!x.length);
  if(free)exchange(-1,[],choices);
  else{
   const base=choices[0];
   if(base.length===1&&base[0]==='support-turret'&&card.abilities.includes('DS8 Support Turret'))continue;
   const j=card.composition.findIndex(x=>x.default===1);
   equip(base,j<0?0:j);
   exchange(j<0?0:j,base,choices)
  }
 }
 for(const limit of l.limits){
  const who=roleFor(limit.model);
  const items=pieces(limit),base=card.equipment.filter(e=>e.carrier==='*'||e.carrier===card.composition[who]?.name).flatMap(e=>Array(e.n).fill(norm(e.name)));
  // A source sometimes includes the stock weapon both individually and as a
  // whole-team alternative. Charge only substitutions against that allowance.
  const extra=items.filter(xs=>minus(xs,base).length&&!(xs.length>1&&xs.every(k=>base.includes(k))));
  if(extra.length)limits.push({who,items:extra,steps:limit.breakpoints.map(x=>[x.models,x.choices,x.per_choice||0])})
 }
 for(const o of l.options){
  if(!o.model||o.input!=='checkbox'||o.default>0||weaponIds.has(o.id))continue;
  const who=roleFor(o.model);
  if(who<0||card.composition[who].max<=1)continue;
  const k=item(o.id);
  if(card.equipment.some(e=>norm(e.name)===k))continue;
  if(limits.some(v=>v.who===who&&v.items.some(g=>g.includes(k))))continue;
  if(kit.rules.some(r=>r.who===who&&r.give.some(xs=>xs.includes(k))))limits.push({who,items:[[k]],steps:[[0,1]]})
 }
 return kit
}
