import {sameEnhancement} from './enhancement-info.mjs';
import {restoreKrakstormExample,restoreHypermorph} from './weapon-count.mjs';
import {syncMandatory,availableUpgrades} from './upgrades.mjs';
import {reconcileKit} from './kit-fit.mjs';
import {resolveWeapon} from './importer.mjs';
import {norm,simple,profiles} from './catalog.mjs';
function identity(w){return w?{name:w.name,stage:w.range==='Melee'?'melee':'shoot'}:null}
function same(v,w){return !!v&&!!w&&norm(v.name)===norm(w.name)&&v.stage===w.stage}
// Numeric indices are fast for calculation but not stable between two FAQ snapshots.
export function stamp(db,r){
 r.snapshot=db.points.version;
 for(const m of r.units.flatMap(u=>u.members)){
  const c=db.card.get(m.cardId);
  if(!c)continue;
  for(const g of m.gear){
   if(g.unknown)continue;
   g.binding=g.indices.map(i=>identity(c.weapons[i]));
   if(g.pick>=0)g.picked=identity(c.weapons[g.pick]);else delete g.picked
  }
  for(const p of m.models)p.profileName=c.profiles[p.profile]?.name||''
 }
 return r
}
// Early saves could mark a perfectly valid matched weapon as unknown after reload.
function clearObsoleteWarning(m,g){
 const prefixes=[m.name+' 的“'+g.name+'”',m.name+' 的「'+g.name+'」'];
 m.notes=m.notes.filter(s=>!prefixes.some(p=>s.startsWith(p))||!/未匹配武器|匹配到不同武器|待选择单位卡/.test(s));
 delete g.note;g.unknown=false
}
export function restoreBindings(db,r){
 // Unversioned v1 files came from the same first published snapshot.
 const changed=(r.snapshot||'v1.7')!==db.points.version;
 for(const m of r.units.flatMap(u=>u.members)){
  const c=db.card.get(m.cardId),entry=db.byId.get(m.pid);
  if(!c)continue;
  if(entry&&entry.cardId!==c.id){m.pid='';m.notes.push('价目与旧卡已不相符，请重新绑定')}
  for(const p of m.models){
   if(p.profileName&&c.profiles[p.profile]?.name!==p.profileName){
    const idx=c.profiles.findIndex(z=>z.name===p.profileName);
    if(idx>=0)p.profile=idx;
    else{m.notes.push('模型防御档已变更，请核实 '+p.name);p.profile=0}
   }
  }
  for(const g of m.gear){
   // Candidate indices belong to the old weapon list. Resolve them afresh.
   if(changed)delete g.candidates;
   if(g.manualAux||g.note==='模型或装备归属不清'||g.note==='装备数量异常')continue;
   if(!g.binding?.length&&(g.unknown||!g.indices.length&&!g.note)){
    // A missing index is never filled with the unit's default weapon. Require a unique
    // match against this card, including all profiles of the same physical weapon.
    const hit=resolveWeapon(c,g.name,db.aliases);
    if(hit.candidates&&!g.picked)g.candidates=hit.candidates;
    if(hit.indices.length&&!g.picked&&(!(g.pick>=0)||!changed&&hit.indices.includes(g.pick))){
     g.indices=hit.indices;clearObsoleteWarning(m,g)
    }else if(hit.note==='非攻击装备'&&!g.indices.length&&!g.picked){
     clearObsoleteWarning(m,g);g.note=hit.note
    }
    continue
   }
   if(!g.binding?.length&&!g.indices.length)continue;
   if(g.binding?.length){
    const current=c.weapons.map(identity),match=v=>{
     const id=current.findIndex(w=>same(v,w));
     return (changed||g.unknown)&&current.some((w,i)=>i!==id&&same(v,w))?-1:id
    };
    const ids=g.binding.map(match);
    const selected=g.picked?match(g.picked):-1;
    if(ids.every(i=>i>=0)&&new Set(ids).size===ids.length&&(!g.picked||ids.includes(selected))){
     if(g.unknown)clearObsoleteWarning(m,g);
     g.indices=ids;if(g.picked)g.pick=selected;continue
    }
   }else if(!changed&&g.indices.every(i=>c.weapons[i]))continue;
   g.indices=[];g.unknown=true;delete g.pick
  }
  restoreHypermorph(c,m,r.source)
 }
 restoreKrakstormExample(db,r);
 if(changed&&r.snapshot){
  r.warnings=(r.warnings||[]).filter(x=>typeof x!=='string'||!/^已从 .* 移至 .*，请复核武器和强化。$/.test(x));
  r.warnings.push('已从 '+r.snapshot+' 移至 '+db.points.version+'，请复核武器和强化。')
 }
 return r
}
export function refreshCosts(db,r){
 const ups=availableUpgrades(db,r);syncMandatory(db,r,ups);
 for(const m of r.units.flatMap(u=>u.members)){
  const c=db.card.get(m.cardId),entry=db.byId.get(m.pid);
  for(const e of m.upgrades){
   const matches=ups.filter(a=>sameEnhancement(a,e));
   if(matches.length===1)e.name=matches[0].name;
   if(matches.length===1&&matches[0].points!==e.points){e.original??=e.points;e.points=matches[0].points}
  }
  if(!entry||!c)continue;
  reconcileKit(db,m);
  let remainingFree=c.anchor==='Gladiator-Valiant-1'?2:0;
  const groups=profiles(c);
  for(const g of m.gear){
   const w=groups.find(w=>w.indices.some(i=>g.indices.includes(i)));
   const fee=entry.gear.find(f=>norm(f.name)===norm(g.name)||norm(f.en)===norm(g.name)||norm(f.en)===w?.key);
   if(g.manualFee)continue;
   if(!fee){
    // A priced upgrade can become free. Only reset a recognized automatic
    // charge across two community versions, leaving manual imports intact.
    if(db.communityData&&r.snapshot&&r.snapshot!==db.points.version&&!g.unknown&&g.charge>0){
     g.original??=g.charge;g.charge=0
    }
    continue
   }
   const free=norm(fee.en)==='multimelta'?Math.min(g.count,remainingFree):0;
   remainingFree-=free;
   const price=free===g.count?0:fee.points;
   if(price!==g.charge){g.original??=g.charge;g.charge=price}
   if(free&&free!==g.count){
    const extra=structuredClone(g);extra.count-=free;g.count=free;g.charge=0;m.gear.push(extra)
   }
  }
 }
 return r
}
