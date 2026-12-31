import {compliant,supplements} from './chapters.mjs';
import {norm} from './catalog.mjs';
import {checkProfile} from './pack-schema.mjs';
import {expandAliases} from './gear-zh.mjs';
import {release} from './online-source.mjs';
import {reviewedFields} from './source-review.mjs';
import {sourceKit} from './source-kit.mjs';
import {factionLabels,missionLabels,unitLabels,detLabels,enhancementLabels,sourceAliases} from './source-labels.mjs';

// Only select fields needed for building armies and calculating attacks.
// Do not retain the package, prose, images, scripts or other package files.
export const sourceId='community-40kdc-11';
function checkStructure(b){
 for(const [k,min,max]of [['units',900,4000],['factions',30,100],['weapons',2500,15000],['unit_compositions',900,4000],['detachments',200,2000],['enhancements',400,5000],['leader_attachments',100,3000],['abilities',100,30000],['wargear',1,10000]]){
  if(!Array.isArray(b?.[k])||b[k].length<min||b[k].length>max)throw Error('数据不完整或结构已变化 · '+k+'，请检查应用更新。')
 }
}
function checkIds(b){
 for(const [rows,field]of [[b.units,'id'],[b.weapons,'id'],[b.unit_compositions,'unit_id'],[b.factions,'id']]){
  const seen=new Set();
  for(const x of rows){
   const id=x?.[field],key=(x?.faction_id||'')+'/'+id;
   if(typeof id!=='string'||!/^[a-z0-9-]{1,180}$/.test(id)||seen.has(key))throw Error('单位、武器或阵营标识缺失或重复。');
   seen.add(key)
  }
 }
}
const ids={'adeptus-astartes':'space-marines','agents-of-the-imperium':'imperial-agents','adeptus-titanicus':'titan-legions','titanicus-traitoris':'chaos-titan-legions'};
const fid=k=>ids[k]||k;
const tidy=s=>s.replace(/[‑‐–]/g,'-').replaceAll('’',"'").trim();
const tag=s=>tidy(s).toUpperCase();
import {eligibleRecord as normal,scopeSource} from './source-scope.mjs';
const unique=xs=>[...new Set(xs)];
const key=(f,k)=>f+'/'+k;
function anchor(u){
 const short=tidy(u.name).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const normalized=short.replace(/^(Captain|Ancient|Librarian|Chaplain)-in-/,'$1-In-').replace('Vanguard-Veteran-Squad-with-','Vanguard-Veteran-Squad-With-').replace('Lion-El-Jonson','Lion-El-jonson').replace(/-Grav-(tank|attack|carrier)$/,(_,s)=>'-Grav-'+s[0].toUpperCase()+s.slice(1));
 return normalized+(u.id.endsWith('-black-templars')?'-1':'')
}
function keyword(k){
 const p=k.parameters||{};
 if(k.keyword_id==='anti'){
  const omitted=p.excluded_target_keywords;
  const light=Array.isArray(omitted)&&omitted.length===2&&omitted.includes('Monster')&&omitted.includes('Vehicle');
  const target=p.target_keyword||(light?'Non-Monster/Vehicle':'Unspecified');
  return 'Anti-'+target+' '+p.threshold+'+'
 }
 const omit=p.excluded_target_keywords;
 if(Array.isArray(omit)&&omit.length===2&&omit.includes('Monster')&&omit.includes('Vehicle')){
  return tag(k.keyword_id.replaceAll('-',' '))+(p.value!=null?' '+p.value:'')+' : Non-Monster/Vehicle'
 }
 const label=['twin-linked','close-quarters'].includes(k.keyword_id)?k.keyword_id:k.keyword_id.replaceAll('-',' ');
 return tag(label)+(p.value!=null?' '+p.value:'')+(p.target_keyword?' : '+p.target_keyword:'')
}
function weaponName(w){
 const name=tidy(w.name).split(/\s+-\s+/)[0];
 const out=tidy(w.profiles[0].name);
 return norm(out)===norm(name)?out:name
}
function weaponProfiles(w){
 const base=weaponName(w);
 return w.profiles.map(p=>{
  const s=p.stats,skill=s.WS??s.BS,traits=(p.keywords||[]).filter(t=>t.keyword_id!=='hunter'||!/^hunter$/i.test(p.name)).map(keyword);
  const mode=tidy(p.name),name=norm(base)===norm(mode)?base:norm(mode.split(/\s+-\s+/)[0])===norm(base)?mode:base+' - '+mode;
  return {name,traits,name_traits:[name,...traits].join(' '),range:typeof p.range==='number'?p.range+'"':p.range,
   A:String(s.A),BS_WS:skill?skill+'+':'-',S:String(s.S),AP:String(s.AP??0),D:String(s.D)}
 })
}
function pricing(rows){
 return rows.map(x=>({from:x.unit_count_min||1,n:x.models_max||x.models,points:x.cost}))
}
function restriction(e,units,abilities,itemName){
 const any=(e.keyword_restriction_groups||[]).map(v=>v.join(' '));
 if(e.keyword_restrictions?.length)any.push(e.keyword_restrictions.join(' '));
 for(const g of e.datasheet_restriction_groups||[]){
  const name=units.get(g.unit_id)?.name;
  if(name)any.push([...(g.keywords||[]),tidy(name)].join(' '))
 }
 const spec={any:unique(any),max:e.max_targets||1};
 if(e.exclusion_keywords?.length)spec.not=e.exclusion_keywords.map(tidy);
 if(e.required_ability_ids?.length)spec.ability=abilities.get(e.required_ability_ids[0])?.name;
 if(e.required_wargear_ids?.length)spec.weapon=itemName(e.required_wargear_ids[0]);
 if(e.equipable_by_epic_hero)spec.corsair=true;
 return spec
}
// Enhancement weapons are not part of a unit's default weapon_ids. Resolve
// them before that filter, without adding an exchange option to the card.
function enhancementFields(e,env){
 const ability=env.abilities.get(e.ability_id),fx=ability?.effect;
 const info={ruleStamp:typeof ability?.source_digest==='string'?ability.source_digest.slice(0,16):'',upgradeTag:!!e.upgrade_tag};
 if(fx?.type!=='weapon-grant')return info;
 const all=env.grants.get(fx.modifier?.weapon_id)||[],same=all.filter(v=>v.faction_id===ability.faction_id);
 // Some detachments reference weapons in a parent faction.
 const source=same.length===1?same[0]:all.length===1?all[0]:null;
 try{
  if(source&&fx.target==='this-model'&&Array.isArray(source.profiles)&&source.profiles.length&&source.profiles.length<=16){
   const rows=weaponProfiles(source);
   for(const w of rows)checkProfile(w,e.name);
   return {...info,granted:rows}
  }
 }catch{/* Keep other cards and flag this one grant instead of losing the pack. */}
 return {...info,brokenGrant:true}
}
function detachment(d,f,local,env){
 const name=detLabels[d.id]||tidy(d.name),did=f.id+'/det-'+d.id;
 const keys=d.id==='deathwatch-support'&&!d.enhancement_ids.length?['beacon-angelis-black-spear-task-force-deathwatch']:d.enhancement_ids;
 const enhancements=keys.map(k=>{
  const e=env.enh.get(k);
  const en=tidy(e.name),label=Object.keys(enhancementLabels).find(n=>k.startsWith(n+'-'));
  const spec=restriction(e,local,env.abilities,id=>env.names.get(id)||id);
  env.pack.eligibility[did+'|'+en]=spec;
  return {name:label?enhancementLabels[label]:en,en,points:e.cost,...enhancementFields(e,env)}
 });
 return {id:did,name,en:tidy(d.name),dp:d.detachment_points,missions:d.force_dispositions.map(k=>missionLabels[k]),
  unique:(d.tags||[]).join(','),enhancements}
}
function targets(u,local,env){
 const leads=[],supports=[];
 for(const a of env.joins.get(u.id)||[]){
  function add(ids,role){
   const list=role==='support'?supports:leads;
   for(const id of ids||[]){
    const guard=local.get(id);
    if(guard)list.push(tidy(guard.name))
   }
  }
  add(a.eligible_bodyguard_ids,u.attachment_role);
  if(a.eligible_bodyguard_keywords?.length)leads.push('Battleline Imperium Infantry');
  for(const g of a.conditional_groups||[])add(g.eligible_bodyguard_ids,g.role)
 }
 return {leads:unique(leads),supports:unique(supports)}
}
function makeUnit(u,local,env){
 const parent=fid(u.faction_id),slug=anchor(u),id=parent+'/'+slug,unitKey=key(parent,u.id);
 const getWeapon=k=>env.weapons.get(key(u.faction_id,k));
 for(const id of u.weapon_ids)if(!getWeapon(id))throw Error('找不到武器 · '+u.id+' / '+id);
 const weaponIds=new Set(u.weapon_ids),nameOf=k=>getWeapon(k)?weaponName(getWeapon(k)):env.gear.get(k)||k;
 const label=(unitLabels[u.id]||unitLabels[u.id.replace(/-black-templars$/,'')]||'').split('|');
 const name=label[0]||tidy(u.name),en=tidy(u.name);
 const prof=u.profiles.map(v=>({name:tidy(v.name||en),M:typeof v.M==='number'?v.M+'"':String(v.M??'-'),
  T:String(v.T),SV:v.Sv+'+',W:String(v.W),LD:v.Ld+'+',OC:String(v.OC??'-'),inv:v.invuln_sv||v.invuln_sv_ranged||v.invuln_sv_melee||0}));
 const join=targets(u,local,env),c={
  id,anchor:slug,faction:parent,name:en,source:'40kdc-data '+env.source.version,url:'',legendary:false,
  profiles:prof,invulnerable:unique(prof.filter(p=>p.inv).map(p=>p.inv+'+')),
  invulnerableNotes:u.profiles.some(p=>p.invuln_sv_ranged)?['Against ranged attacks only']:u.profiles.some(p=>p.invuln_sv_melee)?['Against melee attacks only']:u.id==='wyches'?['4+ against melee attacks']:[],
  ...(u.reviewSave?{reviewSave:true}:{}),
  weapons:[...weaponIds].flatMap(k=>weaponProfiles(getWeapon(k))),
  keywords:u.keywords.map(tag),factionKeywords:u.faction_keywords.map(tag),core:[],abilities:[],rules:[],
  composition:[],compositionOptions:[],equipment:[],leads:join.leads,options:[],wargearAbilities:[],abilityRefs:[]
 };
 if(u.faction_id==='adeptus-astartes')c.wing=(Array.isArray(u.conditional_keywords)&&u.conditional_keywords.find(x=>x?.required_faction_keyword==='Dark Angels'&&['Ravenwing','Deathwing'].includes(x.keyword))?.keyword)||'';
 if(env.pack.cardsById.has(id))throw Error('单位标识冲突 '+id);
 env.pack.cardsById.add(id);
 const seats=u.transport_capacity?.capacity,exclude=u.transport_capacity?.exclusion_keywords;
 if(c.keywords.includes('TRANSPORT')&&Number.isSafeInteger(seats)&&seats>0&&seats<=500){
  c.transportSeats=seats;
  if(Array.isArray(exclude))c.transportExcluded=exclude.filter(s=>typeof s==='string'&&s.length<80).map(s=>s.toUpperCase())
 }
 for(const ref of u.ability_ids){
  const ruleId=ref?.id||ref,a=env.abilities.get(ruleId);
  if(!a){
   if(typeof ruleId==='string'&&ruleId)c.abilityRefs.push([ruleId,'','','',ruleId,'unit']);
   continue
  }
  const k=tidy(a.name),v=ref.value;
  // Keep the stable reference and per-unit parameters, not the rules prose.
  // Rules with the same name can mean different things even within a faction.
  const group=a.ability_type==='core'?'core':a.ability_type==='faction'||k==='Daughters of the Abyss'?'army':ref.wargear?'gear':'unit';
  c.abilityRefs.push([ruleId,typeof a.source_digest==='string'?a.source_digest.slice(0,16):'',String(v??''),String(ref.wargear||''),k,group]);
  if(a.ability_type==='core')c.core.push(k+(v!=null?' '+v+(ref.id==='feel-no-pain'?'+':''):''));
  else if(a.ability_type==='faction'||k==='Daughters of the Abyss')c.rules.push(k);
  else if(!ref.wargear)c.abilities.push(k)
 }
 if(u.game_version?.dataslate!==env.source.date)c.priceWarning=u.id==='wolf-guard-headtakers'?'该条目非当前价目，含猎狼的同人数分档需按正式价目表复核。':'该单位的来源日期与当前价目不一致，请复核分数。';
 const kit=sourceKit(c,env.layouts.get(key(u.faction_id,u.id)),nameOf,weaponIds);
 c.wargearAbilities=Object.values(kit.aux);
 const gear=(u.wargear_costs||[]).map(v=>{
  const en=nameOf(v.item_id);
  return {en,name:env.gearZh.get(norm(en))||en,points:v.cost}
 });
 const chapter=u.faction_keywords.map(k=>env.chapter.get(k)).find(Boolean);
 const sec=chapter||u.role||'Units';
 const entry={id:unitKey,section:sec,sectionEn:sec,name,en,costs:pricing(u.points),gear,...join,legends:false};
 const p=env.pack;
 p.cards.push(c);p.kits[id]=kit;p.links[unitKey]=id;
 for(const title of label)if(title&&!p.aliases.units[title])p.aliases.units[title]=id;
 return {entry,chapter,id,u}
}
function addEntry(f,v,prices=null,section=null){
 const {entry,id}=v,k=f.id+'/'+v.u.id+(section?'/ally':'');
 const item={...entry,id:k};
 if(prices?.length)item.costs=pricing(prices);
 if(section)item.section=item.sectionEn=section;
 f.units.push(item);
 return [k,id]
}
function examples(pack){
 // Intentionally small practice groups, not republished tournament lists.
 const sets=[
  ['adeptus-custodes','shield-captain','allarus-custodians','telemon-heavy-dreadnought'],
  ['space-marines','captain','intercessor-squad','storm-speeder-hammerstrike'],
  ['orks','warboss','boyz'],['chaos-space-marines','chaos-lord','legionaries'],
  ['tau-empire','cadre-fireblade','strike-team']
 ];
 return sets.map(([fid,...refs])=>{
  const f=pack.points.factions.find(f=>f.id===fid),d=f.detachments.find(x=>x.missions.includes('占领与坚守'))||f.detachments[0];
  const ids=refs.map(k=>fid+':'+fid+'/'+k);
  return {name:'实卡试算 · '+f.name,faction:f.name,ids,det:d.name,mission:d.missions[0]}
 })
}
export function convertSource(bundle,source=release,review){
 checkStructure(bundle);
 const b=scopeSource(bundle);
 checkIds(b);
 if(source.jsonSha===release.jsonSha||review)reviewedFields(b,source,review);
 const aliases=sourceAliases();
 const pack={format:'rosterlab:pack:1',id:sourceId,title:'实战数据',sourceVersion:source.version,
  points:{version:'11 版 · '+source.date+(source.version===release.version?'':' · '+source.version),date:source.date,factions:[]},cards:[],cardsById:new Set(),
  links:{},aliases,kits:{},eligibility:{},extraProfiles:{}};
 const fg=b.factions.filter(f=>!compliant.includes(factionLabels[f.id]));
 const groups=new Map(fg.map(f=>[f.id,{id:fid(f.id),name:factionLabels[f.id]||tidy(f.name),en:tidy(f.name),units:[],detachments:[]}]));
 const env={pack,source,joins:new Map(),chapter:new Map(),names:new Map(),gearZh:new Map(),
  weapons:new Map(b.weapons.map(w=>[key(w.faction_id,w.id),w])),
  gear:new Map(b.wargear.map(w=>[w.id,tidy(w.name)])),
  abilities:new Map(b.abilities.map(a=>[a.ability_id,a])),
  layouts:new Map(b.unit_compositions.map(c=>[key(c.faction_id,c.unit_id),c])),
  enh:new Map(b.enhancements.map(e=>[e.id,e]))
 };
 env.grants=new Map();
 const grantIds=new Set(b.abilities.filter(x=>x?.effect?.type==='weapon-grant').map(x=>x.effect.modifier?.weapon_id).filter(Boolean));
 for(const w of bundle.weapons)if(w&&grantIds.has(w.id)){
  if(!env.grants.has(w.id))env.grants.set(w.id,[]);
  env.grants.get(w.id).push(w)
 }
 for(const w of b.weapons)env.names.set(w.id,weaponName(w));
 for(const [k,en] of Object.entries(expandAliases(aliases).weapons))for(const n of en)if(!env.gearZh.has(norm(n)))env.gearZh.set(norm(n),k);
 for(const a of b.leader_attachments){
  if(!env.joins.has(a.leader_id))env.joins.set(a.leader_id,[]);
  env.joins.get(a.leader_id).push(a)
 }
 for(const f of b.factions){
  const name=factionLabels[f.id]||tidy(f.name);
  aliases.factions[name]=compliant.includes(name)?'space-marines':fid(f.id);
  if(compliant.includes(name)||supplements.includes(name))env.chapter.set(f.name,name)
 }
 const army=new Map(fg.map(f=>[f.id,new Map()]));
 for(const u of b.units)army.get(u.faction_id).set(u.id,u);
 const add=(...args)=>{const [k,id]=addEntry(...args);pack.links[k]=id};
 for(const [f,local]of army)for(const u of local.values()){
  let v;
  try{v=makeUnit(u,local,env)}catch(e){
   throw Error('单位 '+key(f,u.id)+' · '+(e instanceof TypeError?'配装或武器档位结构不兼容':e.message))
  }
  const host=groups.get(f);
  if(f==='adeptus-astartes'){
   if(!supplements.includes(v.chapter))add(host,v);
   for(const g of groups.values())if(supplements.includes(g.name)&&(!v.chapter||g.name===v.chapter)&&!u.excluded_faction_keywords?.includes(g.en)){
    // Chapter members use the current regular tier. The package also
    // contains different allied-only prices for some shared datasheets.
    add(g,v)
   }
  }else add(host,v);
  const ally=u.allied_points?.filter(p=>p.host_faction==='imperium');
  if(ally?.length)add(host,v,ally,'Every Model Has The Imperium Keyword')
 }
 const base=new Set(b.detachments.filter(d=>d.faction_id==='adeptus-astartes'&&normal(d)).map(d=>d.id));
 for(const d of b.detachments.filter(normal)){
  const common=compliant.includes(factionLabels[d.faction_id]);
  if(common&&base.has(d.id))continue;
  const f=groups.get(common?'adeptus-astartes':d.faction_id),local=army.get(supplements.includes(f.name)?'adeptus-astartes':common?'adeptus-astartes':d.faction_id);
  try{f.detachments.push(detachment({...d,enhancement_ids:d.enhancement_ids??[]},f,local,env))}
  catch(e){throw Error('团策 '+d.id+' · '+(e instanceof TypeError?'强化或任务结构不兼容':e.message))}
 }
 for(const f of groups.values()){
  f.units.sort((a,b)=>a.en.localeCompare(b.en,'en'));
  pack.points.factions.push(f)
 }
 for(const [k,ref] of [['gundrone','twin-pulse-carbine-drone'],['missiledrone','missile-pod-drone']]){
  const w=env.weapons.get(key('tau-empire',ref));
  if(w)pack.extraProfiles[k]=weaponProfiles(w)[0]
 }
 delete pack.cardsById;
 pack.presets=examples(pack);
 if(pack.cards.length<900||pack.points.factions.length<30||pack.cards.length!==b.units.length)
  throw Error('实战数据不完整，未切换。');
 return pack
}
