import {formationContext} from './formation.mjs';
import {createMember} from './catalog.mjs';
import {inspect} from './roster.mjs';

// Preview with the same roster checks used on import. Recompute on click so a
// stale modal or a forged selection cannot attach a second Support or Epic Hero.
export function joinCandidates(db,r,i,limitTo='',base=inspect(db,r)){
 const list=[],current=r.units[i];
 if(!current||current.members.length>=4)return list;
 const seen=new Set();
 for(const u of db.available(r.faction,r.det,true)){
  if(seen.has(u.pid)||limitTo&&u.pid!==limitTo||u.legends)continue;
  seen.add(u.pid);
  const stub={pid:u.pid,cardId:u.cardId},ctx=base.formation;
  const potential=current.members.some(m=>['领导','辅助'].some(t=>ctx.can(stub,m,t)||ctx.can(m,stub,t)));
  if(!potential)continue;
  const extra=createMember(db,u);
  const members=[...current.members.map(m=>({...m})),extra],units=r.units.slice();
  units[i]={...current,members};
  const trial={...r,units},next=formationContext(db,trial),roles=next.assign(members);
  if(!roles)continue;
  members.forEach((m,j)=>m.role=roles[j]);
  if(members.some((m,j)=>j<current.members.length&&current.members[j].role&&current.members[j].role!==m.role&&m.cardId!=='space-marines/Cato-Sicarius'))continue;
  const q=inspect(db,trial);
  if(q.total>r.limit||!q.fits.get(extra)?.ok||q.issues.some(s=>!base.issues.includes(s)))continue;
  if(q.lines.some((line,k)=>line.joint.some(s=>!base.lines[k].joint.includes(s))))continue;
  list.push({entry:u,role:extra.role,delta:q.total-base.total,group:units[i]})
 }
 return list
}
export function addAndJoin(db,r,i,pid){
 const pick=joinCandidates(db,r,i,pid).find(x=>x.entry.pid===pid);
 if(!pick)throw Error('当前单位、编组或剩余点数不允许这次联合');
 r.units[i]=pick.group
}

