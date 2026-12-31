import {variantsFor} from './kit-rules.mjs';
// Only primary attacks compete for the same physical model. Equipment rows
// may describe a whole squad, a named carrier, or an explicit bin. Consume
// named rows first using the same fitted slots used by the loadout editor.
function carrierBin(m,g){
 if(!g?.carrier||g.carrier==='*')return -1;
 return g.bin??m.models.findIndex(p=>p.name===g.carrier)
}
function models(ctx){
 const {plan:p}=ctx,out=[],serial=new Map();
 for(const [i,v] of p.vs.entries()){
  if(p.owners[i]<0)continue;
  const role=p.slots[i].role,k=serial.get(role)||0;
  serial.set(role,k+1);
  out.push({i,role,bin:p.owners[i],items:v.items.slice(),options:[],title:ctx.names[role]+(p.counts[role]>1?' '+(k+1):'')})
 }
 return out
}
const normal=e=>!e.weapons[0].r&&!e.weapons[0].extraAttack;
function single(w){return {...w,n:1,...(w.hunter?{hunter:{...w.hunter,n:1}}:{})}}
export function allocateMelee(entries,member,ctx,errors){
 const primary=entries.filter(normal);
 if(!ctx?.plan||!primary.length)return [];
 const slots=models(ctx);
 if(!slots.length)return [];
 const bearer=slots.find(o=>o.i===ctx.bearer)??slots[0];
 const rows=primary.map((e,i)=>({...e,order:i,binId:carrierBin(member,e.gear),key:e.upgrade?'up:'+e.upgrade.ruleId:ctx.keys[e.row]}));
 const assigned=new Map(primary.map(e=>[e,0]));
 // Rows named in a roster take priority over the pooled remainder.
 for(const row of rows.slice().sort((a,b)=>(b.binId>=0)-(a.binId>=0))){
  if(row.upgrade){bearer.options.push(row);continue}
  let left=row.weapons[0].n;
  const pool=slots.filter(s=>row.binId<0||s.bin===row.binId);
  for(const s of pool){
   while(left>0&&s.items.includes(row.key)){
    s.items.splice(s.items.indexOf(row.key),1);
    // A legal multi-weapon model still chooses one primary. A deliberately
    // overfilled slot has no legal choice to infer: keep the extra copies
    // active instead of silently truncating them to the model count.
    const distinct=!s.options.some(x=>x.key===row.key);
    if(ctx.plan.loose&&s.options.length&&(!distinct||!variantsFor(ctx.plan.kit,ctx.plan.slots[s.i]).variants.some(v=>v.owned[row.key]&&s.options.every(x=>x.upgrade||v.owned[x.key])))){
     const e=primary[row.order];assigned.set(e,assigned.get(e)+1)
    }else if(distinct)s.options.push(row);
    left--
   }
  }
  // Some upgrades in a kit belong to the unit instead of an indexed role.
  // Allocate them to the free slots before offering them as alternatives.
  if(left>0){
   const team=ctx.plan.kit.rules.some(r=>r.unit&&r.give.some(set=>set.includes(row.key)));
   if(ctx.plan.loose){const e=primary[row.order];assigned.set(e,assigned.get(e)+left);continue}
   if(!team){errors.push(row.weapons[0].name+' 的近战持有者未能对应到模型，请重新核对配装');return []}
   for(const s of pool.slice().sort((a,b)=>a.options.length-b.options.length)){
    if(!left)break;
    if(s.options.some(x=>x.key===row.key))continue;
    s.options.push(row);left--
   }
  }
 }
 const ready=new Map(),menus=[];
 for(const s of slots){
  if(!s.options.length)continue;
  s.options.sort((a,b)=>Number(!!b.upgrade)-Number(!!a.upgrade)||Number(b.explicit)-Number(a.explicit)||a.order-b.order);
  const customize=s===bearer&&ctx.ancient;
  if(s.options.length===1&&!customize){
   const origin=primary[s.options[0].order];
   assigned.set(origin,assigned.get(origin)+1);
   continue
  }
  const key=JSON.stringify([member.cardId,s.role,s.i,s.options.map(v=>v.key).sort()]);
  const preference=Array.isArray(member.meleeChoices)?member.meleeChoices.find(v=>v?.key===key)?.value:null;
  const index=Math.max(0,s.options.findIndex(v=>v.key===preference));
  const choices=s.options.map(row=>{
   const weapons=row.weapons.map(w=>{
    const z=single(w);
    if(customize){z.ancient=true;z.s+=2;z.ap++;if(z.hunter){z.hunter.s+=2;z.hunter.ap++}}
    if(s.options.length>1)z.primarySlot=menus.length;
    return z
   });
   return {id:row.key,weapons}
  });
  const selected=choices[index],row=s.options[index];
  if(choices.length>1)menus.push({key,model:s.title,index,choices});
  // Anchor to this model's earliest native slot. Inserting every model at
  // the squad's first melee slot would also reorder unrelated firing groups.
  const before=primary[Math.min(...s.options.map(o=>o.order))];
  if(!ready.has(before))ready.set(before,[]);
  ready.get(before).push({...row,bin:before.bin,carrier:before.carrier,weapons:selected.weapons,allocated:true})
 }
 // Replace only contested rows. Keep native ranged modes, extra attacks,
 // and the remaining models of any shared weapon unchanged.
 for(const [e,n] of assigned){
  e.allocated=true;
  for(const w of e.weapons)w.n=n
 }
 for(let i=entries.length-1;i>=0;i--){
  const insert=ready.get(entries[i]);
  if(insert)entries.splice(i,0,...insert)
 }
 return menus
}
export function setMeleeChoice(m,menus,i,j,applyGroup=false){
 const row=menus[i],option=row?.choices[j];
 if(!option)throw Error('近战选择已变更，请重新选择');
 const targets=applyGroup?menus.filter(v=>v.choices.length===row.choices.length&&v.choices.every((c,k)=>c.id===row.choices[k].id&&c.weapons[0].index===row.choices[k].weapons[0].index)):[row];
 const active=new Set(menus.filter(v=>!targets.includes(v)).map(v=>v.key));
 m.meleeChoices=(Array.isArray(m.meleeChoices)?m.meleeChoices:[]).filter(v=>active.has(v?.key));
 for(const v of targets)m.meleeChoices.push({key:v.key,value:option.id})
}
