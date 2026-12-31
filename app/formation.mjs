import {memberTitle} from './labels-zh.mjs';
import {norm,count} from './catalog.mjs';
// Core 19.01, 24.22, 24.34 and 25.04. The FAQ gives the current Munitorum
// Field Manual priority. Do not treat every Character as a potential Leader.
const names=new WeakMap();
function targets(e){
 if(!e)return {leader:[],support:[]};
 if(!names.has(e))names.set(e,{leader:e.leads.map(norm),support:e.supports.map(norm)});
 return names.get(e)
}
export function formationContext(db,r){
 const hasCalgar=r.units.some(u=>u.members.some(m=>/^Marneus Calgar\b/i.test(db.byId.get(m.pid)?.en||'')));
 const cache=new Map();
 function info(m){
  if(cache.has(m))return cache.get(m);
  const entry=db.byId.get(m.pid),c=db.card.get(m.cardId),id=c?.anchor;
  let {leader,support}=targets(entry);
  if(id==='Cato-Sicarius'){
   if(hasCalgar)leader=[];else support=[]
  }
  // Some old Legends do not have populated fields in the price list.
  if(entry?.legends&&!leader.length&&!support.length&&c?.leads.length){
   if(c.core.some(v=>/^Support\b/.test(v)))support=c.leads.map(norm);
   else if(c.core.some(v=>/^Leader\b/.test(v)))leader=c.leads.map(norm)
  }
  const must=!!support.length&&!leader.length||!!c?.core.some(v=>/^Support\b/.test(v));
  const item={c,entry,id,leader,support,must,valid:!!entry&&c&&c.id===entry.cardId};
  cache.set(m,item);return item
 }
 function can(m,guard,role){
  const who=info(m),g=info(guard);
  if(m===guard||!who.valid||!g.valid)return false;
  const ids=role==='领导'?who.leader:role==='辅助'?who.support:[];
  return ids.some(t=>t===norm(g.entry.en)||t===norm(g.c.name)||
   who.entry.legends&&t===norm(g.id)||
   t==='battlelineimperiuminfantry'&&['BATTLELINE','IMPERIUM','INFANTRY'].every(k=>g.c.keywords.includes(k)))
 }
 // Some cards explicitly allow two Leaders. They still have to be named in the
 // current targeting list. The exceptions do not create a second Support slot.
 function allowedPair(guard,leaders){
  if(leaders.length<=1)return true;
  if(leaders.length!==2)return false;
  const ids=leaders.map(m=>info(m).id),g=info(guard).id;
  const has=k=>leaders.some(m=>info(m).c?.keywords.includes(k));
  if(['Cadian-Shock-Troops','Catachan-Jungle-Fighters','Death-Korps-of-Krieg','Tempestus-Scions'].includes(g))return !leaders.every(m=>info(m).c?.keywords.includes('COMMAND SQUAD'));
  if(ids[0]===ids[1])return false;
  if(g==='Kroot-Carnivores')return count(guard.models)===20;
  if(g==='Plague-Marines')return ids.some(id=>['Biologus-Putrifier','Foul-Blightspawn','Icon-Bearer','Noxious-Blightbringer','Plague-Surgeon','Tallyman'].includes(id));
  if(g==='Death-Riders'&&ids.includes('Death-Rider-Commissar'))return ids.some(id=>['Death-Rider-Squadron-Commander','Lord-Marshal-Dreir','Lord-Solar-Leontus'].includes(id));
  if(g==='Inquisitorial-Agents'&&ids.includes('Jokaero-Weaponsmith'))return has('INQUISITOR');
  return ids.includes('Vargard-Obyron')&&ids.includes('Nemesor-Zahndrekh')
 }
 function errors(ms,roles=ms.map(m=>m.role)){
  if(!ms.length)return [];
  const bad=[];
  if(ms.length===1){
   const m=ms[0],type=info(m);
   if(type.must)bad.push(memberTitle(m)+' 是辅助，必须加入可支持的护卫单位');
   else if(roles[0])bad.push(memberTitle(m)+' 单独编队时不能保留联合分工');
   return bad
  }
  const select=role=>ms.filter((m,i)=>roles[i]===role);
  const gs=select('护卫'),lead=select('领导'),help=select('辅助');
  if(ms.some((m,i)=>!['护卫','领导','辅助'].includes(roles[i])))bad.push('联合成员须明确分工');
  if(gs.length!==1)bad.push('联合单位需要且仅能有一支护卫队');
  if(help.length>1)bad.push('每支护卫最多加入一个辅助单位');
  if(ms.reduce((n,m)=>n+m.upgrades.length,0)>1)bad.push('联合单位合计最多一项强化或升级');
  if(gs.length===1){
   const g=gs[0];
   if(!allowedPair(g,lead))bad.push('领导名额已占用，当前护卫不允许该领导组合');
   if(info(g).must)bad.push(memberTitle(g)+' 是辅助，不能担任护卫');
   for(const [i,m]of ms.entries())if(m!==g&&!can(m,g,roles[i])){
    const type=info(m);
    let why=memberTitle(m)+' 不能作为'+(roles[i]||'该角色')+'加入'+memberTitle(g);
    if(type.id==='Cato-Sicarius')why+='（'+(hasCalgar?'有卡尔加时须占辅助位':'无卡尔加时须占领导位')+'）';
    else if(roles[i]==='领导'&&type.must)why+='，此单位须占辅助位';
    bad.push(why)
   }
  }
  return [...new Set(bad)]
 }
 // Find a legal assignment without relying on which side initiated the join.
 function assign(ms){
  if(!ms.length)return [];
  if(ms.length===1)return info(ms[0]).must?null:[''];
  if(ms.length>4)return null;
  const options=[];
  for(const g of ms){
   const choices=ms.map(m=>m===g?['护卫']:['领导','辅助'].filter(role=>can(m,g,role)));
   if(choices.some(row=>!row.length))continue;
   function next(roles){
    if(roles.length===ms.length){
     if(!errors(ms,roles).length)options.push(roles);
     return
    }
    for(const v of choices[roles.length])next([...roles,v])
   }
   next([])
  }
  const score=xs=>xs.reduce((a,t,i)=>a+Number(t===ms[i].role),0);
  return options.sort((a,b)=>score(b)-score(a))[0]||null
 }
 function moves(i,j){
  const source=r.units[i],m=source?.members[j];if(!m)return [];
  const left=source.members.filter(x=>x!==m),old=assign(left);
  if(!old)return [];
  const choices=[];
  if(left.length&&assign([m]))choices.push({to:-1,old,roles:[''],role:'',text:'拆出为独立单位'});
  for(const [to,unit]of r.units.entries()){
   if(i===to)continue;
   const combined=[...unit.members,m],roles=assign(combined);
   if(!roles)continue;
   const role=roles.at(-1),label=unit.members.map(memberTitle).join('＋');
   const action=role==='护卫'?'担任护卫':role==='辅助'?'作为辅助':'作为领导';
   choices.push({to,old,roles,role,text:action+' · '+(to+1)+' '+label})
  }
  return choices
 }
 return {info,hasCalgar,can,errors,assign,moves}
}
export function moveMember(db,r,i,j,to){
 const ctx=formationContext(db,r),choice=ctx.moves(i,j).find(x=>x.to===to);
 if(!choice)throw Error('无法进行这次联合或拆分，请核对携带强化、护卫名单和剩余名额');
 const source=r.units[i],dest=r.units[to]||{members:[]};
 const [m]=source.members.splice(j,1);dest.members.push(m);
 for(const [k,x]of source.members.entries())x.role=choice.old[k];
 for(const [k,x]of dest.members.entries())x.role=choice.roles[k];
 if(to<0)r.units.splice(i+1,0,dest);
 if(!source.members.length){
  if(source.ride&&!dest.ride&&!dest.vehicleKey)dest.ride={vehicle:source.ride.vehicle,fire:source.ride.fire};
  r.units.splice(i,1)
 }
 return r.units.indexOf(dest)
}
export function fixRoles(db,r,i){
 const ms=r.units[i].members,roles=formationContext(db,r).assign(ms);
 if(!roles)throw Error('当前成员无法组成合法联合单位');
 ms.forEach((m,j)=>m.role=roles[j])
}

