import {profileTitle,dual,modelTitle,showWeapon,displayMode} from './labels-zh.mjs';
import {grantProfile,equipmentNote} from './equipment-effects.mjs';
import {krakstormGroup} from './weapon-count.mjs';
import {pairNote,salvo} from './count-view.mjs';
import {h,btn,sel,badge} from './html.mjs';
import {profileRows,profileText} from './profile-view.mjs';
import {labels} from './kit-rules.mjs';
import {roleLabel,gearKeys,gearOwners} from './kit-fit.mjs';
import {gearRule} from './ability-view.mjs';
import {equipmentSteps} from './kit-steps.mjs';

function profileControl(c,w,source,multiple){
 const arr=w.indices.filter(i=>!c.weapons[i].traits?.includes('EXTRA ATTACKS'));
 const choice=arr.filter(i=>arr.some(j=>j!==i&&(c.weapons[i].range==='Melee')===(c.weapons[j].range==='Melee')));
 if(!choice.length)return '';
 const {g,i}=source;
 const opts=[[-1,'自动选档'],...choice.map(j=>[j,dual(profileTitle(c.weapons[j].name,c),c.weapons[j].name)+'　'+profileText(c.weapons[j])])];
 const name=multiple?modelTitle(g.carrier||c.name)+(g.bin!=null?' · 第 '+(g.bin+1)+' 组':'')+' × '+g.count:'攻击档位';
 return `<label class="step-mode"><span>${h(name)}</span>${sel('pick:'+i,opts,g.pick??-1,'class="mode-choice" aria-label="'+h(w.name+' '+name)+'"')}</label>`
}
function stepButton(id,verb,label){
 const plus=verb==='plus',sign=plus?'＋':'−';
 return `<button type="button" data-a="kitstep" data-v="${id}" data-dir="${verb}" aria-label="${plus?'增加':'减少'}${h(label)}" ${id<0?'disabled':''}>${sign}</button>`
}
function stepLine(plan,g,row,sources){
 const {kit}=plan,{c}=kit,{key,count}=row,w=kit.index.get(key);
 if(!w)return '';
 const pair=krakstormGroup(c,w.indices);
 const grant=grantProfile(c,key),note=equipmentNote(c,key);
 const label=pair?'穿甲风暴雷':showWeapon(w.name,c);
 const n=pair?2*count:count;
 const modes=sources.map(x=>profileControl(c,w,x,sources.length>1)).join('');
 const forced=sources.filter(s=>s.g.pick>=0).map(s=>displayMode(c.weapons[s.g.pick].name));
 const profile=grant?profileRows({id:c.id,source:c.source,weapons:[grant]},[0],-1,true,row.stable):profileRows(c,w.indices,sources.length===1?sources[0].g.pick:-1,true,row.stable);
 const fee=w.charge||sources.find(s=>s.g.charge)?.g.charge;
 const data=`<div class="step-detail"><div class="step-english" lang="en">${h(w.en)}</div>${modes}
  ${grant?badge('附带武器 · '+dual(profileTitle(grant.name,c),grant.name)):note?badge(note):!w.indices.length?badge('非攻击装备'):''}
  ${pair?pairNote()+'<small>数量按组增减，当前 '+count+' 组，共 '+n+' 发。</small>':salvo(c,w.indices,n)}${profile}${gearRule(c,key,w.en)}</div>`;
 return `<div class="step-line${n?' carried':''}" data-item="${h(key)}" data-step-row="${h(row.stable)}">
 <details class="step-weapon" data-remember="${h(row.stable)}">
 <summary aria-label="查看${h(label)}属性"><span>${h(label)}${fee?' <b class="step-fee">+'+h(fee)+' 分</b>':''}${forced.length?'<small>'+h([...new Set(forced)].join('、'))+'</small>':''}</span></summary>${data}</details>
 <div class="step-controls">
 ${stepButton(row.minus,'minus',label)}<output aria-label="${h(label)}数量">${n}</output>${stepButton(row.plus,'plus',label)}
 </div></div>`
}
function header(kit,g){
 const name=kit.roles[g.role]?.name;
 const model=name?modelTitle(name):'全队装备';
 return model!==name||!name?model:roleLabel(kit,g.role)
}
export function compactKit(db,m,p){
 const {kit}=p,prepared=equipmentSteps(p),keys=gearKeys(db,m,kit),owners=gearOwners(db,m,p);
 return prepared.groups.map(g=>{
  const heading=header(kit,g),role=g.role;
  let last='',html='';
  for(const row of g.rows){
   const {key,title}=row;
   if(last!==title){
    html+=(last?'</div>':'')+`<div class="step-box"><div class="step-hint">${h(title)}</div>`;
    last=title
   }
   const sources=row.count?m.gear.map((g,i)=>({g,i})).filter(x=>keys[x.i]===key&&owners[x.i].some(j=>p.slots[j].role===role)):[];
   html+=stepLine(p,g,row,sources)
  }
  if(last)html+='</div>';
  const bulk=g.groups.map(({group})=>{
   const desc=group.targets.length+' × '+(labels(kit,group.v.items)||'空');
   return btn('kitswap',g.groups.length===1?'批量换装':h(desc)+'　›',group.idx,'link step-bulk')
  }).join('');
  return `<section class="step-group" data-role="${role}">
   <div class="step-head"><strong>${h(heading)}${role>=0?' × '+g.n:''}</strong>${g.groups.length<=1?(bulk||(p.loose?'':'<small>基础配装</small>')):''}</div>
   ${g.groups.length>1?'<details class="step-mixed" data-remember="bulk'+role+'"><summary>按持有者批量换装 · '+g.groups.length+' 组</summary>'+bulk+'</details>':''}
   ${html}</section>`
 }).join('')
}
// Roster and PK both rebuild their HTML after each edit. Reopen expanded
// profiles and keep the touched row (not the top of the page) in place.
export function rememberKit(el){
 const pane=el.closest('.pk-gear'),host=pane?.closest('dialog')||document;
 const scope=element=>(element.closest('[data-m]')?.dataset.m??'pk')+'-';
 const key=d=>scope(d)+d.dataset.remember,open=new Set([...host.querySelectorAll('details[open][data-remember]')].map(key));
 const item=el.closest('[data-step-row]'),id=item&&scope(item)+item.dataset.stepRow;
 const y=item?.getBoundingClientRect().top;
 const parent=pane?host.querySelector('.body'):window;
 const top=pane?parent.scrollTop:window.scrollY;
 const dir=el.dataset.dir;
 return ()=>{
  for(const d of host.querySelectorAll('details[data-remember]'))if(open.has(key(d)))d.open=true;
  const target=pane?host.querySelector('.body'):window;
  if(!target)return;
  target.scrollTo({top,behavior:'instant'});
  if(!item)return;
  const row=[...host.querySelectorAll('[data-step-row]')].find(x=>scope(x)+x.dataset.stepRow===id);
  if(!row)return;
  target.scrollBy({top:row.getBoundingClientRect().top-y,behavior:'instant'});
  if(dir)(row.querySelector('[data-dir="'+dir+'"]:not(:disabled)')||row.querySelector('summary'))?.focus({preventScroll:true})
 }
}
