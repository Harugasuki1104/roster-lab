import {h,btn,badge,sel} from './html.mjs';
import {memberTitle,showWeapon,traitTitle} from './labels-zh.mjs';
import {conditionText,capOf,marksFor,promotion,mandatoryFor} from './upgrades.mjs';
import {armament} from './armament.mjs';
import {profileRows} from './profile-view.mjs';
import {modeledEnhancement} from './coverage.mjs';

function grantRows(e){
 return e.granted?.length?'<div class="enh-grant">'+profileRows({weapons:e.granted},e.granted.map((_,i)=>i))+'</div>':''
}
function statusText(e){
 if(e.granted?.length)return e.granted.some(w=>w.traits.includes('EXTRA ATTACKS'))?'额外攻击 · 自动加入':
  e.granted.some(w=>w.range==='Melee')?'新增主武器 · 可切换':'新增射击武器';
 return e.current&&e.ruleId==='wrath-of-the-rock|ancientweapons'?'已支持近战属性修正':
  modeledEnhancement(e.title)?'支持部分效果':'规则速查'
}
function effects(e){
 return '<p class="enh-text">'+h(e.description)+'</p>'+grantRows(e)
}
export function enhancementGuide(st,m){
 const {summary:q,r,i}=st,a=q.upgrades,group=r.units[i],index=group.members.indexOf(m);
 const visible=[],rest=[];
 for(const [j,e] of a.available.entries()){
  const reason=a.reason(m,group,e),tag=e.mandatory?'必选能力':e.upgrade?'升级':'强化';
  const owned=m.upgrades.some(x=>a.held.get(x)===e);
  const amount=e.mandatory?'':(a.counts.get(e.name)||0)+' / '+capOf(e)+' 份';
  const en=e.displayEn||e.en;
  const label=e.zh.replace(/\s*[（(]升级[)）]$/,'');
  const note=owned?'已携带':reason||statusText(e);
  const item=`<article class="enh-card ${owned?'enh-owned':reason?'enh-off':''}">
    <div class="enh-head"><strong>${h(label)}</strong>${badge(tag)}<b>${e.points} 分</b></div>
    ${en!==label?'<small class="enh-en">'+h(en)+'</small>':''}
    <div class="enh-meta">${h(e.detTitle)}　${h(amount)}<br>适用　${h(conditionText(e))}</div>
    ${effects(e)}
    <div class="enh-actions"><span>${h(note)}</span>
    ${!owned&&!reason?`<button class="primary" data-a="takeup" data-v="${j}" aria-label="选用${h(e.title)}">选用</button>`:''}</div>
   </article>`;
  (owned||!reason?visible:rest).push(item)
 }
 return `<section class="enh-guide" data-m="${index}">
  <div class="enh-limit"><b>全军已选 ${a.counts.size} / ${a.cap===Infinity?'—':a.cap} 种</b><span>联合单位共用 1 项</span></div>
  <p class="enh-hint">强化通常授予角色，升级也可授予符合条件的非角色。重复升级只算一种，每份都计分。「规则速查」仅供查阅，未自动参与计算。</p>
  ${visible.join('')}${rest.length?`<details class="enh-rest" ${!visible.length?'open':''}><summary>暂不可选 · ${rest.length} 项</summary>${rest.join('')}</details>`:''}
  </section>`
}
function statistics(w){
 return 'A '+w.a+'　WS '+w.bs+'+　S '+w.s+'　AP '+(w.ap?'−'+w.ap:0)+'　D '+w.d
}
function meleePanel(db,q,m){
 if(!q.fits.get(m)?.ok&&!q.fits.get(m)?.loose)return '';
 const {menus,weapons,enhancement}=armament(db,q,m);
 const extra=weapons.filter(w=>!w.r&&w.extraAttack);
 if(!menus.length&&!extra.length)return '';
 const card=db.card.get(m.cardId);
 const groups=new Map();
 for(const [i,row] of menus.entries()){
  const k=JSON.stringify(row.choices.map(x=>[x.id,x.weapons[0].index]));
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push({row,i})
 }
 const title=w=>showWeapon(w.name,card)+(w.grantedBy?' · 强化':'');
 const tags=w=>{
  const source=w.grantedBy?enhancement?.granted.find(g=>g.name===w.en):card.weapons[w.index];
  const labels=(source?.traits||[]).filter(t=>t!=='EXTRA ATTACKS').map(traitTitle);
  return labels.length?'<small class="primary-traits">'+h(labels.join(' · '))+'</small>':''
 };
 const controls=[...groups.values()].map(items=>{
  const {row,i}=items[0],multi=items.length>1;
  const uniform=items.every(t=>t.row.index===row.index);
  const individual=multi?items.map(({row:r,i:n})=>{
   const opts=r.choices.map((x,j)=>[j,title(x.weapons[0])]);
   return `<label class="primary-individual"><span>${h(r.model)}</span>${sel('mainhand:'+n,opts,r.index,'aria-label="'+h(r.model)+'的近战主武器"')}</label>`
  }).join(''):'';
  return `<div class="primary-list">
    <div class="primary-caption">${h(multi?items.length+' 个同配装模型 · 一起选择':row.model)}</div>
    ${row.choices.map(({weapons:[w]},j)=>{
     const selected=uniform&&row.index===j;
     return `<button type="button" data-a="primarypick" data-v="${i}:${j}:${multi?1:0}" class="primary-option" aria-pressed="${selected}">
     <span class="primary-marker" aria-hidden="true"></span><span><strong>${h(title(w))}</strong><small>${h(statistics(w))}</small>${tags(w)}</span></button>`
    }).join('')}
    ${multi?`<details class="specific" ${!uniform?'open':''}><summary>按模型分别选${uniform?'':' · 已分别设置'}</summary>${individual}</details>`:''}
   </div>`
 }).join('');
 return `<section class="melee-panel">
  ${menus.length?'<div class="melee-caption"><b>近战主武器</b><small>每个模型选一把</small></div>'+controls:''}
  ${extra.length?`<div class="extra-on"><b>额外攻击 · 自动加入</b>${extra.map(w=>`<span>${w.n} × ${h(title(w))}<small>${h(statistics(w))}</small>${tags(w)}</span>`).join('')}</div>`:''}
  </section>`
}
export function upgradeSelect(st,m){
 const {r,summary:q,i,db}=st,group=r.units[i],c=db.card.get(m.cardId),a=q.upgrades;
 const allowed=a.available.filter(e=>!a.reason(m,group,e)).length;
 const used=group.members.find(x=>x.upgrades.some(t=>!a.held.get(t)?.mandatory));
 const promo=promotion(c,r.det),marks=marksFor(c,r.det);
 const tools=promo?`<label><input type="checkbox" data-field="asCharacter" ${m.asCharacter?'checked':''}> 取得角色关键词</label>`:marks.length?sel('mark',[['','选择混沌印记'],...marks],m.mark||''):'';
 const held=m.upgrades.map((x,j)=>{
  const e=a.held.get(x),locked=e?.mandatory&&mandatoryFor(c,a.available)===e;
  const title=e?.title||x.name,extra=e?.granted?.length;
  const target=(extra||e?.ruleId==='wrath-of-the-rock|ancientweapons')&&m.models.length>1?armament(db,q,m).bearer:'';
  return `<article class="enh-held">
   <div class="enh-head"><strong>${h(title)}</strong><b>＋${x.points} 分</b>
   ${locked?badge('团策必选'):btn('delup','移除',j,'link')}</div>
   ${e?`<small>${h(e.detTitle)} · ${h(statusText(e))}${target?' · '+h(target)+'持有':''}</small>
   <p class="enh-text">${h(e.description)}</p>${extra&&e.granted.some(w=>w.range!=='Melee')?grantRows(e):''}`:'<p class="enh-text">未匹配当前团策，请核对。</p>'}
  </article>`
 }).join('');
 const title=allowed?'＋ 选择强化或升级':used?'查看强化与升级':'查看强化条件';
 const other=used&&used!==m?'<small>本队名额已由'+h(memberTitle(used))+'占用</small>':'';
 return `<div class="enh-section"><div class="flex enhrow">${tools}
 ${a.available.length?btn('eligibility',title+(allowed?'　'+allowed+' ›':' ›'),'',allowed?'enh-pick':'link'):'<small>选择团策后可查看强化与升级</small>'}
 ${other}</div>${held}${meleePanel(db,q,m)}</div>`
}
