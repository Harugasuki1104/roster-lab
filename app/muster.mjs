// Core 25.03–25.04. Leave custom large games to their event pack.
export function dpBudget(limit){return limit<=1000?2:limit<=2000?3:Infinity}
export function overDP(limit,selected){
 return selected.reduce((n,d)=>n+d.dp,0)>dpBudget(limit)&&!(limit<=1000&&selected.length===1&&selected[0].dp===3)
}
export function gainsBattleline(c,det=[]){
 return c?.id==='orks/Gretchin'&&det.includes('矮精集群')
}
export function copyLimit(limit,c,det=[]){
 return c?.keywords.includes('EPIC HERO')?1:(limit<=1000?2:3)*(gainsBattleline(c,det)||c?.keywords.some(k=>['BATTLELINE','DEDICATED TRANSPORT'].includes(k))?2:1)
}
export function musterChecks(db,r,enh,titan,promoted=()=>false){
 const issues=new Set(),units=new Map();
 if(r.limit>2000)issues.add('自定义大规模对局的联军按第三档估算，团策与强化总额请按赛事包核对');
 if(new Set(r.det).size!==r.det.length)issues.add('不能重复选择同一团策');
 for(const u of r.units){
  for(const m of u.members){
   const c=db.card.get(m.cardId),entry=db.byId.get(m.pid);
   if(!c||!entry)continue;
   const n=(units.get(entry.en)||0)+1;
   units.set(entry.en,n);
   if(n>copyLimit(r.limit,c,r.det))issues.add(m.name+' · 超过同名单位上限 '+copyLimit(r.limit,c,r.det));
   if(m.warlord&&(!titan&&!c.keywords.includes('CHARACTER')&&!promoted(c,m,r.det)||c.keywords.includes('OFFICIO ASSASSINORUM')||c.anchor==='Jokaero-Weaponsmith'))issues.add(m.name+' · 不能担任主将');
  }
 }
 return [...issues]
}
