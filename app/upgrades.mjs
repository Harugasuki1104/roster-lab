import {conditionText,enhancementInfo,sameEnhancement,wingFor} from './enhancement-info.mjs';
import {eligibility} from './registry.mjs';
import {simple,norm} from './catalog.mjs';
import {allyUpgrade} from './allies.mjs';
const canonical=s=>norm(String(s).normalize('NFKD'));
const tags=new WeakMap();
function facts(c){
 if(!tags.has(c))tags.set(c,new Set([...c.keywords,...c.factionKeywords,c.name].map(canonical)));
 return tags.get(c)
}
function matches(s,pool){
 // Multiword keywords must stay intact, e.g. COMMAND SQUAD and JUMP PACK.
 const words=s.split(' ');
 function at(i){
  if(i===words.length)return true;
  for(let j=words.length;j>i;j--)if(pool.has(canonical(words.slice(i,j).join(' ')))&&at(j))return true;
  return false
 }
 return at(0)
}
export function choicesFor(d){
 return d.enhancements.map(v=>{
  const spec=eligibility[d.id+'|'+v.en]||eligibility[d.id.split('/').at(-1)+'|'+v.en];
  return {...v,name:simple(v.name),det:d.name,detId:d.id,spec,...enhancementInfo(d,v),mandatory:!!spec?.mandatory}
 })
}
export function availableUpgrades(db,r){
 return db.detachments(r.faction).filter(d=>r.det.includes(d.name)).flatMap(choicesFor)
}
export {conditionText};
const banned=/^(?:Transcendent-C-tan|Damned-Legionnaires|Exalted-Flamer|Ogryn-Bodyguard|Cyberwolf|(?:Chaos-)?Acastus-Knight-(?:Porphyrion|Asterius)|Wolf-Guard-Pack-Leader.*)$/i;
const patronName={'恐虐':'KHORNE','奸奇':'TZEENTCH','纳垢':'NURGLE','色孽':'SLAANESH','混沌统合':'CHAOS UNDIVIDED'};
export function marksFor(c,dets){
 if(!c||!dets.includes('魔契狂信徒')||!c.factionKeywords.includes('HERETIC ASTARTES')||c.keywords.includes('EPIC HERO')||Object.values(patronName).some(x=>c.keywords.includes(x)))return [];
 return Object.keys(patronName).filter(x=>x!=='恐虐'||!c.keywords.includes('PSYKER'))
}
export function promotion(c,dets){
 if(!c)return null;
 if(dets.includes('地底突袭')&&c.anchor==='Trygon')return {label:'Trygon',cap:2};
 if(dets.includes('钢铁重锤')&&c.faction==='astra-militarum'&&c.keywords.includes('TITANIC'))return {label:'TITANIC',cap:Infinity};
 if(dets.includes('战犬猎群骑士队')&&c.faction==='chaos-knights'&&c.keywords.includes('WAR DOG'))return {label:'WAR DOG',cap:3,required:3};
 return null
}
export function promoted(c,m,dets){return !!(m?.asCharacter&&promotion(c,dets))}
export function checkTarget(c,e,m,link,dets=[]){
 if(!c||!e.spec)return '缺少适用条件，暂不可选';
 if(e.brokenGrant)return '强化武器的数据不完整，请核对数据版本';
 if(link&&!allyUpgrade(link,c,e))return '联军无法携带该强化';
 if(!e.mandatory&&banned.test(c.anchor))return '本数据卡明确禁止获得强化或升级';
 if(!e.mandatory&&!e.spec.corsair){
  if(c.keywords.includes('EPIC HERO'))return '史诗英雄不能作为强化的持有者';
  if(!e.upgrade&&!c.keywords.includes('CHARACTER')&&!promoted(c,m,dets))return '此强化仅限角色'
 }
 let f=facts(c);const rule=e.spec,wing=wingFor(c,m,e);
 if(wing)f=new Set([...f,canonical(wing)]);
 if(c.anchor==='Scout-Sentinels'||c.anchor==='Chaos-Spawn'||c.faction==='death-guard'||m?.asCharacter||m?.mark){
  f=new Set(f);
  if(c.anchor==='Scout-Sentinels')f.add('scoutsentinel');
  if(c.anchor==='Chaos-Spawn')f.add('spawn');
  if(c.faction==='death-guard'&&/^(?:Foetid-Bloat-drone(?:-with-Heavy-Blight-Launcher)?|Helbrute|Myphitic-Blight-hauler)$/i.test(c.anchor))f.add('contagionengine');
  if(promoted(c,m,dets))f.add('character');
  if(m?.mark&&marksFor(c,dets).includes(m.mark))f.add(canonical(patronName[m.mark]))
 }
 if(rule.not?.some(x=>matches(x,f))||!rule.any.some(x=>matches(x,f)))return '仅限 '+conditionText(e);
 if(rule.ability&&!c.core.some(v=>v.startsWith(rule.ability)))return '仅限 '+conditionText(e);
 if(rule.weapon&&!(m?.gear||[]).some(g=>g.indices.some(i=>canonical(c.weapons[i]?.name.split(/\s+[-–—]\s+/)[0])===canonical(rule.weapon))))return '仅限 '+conditionText(e);
 return ''
}
export function capOf(e){return e.spec?.max??(e.upgrade&&!/one per army/i.test(e.en)?3:1)}
export function mandatoryFor(c,available){
 return available.find(e=>e.mandatory&&!checkTarget(c,e))
}
export function syncMandatory(db,r,available=availableUpgrades(db,r)){
 for(const m of r.units.flatMap(u=>u.members)){
  const e=mandatoryFor(db.card.get(m.cardId),available);
  m.upgrades=m.upgrades.filter(t=>!t.autoAbility||t.name===e?.name);
  if(e&&!m.upgrades.some(t=>sameEnhancement(e,t)))m.upgrades.push({name:e.name,points:e.points,detId:e.detId,autoAbility:true})
 }
 return r
}


export function upgradeStatus(db,r,available,allies,total){
 const counts=new Map(),held=new Map(),rows=new Map(),issues=new Set(),who=new Map(),equipmentAdvice=new Set();
 const cap=r.limit<=1000?2:r.limit<=2000?4:Infinity;
 const report=(m,s)=>{
  const msg=m.name+' · '+s;
  issues.add(msg);rows.get(m).push(s)
 };
 for(const group of r.units){
  let n=0;
  for(const m of group.members){
   rows.set(m,[]);
   const c=db.card.get(m.cardId),link=allies.byPid.get(m.pid);if(!c)continue;
   const as=promotion(c,r.det),mark=marksFor(c,r.det);
   if(mark.length&&!mark.includes(m.mark))report(m,'请选择魔契狂信徒的混沌印记');
   if(as&&m.asCharacter){
    const amount=(who.get(as.label)||0)+1;who.set(as.label,amount);
    if(amount>as.cap)report(m,as.label+' 获得角色关键词的名额最多 '+as.cap+' 个')
   }
   const compulsory=mandatoryFor(c,available);
   if(compulsory&&!m.upgrades.some(x=>sameEnhancement(compulsory,x)))report(m,'当前团策须计入 '+compulsory.name+' 的 '+compulsory.points+' 分');
   for(const up of m.upgrades){
    const name=simple(up.name),entries=available.filter(e=>sameEnhancement(e,up));
    if(!entries.length){report(m,name+' 不属于已选团策');continue}
    const priced=entries.filter(e=>e.points===up.points),pool=priced.length?priced:entries;
    const e=pool.find(v=>!checkTarget(c,v,m,link,r.det))||pool[0];
    held.set(up,e);
    if(!priced.length)report(m,name+' 应计 '+e.points+' 分，当前为 '+up.points+' 分');
    const reason=checkTarget(c,e,m,link,r.det);
    if(reason){
     report(m,name+' · '+reason);
     // Keep the purchased item and the current inventory even if its
     // prerequisite weapon has since been removed. Report it at muster.
     if(e.spec?.weapon&&!checkTarget(c,{...e,spec:{...e.spec,weapon:null}},m,link,r.det))
      equipmentAdvice.add(m.name+' · '+name+' · '+reason)
    }
    if(!e.mandatory){
     n++;
     const times=(counts.get(e.name)||0)+1;counts.set(e.name,times);
     if(times>capOf(e))report(m,name+' · 全军限 '+capOf(e)+' 份')
    }
   }
  }
  if(n>1)report(group.members[0],'每个单位（含联合单位）最多携带一项强化或升级')
 }
 if(r.det.includes('战犬猎群骑士队')&&who.get('WAR DOG')!==3)issues.add('战犬猎群骑士队需要指定 3 个战犬单位获得角色关键词');
 if(counts.size>cap)issues.add('全军强化与升级共 '+counts.size+' 种，超过 '+cap+' 种上限');
 function reason(m,group,e){
  const c=db.card.get(m.cardId),link=allies.byPid.get(m.pid);
  if(!e||e.mandatory)return '由团策自动计入';
  if(group.members.some(x=>x.upgrades.some(t=>!held.get(t)?.mandatory)))return '单位已有强化或升级';
  const nope=checkTarget(c,e,m,link,r.det);if(nope)return nope;
  const n=counts.get(e.name)||0;
  if(n>=capOf(e))return '全军限 '+capOf(e)+' 份';
  if(!n&&counts.size>=cap)return '已达全军 '+cap+' 种上限';
  if(total+e.points>r.limit&&m.override==null)return '超出军表分数上限';
  return ''
 }
 return {counts,cap,available,rows,issues:[...issues],blocking:[...issues].filter(x=>!equipmentAdvice.has(x)),equipmentAdvice,held,reason,who}
}


function clearGrantPreference(m,e){
 if(!Array.isArray(m.meleeChoices)||!e?.granted?.some(w=>w.range==='Melee'&&!w.traits.includes('EXTRA ATTACKS')))return;
 const needle=JSON.stringify('up:'+e.ruleId);
 m.meleeChoices=m.meleeChoices.filter(p=>!p?.key?.includes(needle));
 if(!m.meleeChoices.length)delete m.meleeChoices
}
export function addEnhancement(a,group,m,index){
 const e=a.available[index];
 if(!e||!group.members.includes(m))throw Error('强化或持有者已变更，请重新选择');
 const reason=a.reason(m,group,e);
 if(reason)throw Error(reason);
 m.upgrades.push({name:e.name,detId:e.detId,points:e.points});
 clearGrantPreference(m,e)
}
export function removeEnhancement(a,c,m,index){
 const e=a.held.get(m.upgrades[index]);
 if(e?.mandatory&&mandatoryFor(c,a.available)===e)return;
 m.upgrades.splice(index,1);
 clearGrantPreference(m,e)
}
