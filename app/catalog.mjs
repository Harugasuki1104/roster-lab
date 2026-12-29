import {unitTitle,alternateNames,modelTitle,gearTitle,indexNames} from './labels-zh.mjs';
import {supportTurret} from './equipment-effects.mjs';
import {newEquipment} from './weapon-count.mjs';
import {expandAliases} from './gear-zh.mjs';
import {allyPool,nativeSection} from './allies.mjs';
import {identifyVariant} from './importer.mjs';
import {canonical,SPACE,isMarine,chapters,compliant,supplements,detOwner,chapterUnit} from './chapters.mjs';
export function norm(s){return String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'')}
export function simple(s){return s.replace(/[（(].*$/,'').trim()}
export function number(s){return parseInt(s,10)||0}
export function count(items){return items.reduce((n,x)=>n+x.count,0)}
export function uniq(xs,key=x=>x){return [...new Map(xs.map(x=>[key(x),x])).values()]}
export function catalog({id,points,cards,aliases,links={},kits={}}){
 const localize=id==='community-40kdc-11';
 if(localize)cards=cards.map(repairLegacyAnti);
 aliases=expandAliases(aliases);
 const card=new Map(cards.map(c=>[c.id,c])),byEn=new Map(),names=new Map(),byId=new Map(),wp=new Map();
 for(const [k,v] of Object.entries(aliases.units))if(!names.has(v))names.set(v,k);
 for(const [k,v] of Object.entries(aliases.weapons))for(const e of v)if(!wp.has(norm(e))||v.length===1&&aliases.weapons[wp.get(norm(e))].length>1)wp.set(norm(e),k);
 const list=points.factions,fa=new Map(list.map(f=>[f.id,f]));
 function factions(name){
  name=canonical(name);
  const f=list.find(f=>f.name===name||f.id===name||f.en===name),sm=fa.get('space-marines');
  return uniq([f,fa.get(aliases.factions[name]),...(['black-templars','blood-angels','dark-angels','deathwatch','space-wolves'].includes(f?.id)?[sm]:[])].filter(Boolean))
 }
 const families=list.map(f=>f.name).filter(n=>!supplements.includes(n));
 const allNames=uniq([...families,...(fa.has('space-marines')?chapters.filter(n=>!supplements.includes(n)||list.some(f=>f.name===n)):[])]);
 for(const c of cards){
  const k=norm(c.name);if(!byEn.has(k))byEn.set(k,[]);byEn.get(k).push(c)
 }
 const all=[];
 for(const f of list)for(const u of f.units){
  const cs=byEn.get(norm(u.en))||[];
  const c=card.get(links[u.id])||cs.find(c=>c.factionKeywords.some(k=>norm(k)===norm(f.en)))||card.get(aliases.units[f.name+u.name])||card.get(aliases.units[u.name])||cs.find(c=>c.faction===f.id)||cs.find(c=>c.faction===aliases.factions[f.name])||(cs.length===1?cs[0]:null);
  const gear=u.gear.map(g=>/^1\s+/.test(g.en)?{...g,en:g.en.replace(/^1\s+/,''),name:g.name.replace(/^1\s+/,'')}:g);
  const entry={...u,gear,fid:f.id,pid:f.id+':'+u.id,cardId:c?.id||'',label:names.get(c?.id)||u.name};
  if(localize&&c){
   const zh=unitTitle(u.en);
   if(zh!==u.en&&norm(entry.label)===norm(u.en))entry.label=zh;
   entry.alt=uniq([zh,...alternateNames(u.en)]).filter(v=>v&&v!==entry.label&&v!==entry.en);
   entry.gear=gear.map(e=>norm(e.name)===norm(e.en)?{...e,name:gearTitle(e.en,c)}:e)
  }
  all.push(entry);byId.set(entry.pid,entry)
 }
 // 同一价格表中的中文译名偶尔相同。保留官方 name，区分选择器与文本导出使用的 label。
 const labels=new Map();
 for(const u of all){
  const k=u.fid+'/'+norm(u.label);
  if(!labels.has(k))labels.set(k,[]);
  labels.get(k).push(u)
 }
 for(const group of labels.values())if(new Set(group.map(u=>u.cardId)).size>1){
  const common=group.every(u=>norm(u.en)===norm(group[0].en));
  for(const u of group)u.label+=' · '+(common?(u.legends?'传奇':'常规'):u.en)
 }
 // 价目表内的中文收费选项只对关联卡生效，不加入跨阵营通用别名。
 const pricedWeapons=Object.create(null);
 for(const u of all)for(const e of u.gear||[]){
  if(!u.cardId||!e.name||!e.en)continue;
  const table=pricedWeapons[u.cardId]??=Object.create(null);
  const names=table[e.name]??=[];
  if(!names.includes(e.en))names.push(e.en)
 }
 if(localize){
  const indexed=new Set();
  for(const u of all){
   if(!u.cardId||indexed.has(u.cardId))continue;
   indexed.add(u.cardId);
   indexNames(card.get(u.cardId),u,kits[u.cardId]?.aux,wp,pricedWeapons[u.cardId]??=Object.create(null))
  }
 }
 aliases={...aliases,pricedWeapons};
 const ruleContext={all,card,factions},cache=new Map();
 function allies(name,dets=[]){
  const key=JSON.stringify([name,dets]);
  if(!cache.has(key)){
   if(cache.size>100)cache.clear();
   cache.set(key,allyPool(ruleContext,name,dets))
  }
  return cache.get(key)
 }
 function units(name,dets=[]){
  name=canonical(name);
  const f=factions(name)[0];
  if(!f)return [];
  const pool=all.filter(u=>u.fid===f.id&&(!chapterUnit(u)||chapterUnit(u)===name)&&nativeSection(f.id,u,dets,card.get(u.cardId)));
  if(dets.includes('死亡守望支援'))pool.push(...allies(name,dets).filter(u=>u.ally.route==='watch'));
  return pool
 }
 function detachments(name){
  const f=factions(name)[0];
  return (f?.detachments||[]).filter(d=>!detOwner(d)||detOwner(d)===canonical(name))
 }
 function available(name,dets=[],cross=false){
  const allowed=units(name,dets);
  if(!cross)return allowed;
  return [...allowed,...allies(name,dets).filter(u=>u.ally.route!=='watch')]
 }
 function resolve(name,u,cardId,dets=[],items=[]){
  const target=norm(u);
  const match=entry=>cardId?entry.cardId===cardId:aliases.units[u]===entry.cardId||[entry.name,entry.en,entry.label,...(entry.alt||[])].some(x=>norm(x)===target);
  for(const pool of [units(name,dets),allies(name,dets),all]){
   const hits=pool.filter(match);
   if(!hits.length)continue;
   const ids=[...new Set(hits.map(e=>e.cardId))];
   if(ids.length===1)return hits[0];
   const chosen=identifyVariant(ids.map(id=>card.get(id)).filter(Boolean),items,aliases);
   return chosen?hits.find(e=>e.cardId===chosen.id):undefined
  }
 }
 return {points,cards,aliases,localize,card,all,allies,allNames,byId,names,wp,units,detachments,resolve,factions,available,families}
}
// Older cached community conversions lost the excluded target list on these
// three profiles. Fix the exact broken tags without touching the saved object.
function repairLegacyAnti(c){
 const names={'space-marines/Captain-Titus':['Master-crafted Chainsword'],'aeldari/Stonesinger':['Stone Stave','Venomcrest Spit']};
 if(!Object.hasOwn(names,c.id)||!/^40kdc-data 1[.]6[.][23]$/.test(c.source))return c;
 let changed=false;
 const weapons=c.weapons.map(w=>{
  if(!names[c.id].includes(w.name)||!w.traits?.some(t=>/^Anti-undefined [23]\+$/.test(t)))return w;
  changed=true;
  const traits=w.traits.map(t=>t.replace(/^Anti-undefined /,'Anti-Non-Monster/Vehicle '));
  return {...w,traits,name_traits:[w.name,...traits].join(' ')}
 });
 return changed?{...c,weapons}:c
}
export function profiles(card){
 const out=new Map(),declared=new Set((card?.equipment||[]).map(e=>norm(e.name)));
 for(const [i,w] of (card?.weapons||[]).entries()){
  // 仅拆开两侧有空格的档位分隔符，保留 Twin-linked 等名称内的连字符。
  const name=w.name.split(/\s+[-–—]\s+/)[0].trim();
  const key=norm(name);if(!out.has(key))out.set(key,{key,name,indices:[]});out.get(key).indices.push(i)
 }
 // 少数卡将默认武器写成“武器 - 档名”。使用其全名查找，同时保留可切换的同组档。
 for(const group of out.values()){
  if(declared.has(group.key))continue;
  const specific=group.indices.map(i=>card.weapons[i].name).filter(name=>declared.has(norm(name)));
  if(specific.length===1)group.key=norm(specific[0])
 }
 return [...out.values()]
}
export function findProfile(card,name){
 const k=norm(name),roles=card?.composition||[],matches=roles.filter(p=>norm(modelTitle(p.name))===k);
 const profile=(roles.find(p=>norm(p.name)===k)||(matches.length===1?matches[0]:null))?.profile;
 if(profile!=null)return profile;
 return Math.max(0,(card?.profiles||[]).findIndex(p=>p.name&&p.name.split(',').some(x=>norm(x)===k)))
}
export function defaults(db,m){
 const c=db.card.get(m.cardId),ws=profiles(c);
 const gear=[];
 for(const e of c?.equipment||[]){
  const people=e.carrier==='*'?count(m.models):count(m.models.filter(p=>norm(p.name)===norm(e.carrier)));
  if(!people)continue;
  const match=ws.find(w=>w.key===norm(e.name)),charge=db.byId.get(m.pid)?.gear?.find(g=>norm(g.en)===norm(e.name));
  const translated=db.wp.get(norm(e.name)),candidates=db.aliases.weapons[translated]||[];
  const ambiguous=candidates.length>1&&ws.filter(w=>candidates.some(n=>norm(n)===w.key)).length>1;
  const exact=ambiguous?Object.entries(db.aliases.weapons).find(([,v])=>v.length===1&&norm(v[0])===norm(e.name))?.[0]:translated;
  const label=db.localize?gearTitle(e.name,c):e.name;
  const name=label!==e.name?label:exact||charge?.name||match?.name||e.name;
  gear.push(newEquipment(c,{name,count:e.fixed?e.n:people*e.n,carrier:e.carrier==='*'?'':e.carrier,charge:c.anchor==='Gladiator-Valiant-1'&&norm(e.name)==='multimelta'?0:charge?.points||0,indices:match?.indices||[],unknown:!match&&!e.auxiliary&&!charge&&!db.aliases.auxiliary.includes(name)&&!c.wargearAbilities?.some(k=>norm(simple(k))===norm(e.name))}))
 }
 const turret=supportTurret(c);
 if(turret)gear.push({name:db.localize?gearTitle(turret.name,c):turret.name,indices:[c.weapons.indexOf(turret)],count:1,carrier:c.composition[0].name,charge:0,unknown:false});
 return gear
}
export function createMember(db,u){
 const c=db.card.get(u.cardId);
 let models=(c?.composition||[]).map(p=>({name:p.name,count:p.default??p.min,profile:findProfile(c,p.name)})).filter(p=>p.count);
 if(!models.length)models=[{name:u.label,count:u.costs?.[0]?.n||1,profile:0}];
 const m={name:u.label,pid:u.pid,cardId:u.cardId,models,role:'',warlord:false,upgrades:[],notes:[],override:null};
 m.gear=defaults(db,m);
 return m
}
