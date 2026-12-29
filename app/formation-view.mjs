import {memberTitle} from './labels-zh.mjs';
import {joinCandidates} from './join-candidates.mjs';
import {h,btn,sel,badge} from './html.mjs';
import {conditionText,capOf,marksFor,promotion,mandatoryFor} from './upgrades.mjs';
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
export function upgradeSelect(st,m){
 const {r,summary:q,i,db}=st,group=r.units[i],c=db.card.get(m.cardId);
 const a=q.upgrades,opts=a.available.flatMap((e,k)=>a.reason(m,group,e)?[]:[[k,e.name+' · '+e.points+' 分 / '+e.det+(e.upgrade?' · 升级':'')]]);
 const held=m.upgrades.map((x,j)=>{
  const spec=a.held.get(x);
  return spec?.mandatory&&mandatoryFor(c,a.available)===spec?badge(x.name+' +'+x.points+' · 团策必选'):btn('delup',h(x.name)+' +'+x.points+' ×',j,'minor')
 }).join('');
 const used=group.members.find(x=>x.upgrades.some(t=>!a.held.get(t)?.mandatory));
 const placeholder=opts.length?'＋ 选择强化或升级':used?'本队名额已用':!a.available.length?'请先选择团策':'暂无适用强化';
 const as=promotion(c,r.det),marks=marksFor(c,r.det);
 const tools=as?`<label><input type="checkbox" data-field="asCharacter" ${m.asCharacter?'checked':''}> 取得角色关键词</label>`:marks.length?sel('mark',[['','选择混沌印记'],...marks],m.mark||''):'';
 return `<div class="flex space enhrow">${tools}${held}${used?'':sel('enhance',[['',placeholder],...opts],'','aria-label="选择强化或升级" '+(opts.length?'':'disabled'))}
 ${a.available.length?btn('eligibility','强化条件','','link'):''}${used&&used!==m?'<small>共用名额已由'+h(used.name)+'占用</small>':''}</div>`
}
export function enhancementGuide(st,m){
 const {summary:q,r,i}=st,a=q.upgrades,group=r.units[i];
 return `<p>全军已选 ${a.counts.size} / ${a.cap===Infinity?'—':a.cap} 种。普通强化通常仅限角色，升级可授予符合条件的非角色。每个单位含联合成员共用一项，重复升级按一种计算，每份都支付点数。</p>
 ${a.available.map(e=>{
  const reason=a.reason(m,group,e),tag=e.mandatory?'必选能力':e.upgrade?'升级':'强化';
  const owned=m.upgrades.some(x=>a.held.get(x)===e);
  return `<div class="eligibility"><div class="flex"><strong>${h(e.name)}</strong>${badge(tag)}<span class="push">${e.points} 分</span></div>
  <small>${h(e.det)}　${e.mandatory?'':(a.counts.get(e.name)||0)+' / '+capOf(e)+' 份'}　·　${h(conditionText(e))}</small>
  <div class="${!owned&&reason?'blocked':'available'}">${owned?'本单位已携带':h(reason||'可选')}</div></div>`
 }).join('')}`
}

