import {forgetRide} from './transport.mjs';
import {searchable,memberTitle} from './labels-zh.mjs';
import {createMember,count,norm} from './catalog.mjs';
import {empty,inspect} from './roster.mjs';
import {refreshCosts} from './snapshot.mjs';
import {fixRoles} from './formation.mjs';
import {joinCandidates,addAndJoin} from './join-candidates.mjs';
import {overDP} from './muster.mjs';
import {adjustItem,resizeLoose} from './kit-steps.mjs';
import {fitMember} from './kit-fit.mjs';
import {resized,writePlan,applyChange,resetPlan} from './kit-edit.mjs';
import {compilePair,compileSide} from './match.mjs';
import {duelKernel} from './duel-engine.mjs';

export function duelSide(r=null,origin=''){
 return {r,origin,order:[],counts:{}}
}
export function selectEntry(db,faction,pid){
 const u=db.units(faction).find(u=>u.pid===pid&&!u.legends&&db.card.has(u.cardId));
 if(!u)throw Error('当前阵营无法选择这个单位');
 const r=empty(u.label,faction);
 r.units.push({members:[createMember(db,u)]});
 return duelSide(refreshCosts(db,r))
}
export function copyGroup(db,roster,index){
 const unit=roster?.units[index];
 if(!unit?.members?.length)throw Error('军表中的编组已变更');
 const r=empty(roster.name,roster.faction,roster.limit);
 r.units=[forgetRide(structuredClone(unit))];r.det=roster.det.slice();r.mission=roster.mission;
 return duelSide(refreshCosts(db,r),roster.name)
}
export function allChoices(db){
 const map=new Map(),unique=new Map();
 for(const faction of db.allNames){
  const list=[];
  for(const u of db.units(faction)){
   if(!u.cardId||u.legends)continue;
   const item={faction,u,name:u.label,tip:u.en,find:norm(searchable(u)),fee:u.costs[0]?.points};
   list.push(item);if(!unique.has(u.cardId))unique.set(u.cardId,item)
  }
  if(list.length)map.set(faction,list)
 }
 return {map,all:[...unique.values()]}
}
export function joinChoices(db,side){
 if(!side.r)return [];
 return joinCandidates(db,side.r,0).map(({entry:u,role,delta})=>({
  u,name:u.label,tip:u.en,faction:side.r.faction,find:norm(searchable(u)),role,fee:delta
 }))
}
export function joined(db,side,pid){
 const r=structuredClone(side.r);
 addAndJoin(db,r,0,pid);
 return duelSide(refreshCosts(db,r),side.origin)
}
export function withoutMember(db,side,j){
 const r=structuredClone(side.r),ms=r.units[0].members;
 if(!ms[j])throw Error('找不到该成员');
 ms.splice(j,1);
 if(!ms.length)return duelSide();
 if(ms.length===1)ms[0].role='';else fixRoles(db,r,0);
 return duelSide(refreshCosts(db,r),side.origin)
}
export function detReason(db,r,d){
 if(r.det.includes(d.name))return '';
 const selected=db.detachments(r.faction).filter(t=>r.det.includes(t.name));
 if(d.unique&&selected.some(x=>x.unique===d.unique))return '同类互斥';
 if(overDP(r.limit,[...selected,d]))return 'DP 不足';
 return ''
}
export function changeDet(db,r,name,checked){
 const d=db.detachments(r.faction).find(d=>d.name===name);
 if(!d||checked&&detReason(db,r,d))throw Error('当前阵营、团策类别或剩余 DP 不允许此次选择');
 if(!checked&&r.units[0].members.some(m=>m.upgrades.some(e=>!e.autoAbility&&e.detId===d.id)))throw Error('请先移除该团策授予的强化');
 r.det=r.det.filter(n=>n!==name);
 if(checked)r.det.push(name);
 refreshCosts(db,r)
}
export function gearChange(db,r,j,op,v,arg){
 const member=r.units[0]?.members[j],trial=structuredClone(member);
 if(!trial)throw Error('请先选择成员');
 const fit=fitMember(db,member);
 if(op==='kitstep')adjustItem(db,trial,v);
 else if(op==='kitsize'&&fit.loose)resizeLoose(db,trial,fit.kit.sizes[v]);
 else if(op==='pick'){
  const g=trial.gear[v];
  if(!g||arg!==-1&&!g.indices.includes(arg))throw Error('该武器没有这个档位');
  g.pick=arg
 }else{
  let plan;
  if(op==='resetgear')plan=resetPlan(db,member);
  if(op==='kitsize'&&fit.plan&&fit.kit.sizes[v])plan=resized(fit.plan,fit.kit.sizes[v]);
  if(op==='kitapply'&&fit.plan&&v&&arg>=1&&arg<=v.max)plan=applyChange(fit.plan,v,arg);
  if(!plan)throw Error('这项配装超出限额，请重新选择');
  writePlan(db,trial,plan)
 }
 const ctx=inspect(db,r).formation;
 const errors=ctx.errors(r.units[0].members.map(x=>x===member?trial:x));
 if(errors.length&&!ctx.errors(r.units[0].members).length)throw Error(errors[0]);
 r.units[0].members[j]=trial;refreshCosts(db,r)
}
export function sideWeapons(side,unit){
 const rows=unit.weapons.map((w,i)=>({...w,idx:i,limit:w.n,n:Math.max(0,Math.min(w.n,side.counts[i]??w.n))}));
 const indices=[...new Set([...side.order,...rows.map(w=>w.idx)])];
 return indices.map(i=>rows[i]).filter(Boolean)
}
export function planDuel(db,sides,state,mount){
 const [left,right]=sides;
 if(!left.r||!right.r){
  return {pair:sides.map((s,i)=>s.r?compileSide(db,s.r,i?'B':'A').units[0]:null),errors:[],messages:[]}
 }
 const {army,errors,messages}=compilePair(db,[left.r,right.r]);
 const pair=[army.A[0],army.B[0]];
 if(errors.length||!pair.every(Boolean))return {pair,errors,messages};
 const a=pair[0];
 a.weapons=sideWeapons(left,a);
 return {pair,errors,messages,engine:duelKernel(mount,army,state)}
}
export function savedChoices(rosters,db){
 return rosters.flatMap((r,i)=>r.units.map((u,j)=>{
  const name=u.members.map(memberTitle).join(' ＋ '),n=u.members.reduce((a,m)=>a+count(m.models),0);
  const keys=u.members.flatMap(m=>{
   const entry=db?.byId.get(m.pid);
   return [m.name,m.cardId,entry?searchable(entry):'']
  });
  return {i,j,name,faction:r.faction,tip:r.name+' · '+n+' 模型',find:norm([r.name,r.faction,name,...keys].join(' '))}
 }))
}
