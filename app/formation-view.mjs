import {memberTitle} from './labels-zh.mjs';
import {joinCandidates} from './join-candidates.mjs';
import {h,btn,sel,badge} from './html.mjs';
import {uniq} from './catalog.mjs';

export function joinSelect(st,m,j){
 const {formation:ctx}=st.summary,{r,i}=st,group=r.units[i],info=ctx.info(m);
 const moves=ctx.moves(i,j),role=m.role||(info.must?'辅助 · 待入队':'独立');
 const actions=[['',moves.length?'联合 / 拆分…':'暂无可用编组'],...moves.map(v=>[v.to,v.text])];
 const inferred=ctx.errors(group.members).length&&ctx.assign(group.members);
 const canFix=inferred&&inferred.some((v,i)=>v!==group.members[i].role);
 const notice=info.id==='Cato-Sicarius'?(ctx.hasCalgar?'卡尔加在军中，占辅助位':'卡尔加未在军中，占领导位'):'';
 return `<span class="badge assigned">${h(role)}</span>
 ${sel('move',actions,'','class="join" aria-label="联合或拆分" '+(!moves.length?'disabled':''))}
 ${btn('joins','联合名单','','link')}${canFix&&j===0?btn('fixroles','按名单修正分工','','minor'):''}
 ${notice?'<small>'+h(notice)+'</small>':''}`
}
export function joinGuide(st,m,j){
 const {db,r,summary,i}=st,ctx=summary.formation,meta=ctx.info(m);
 const list=db.available(r.faction,r.det,true).filter(x=>!x.legends||meta.entry?.legends||r.units.some(u=>u.members.some(m=>m.pid===x.pid)));
 const guards=[],lead=[],help=[],options=ctx.moves(i,j);
 for(const u of list){
  const v={pid:u.pid,cardId:u.cardId};
  if(ctx.can(m,v,'领导')||ctx.can(m,v,'辅助'))guards.push(u.label);
  if(ctx.can(v,m,'领导'))lead.push(u.label);
  if(ctx.can(v,m,'辅助'))help.push(u.label)
 }
 const cols=[['可加入的护卫',guards],['可担任领导',lead],['可担任辅助',help]].filter(([,xs])=>xs.length);
 const candidates=joinCandidates(db,r,i,'',summary);
 const peers=r.units[i].members;
 const state=peers.map(x=>h(memberTitle(x))+' · '+h(x.role||(ctx.info(x).must?'待入队':'独立'))).join('　');
 return `<p class="join-state">${state}</p>
 <p>领导和辅助分开占位。一般每支护卫可同时有一位领导和一位辅助，辅助必须有护卫。整队共用一个强化或升级名额。</p>
 <h3>当前可执行</h3>${options.length?options.map(x=>btn('joinapply',h(x.text),x.to,'move-line')).join(''):'<p>当前没有符合条件的空位。请检查护卫、已有分工和强化。辅助可以直接转队，不能拆成独立单位。</p>'}
 ${candidates.length?'<h3>新增并联合</h3><p>向这支队伍添加新成员，按默认配装计分。转移现有成员请用上方操作。</p><div class="recruits">'+candidates.map(x=>btn('recruit','<span>'+h(x.entry.label)+'<small>'+h(x.role)+(x.entry.en!==x.entry.label?' · '+h(x.entry.en):'')+(x.entry.ally?' · 联军':'')+'</small></span><strong>＋'+x.delta+' 分</strong>',x.entry.pid,'reinforce')).join('')+'</div>':''}
 <h3>当前阵营的联合名单</h3><p>按当前战团、已选团策及联军路径筛选，实际可用名额以上方为准。</p>
 ${cols.map(([t,xs])=>'<div class="join-choice"><b>'+t+'</b><div>'+uniq(xs).map(badge).join(' ')+'</div></div>').join('')||'<p>当前阵营没有可与此单位联合的对象。运输载具搭载乘员不占联合位。</p>'}`
}
