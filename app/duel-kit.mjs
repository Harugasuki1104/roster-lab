import {h,options,warnings} from './html.mjs';
import {inspect} from './roster.mjs';
import {marksFor,promotion} from './upgrades.mjs';
import {kitPanel,swapPanel} from './kit-view.mjs';
import {memberTitle} from './labels-zh.mjs';
import {fitMember,roleLabel} from './kit-fit.mjs';
import {cohorts,editsFor} from './kit-edit.mjs';
import {duelSide,gearChange,detReason,changeDet} from './duel-side.mjs';

const local=html=>html.replaceAll(' data-a=',' data-kit-action=').replaceAll(' data-field=',' data-kit-field=');
const b=(a,t,v='',cls='')=>`<button data-kit-action="${a}" data-v="${h(v)}" class="${cls}">${h(t)}</button>`;
export function duelKit({db,dlg,modal,close},accept){
 let session=null;
 const team=()=>session.r.units[0],current=()=>team().members[session.j];
 function enhancements(r,m){
  const {upgrades}=inspect(db,r),c=db.card.get(m.cardId),marks=marksFor(c,r.det),promo=promotion(c,r.det);
  const allowed=upgrades.available.flatMap((x,i)=>upgrades.reason(m,team(),x)?[]:[[i,x.name+' · '+x.points+' 分']]);
  const held=m.upgrades.map((x,i)=>`<span class="pk-pill">${h(x.name)} · ${x.points} 分 ${x.autoAbility?'':b('removeUp','移除',i,'link')}</span>`).join('');
  return `<div class="pk-enh">${held}
    ${marks.length?`<select data-kit-field="mark" aria-label="混沌印记">${options([['','选择混沌印记'],...marks],m.mark||'')}</select>`:''}
    ${promo?`<label><input type="checkbox" data-kit-field="promote" ${m.asCharacter?'checked':''}> ${h(promo.label)}</label>`:''}
    ${allowed.length?`<select aria-label="选择强化" data-kit-field="enhance">${options([['','＋ 选择强化'],...allowed],'')}</select>`:''}</div>`
 }
 function dets(r){
  const list=db.detachments(r.faction);
  if(!list.length)return '';
  const dp=list.filter(d=>r.det.includes(d.name)).reduce((n,d)=>n+d.dp,0);
  return `<details class="pk-det" ${session.expanded?'open':''}><summary>团策与强化　${dp} DP <small>${h(r.det.join('、')||'按需选择')}</small></summary>
   <div class="pk-detlist">${list.map(d=>{
    const block=detReason(db,r,d);
    return `<label><input type="checkbox" data-kit-field="det" value="${h(d.name)}" ${r.det.includes(d.name)?'checked':''} ${block?'disabled':''}><span>${h(d.name)}　<small>${d.dp} DP ${block}</small></span></label>`
   }).join('')}</div><p class="pk-sub">已实现的修正会出现在「规则修正」和结算说明中。选中团策后，可在对应成员下添加适用的强化。</p></details>`
 }
 function display(scroll=null){
  const {r,j}=session,m=current(),q=inspect(db,r),fit=fitMember(db,m);
  const tabs=team().members.map((m,i)=>b('member',(m.role?m.role+' · ':'')+memberTitle(m),i,i===j?'chosen':'')).join('');
  session.swap=null;
  const inside=`<div class="pk-gear">${dets(r)}
  <div class="pk-membertabs">${tabs}</div>${enhancements(r,m)}
  ${warnings([...q.upgrades.issues,...q.lines[0].joint])}
  ${fit.ok?local(kitPanel(db,m)):`<p class="notice">当前配装有待核实的记录，可恢复基础配装或前往军表库修正。</p>${b('resetgear','恢复默认配装')}`}
  </div>`;
  modal('duelKit','人数与配装 · '+q.total+' 分',inside,b('cancel','取消')+b('accept','应用到 PK','','primary'));
  if(scroll!=null)dlg.querySelector('.body').scrollTop=scroll
 }
 function act(el){
  const a=el.dataset.kitAction,v=Number(el.dataset.v),{r,j,index,origin}=session,m=current();
  if(a==='cancel'){close();return}
  if(a==='accept'){
   const q=inspect(db,r);
   if(q.upgrades.issues.length)throw Error(q.upgrades.issues[0]);
   if(team().members.length>1&&q.lines[0].joint.length)throw Error(q.lines[0].joint[0]);
   close();accept(index,duelSide(r,origin));return
  }
  if(a==='member'){session.j=v;display(0);return}
  if(a==='kitswap'){
   const fit=fitMember(db,m),group=cohorts(fit.plan).find(x=>x.idx===v),actions=editsFor(fit.plan,group);
   session.swap={actions,top:dlg.querySelector('.body').scrollTop};
   modal('duelSwap','换装 · '+h(roleLabel(fit.kit,group.role)),local(swapPanel(fit.plan,group,actions)),b('back','返回配装'));return
  }
  if(a==='kitapply'||a==='back'){
   const {actions,top}=session.swap;
   if(a==='kitapply'){
    const n=Number(el.closest('.swap')?.querySelector('select[data-amount]')?.value||1);
    gearChange(db,r,j,'kitapply',actions[v],n)
   }
   display(top);return
  }
  if(a==='removeUp'&&!m.upgrades[v]?.autoAbility)m.upgrades.splice(v,1);
  if(a==='resetgear')gearChange(db,r,j,a);
  if(a==='resolve'){m.notes=[];delete m.checkGear}
  display()
 }
 function change(el){
  const {r,j}=session,m=current(),v=el.value,[k,i]=el.dataset.kitField.split(':');
  if(k==='det')changeDet(db,r,v,el.checked);
  if(k==='enhance'&&v!==''){
   const q=inspect(db,r).upgrades,e=q.available[+v],error=q.reason(m,team(),e);
   if(error)throw Error(error);
   m.upgrades.push({name:e.name,points:e.points,detId:e.detId})
  }
  if(k==='mark'){if(marksFor(db.card.get(m.cardId),r.det).includes(v))m.mark=v;else delete m.mark}
  if(k==='promote')m.asCharacter=el.checked;
  if(k==='kitsize')gearChange(db,r,j,k,+v);
  if(k==='pick')gearChange(db,r,j,k,+i,+v);
  display()
 }
 return {
  open(index,side,j=0,expanded=false){session={index,r:structuredClone(side.r),origin:side.origin,j,expanded};display(0)},
  act(el){session.expanded=dlg.querySelector('.pk-det')?.open??session.expanded;act(el)},
  change(el){session.expanded=dlg.querySelector('.pk-det')?.open??false;try{change(el)}catch(e){display();throw e}}
 }
}
