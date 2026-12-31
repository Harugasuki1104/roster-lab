import {norm,count,createMember} from './catalog.mjs';
import {searchable} from './labels-zh.mjs';
import {copyLimit,gainsBattleline} from './muster.mjs';
import {mandatoryFor,syncMandatory} from './upgrades.mjs';
import {price,inspect} from './roster.mjs';

// HQ is a browsing shortcut, never an eligibility check for leading a unit,
// carrying enhancements or being the Warlord. A chapter may replace section.
export const typeFilters=[['VEHICLE','载具'],['INFANTRY','步兵'],['MOUNTED','骑乘'],['MONSTER','巨兽'],['BATTLELINE','兵线']];
export function pickTags(entry,card,det=[]){
 const keys=new Set((card?.keywords||[]).map(k=>String(k).trim().toUpperCase()));
 const section=norm(entry.sectionEn||entry.section);
 const hq=keys.has('CHARACTER')||keys.has('EPIC HERO')||keys.has('HQ')||
  ['character','epichero','hq','人物','角色','史诗英雄'].includes(section)||
  !!entry.leads?.length||!!entry.supports?.length;
 if(section==='battleline'||gainsBattleline(card,det))keys.add('BATTLELINE');
 return [hq?'hq':'nonhq',...typeFilters.map(([key])=>key).filter(k=>keys.has(k))]
}
export function toggleTag(tags,key){
 if(!key)return tags.filter(k=>k!=='hq'&&k!=='nonhq');
 if(tags.includes(key))return tags.filter(k=>k!==key);
 if(key==='hq'||key==='nonhq')return [...toggleTag(tags,''),key];
 return typeFilters.some(([k])=>k===key)?[...tags,key]:tags
}
export function filterChoices(choices,{tags=[],query='',legends=false,allies=false,group=''}={}){
 const q=norm(query);
 return choices.filter(x=>!!x.entry.ally===allies&&(legends||!x.entry.legends)&&
  (!allies||!group||x.entry.ally.route===group)&&tags.every(k=>x.tags.includes(k))&&
  (!q||x.search.includes(q)))
}

// Selections are private to the sheet. Removing one never touches an existing
// team, and dismissing the sheet (including Android Back) needs no rollback.
export function rosterPick(db,roster,replace=null){
 const draft=structuredClone(roster),{faction,det}=draft;
 if(replace){
  const team=draft.units[replace.i];
  team.members.splice(replace.j,1);
  if(!team.members.length)draft.units.splice(replace.i,1)
 }
 const offset=draft.units.length;
 const pool=[...db.units(faction,det).filter(u=>!u.ally),...db.allies(faction,det)];
 const byPid=new Map(pool.map(entry=>[entry.pid,{
  entry,tags:pickTags(entry,db.card.get(entry.cardId),det),
  search:norm([searchable(entry),entry.section,entry.ally?.label].join(' '))
 }]));
 const choices=[...byPid.values()];
 let summary,quotes,quantities,copies,ordinals,subtotals;
 function refresh(){
  syncMandatory(db,draft);
  summary=inspect(db,draft);
  quotes=new Map();quantities=new Map();copies=new Map();ordinals=new Map();subtotals=new Map();
  for(const [i,unit]of draft.units.entries())for(const m of unit.members){
   const e=db.byId.get(m.pid);
   if(!e)continue;
   if(i>=offset){
    quantities.set(e.pid,(quantities.get(e.pid)||0)+1);
    subtotals.set(e.pid,(subtotals.get(e.pid)||0)+summary.cost.get(m).value)
   }
   copies.set(e.en,(copies.get(e.en)||0)+1);
   ordinals.set(e.pid,(ordinals.get(e.pid)||0)+1)
  }
 }
 function quote(pid){
  if(quotes.has(pid))return quotes.get(pid);
  const u=byPid.get(pid)?.entry;
  if(!u)throw Error('当前阵营或团策不能加入此单位');
  const c=db.card.get(u.cardId),m=createMember(db,u),ordinal=(ordinals.get(pid)||0)+1;
  const t=price(u,count(m.models),ordinal,m.models);
  const points=(t?.points??u.costs[0]?.points??0)+m.gear.reduce((sum,g)=>sum+g.charge*g.count,0)+
   (mandatoryFor(c,summary.upgrades.available)?.points||0);
  const limit=copyLimit(draft.limit,c,det);
  let reason='';
  if(u.ally)reason=summary.allies.reason(u,points)||(points>draft.limit?'高于战斗规模':'');
  if(!reason&&c&&(copies.get(u.en)||0)>=limit)reason=limit===1?'史诗英雄已选':'同名上限 '+limit+' 队';
  const quantity=quantities.get(pid)||0;
  const info={points,reason,quantity,subtotal:subtotals.get(pid)||0,existing:ordinal-1-quantity};
  quotes.set(pid,info);return info
 }
 function member(pid){
  const {reason}=quote(pid);
  if(reason)throw Error(reason);
  return createMember(db,byPid.get(pid).entry)
 }
 function adjust(pid,delta){
  if(replace)throw Error('更换数据卡时请直接选择一项');
  if(delta===1)draft.units.push({members:[member(pid)]});
  else if(delta===-1){
   const idx=draft.units.map(u=>u.members[0]?.pid).lastIndexOf(pid);
   if(idx<offset)return;
   draft.units.splice(idx,1)
  }else return;
  refresh()
 }
 refresh();
 return {choices,quote,adjust,member,get summary(){return summary},get size(){return draft.units.length-offset},
  selected:()=>[...quantities.keys()].map(pid=>byPid.get(pid)),
  pending:()=>draft.units.slice(offset)}
}
