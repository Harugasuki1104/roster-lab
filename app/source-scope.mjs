// Scope first, then normalize optional fields. Never infer a combat value or
// an equipment choice from its absence. All lookups are faction-qualified.
export const eligibleRecord=x=>!!x&&!x.is_legend&&!x.game_modes?.includes('combat-patrol');
const key=(x,id)=>x.faction_id+'/'+id;
const selected=(x,ids)=>ids.has(key(x,x.id));
function requireArray(xs,where,nonempty=false){
 if(!Array.isArray(xs)||(nonempty&&!xs.length))throw Error('缺少或无法识别列表 · '+where);
 return xs
}
function optional(xs,where){
 return xs===undefined||xs===null?[]:requireArray(xs,where)
}
function unarmed(c){
 // Missing weapon_ids is unambiguous only when the independent loadout
 // explicitly describes an empty inventory with no possible upgrades.
 const l=c?.loadout;
 const empty=r=>Array.isArray(r?.items)&&!r.items.length;
 return l?.stock?.length>0&&l.stock.every(empty)&&l.templates.every(empty)&&
  !l.options.length&&!l.limits.length&&!l.uniform.length&&
  l.slots.every(s=>s.choices?.length&&s.choices.every(a=>Array.isArray(a)&&!a.length))&&
  c.models.every(m=>!m.default_weapon_ids?.length)
}
const reviewWeapons=['adeptus-astartes/heavy-bolt-pistol-assault-force-captain',
 'tau-empire/twin-pulse-carbine-drone','tau-empire/missile-pod-drone',
 'tau-empire/drone-burst-cannon-drone','tau-empire/twin-pulse-blaster-drone'];
export function scopeSource(b){
 const live=b.units.filter(u=>{
  if(!eligibleRecord(u))return false;
  return requireArray(u.points,u.id+' / points').length>0
 });
 const used=new Set(live.map(u=>key(u,u.id))),needed=new Set(reviewWeapons),layouts=new Map();
 for(const c of b.unit_compositions){
  if(!c||!used.has(key(c,c.unit_id)))continue;
  const id=key(c,c.unit_id);
  if(layouts.has(id))throw Error('重复的单位编制 · '+id);
  requireArray(c.models,id+' / models',true);
  if(!c.loadout)throw Error('缺少配装 · '+id);
  const l={...c.loadout};
  for(const name of ['stock','slots','limits'])requireArray(l[name],id+' / loadout.'+name);
  for(const name of ['templates','uniform','options'])l[name]=optional(l[name],id+' / loadout.'+name);
  layouts.set(id,{...c,loadout:l})
 }
 const units=live.map(u=>{
  const id=key(u,u.id),c=layouts.get(id);
  if(!c)throw Error('缺少单位编制 · '+id);
  const profiles=requireArray(u.profiles,id+' / profiles',true);
  for(const p of profiles)for(const k of ['T','Sv','W','Ld'])if(p?.[k]==null)throw Error('缺少单位属性 · '+id+' / '+k);
  requireArray(u.keywords,id+' / keywords',true);
  requireArray(u.faction_keywords,id+' / faction_keywords',true);
  const ids=u.weapon_ids??(unarmed(c)?[]:null);
  if(!Array.isArray(ids))throw Error('缺少武器列表 · '+id+' / weapon_ids');
  for(const w of ids)needed.add(key(u,w));
  return {...u,ability_ids:optional(u.ability_ids,id+' / ability_ids'),profiles:profiles.slice(),weapon_ids:ids.slice()}
 });
 const weapons=b.weapons.filter(w=>w&&selected(w,needed)).map(w=>{
  const id=key(w,w.id),profiles=requireArray(w.profiles,id+' / profiles',true).map(p=>{
   const stats=p?.stats;
   for(const field of ['A','S','AP','D'])if(stats?.[field]==null)throw Error('缺少武器属性 · '+id+' / '+field);
   const traits=optional(p.keywords,id+' / keywords');
   if(stats.BS==null&&stats.WS==null&&!traits.some(t=>t?.keyword_id==='torrent'))
    throw Error('缺少命中属性 · '+id+' / BS 或 WS');
   if(!p.name||p.range==null)throw Error('缺少档位名称或射程 · '+id);
   return {...p,stats:{...stats}}
  });
  return {...w,profiles}
 });
 return {...b,units,weapons,unit_compositions:[...layouts.values()]}
}
