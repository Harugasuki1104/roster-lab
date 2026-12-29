import {modelTitle,showWeapon,profileTitle,dual} from './labels-zh.mjs';
import {grantProfile,equipmentNote} from './equipment-effects.mjs';
import {krakstormGroup} from './weapon-count.mjs';
import {pairNote,salvo} from './count-view.mjs';
import {h,btn,sel,badge,warnings} from './html.mjs';
import {profileRows,profileText,profileChoice} from './profile-view.mjs';
import {labels,sum,bag,quantityLimit} from './kit-rules.mjs';
import {fitMember,roleLabel,gearKeys} from './kit-fit.mjs';
import {cohorts,editsFor,repairOptions} from './kit-edit.mjs';
function weapon(kit,k,n,raw,pickable=true){
 const w=kit.index.get(k),c=kit.c,idx=w?.indices||[],first=raw?.g;
 if(!w)return '';
 const arr=idx.filter(i=>idx.some(j=>j!==i&&(c.weapons[i].range==='Melee')===(c.weapons[j].range==='Melee')));
 const toggle=pickable&&raw&&arr.length?sel('pick:'+raw.i,[[-1,'自动选档'],...arr.map(i=>[i,dual(profileTitle(c.weapons[i].name,c),c.weapons[i].name)+'　'+profileText(c.weapons[i])])],first.pick??-1,'class="mode-choice" aria-label="'+h(w.name)+'的攻击档位"'):'';
 const pair=pickable&&n===1&&krakstormGroup(c,idx);
 const grant=grantProfile(c,k),note=equipmentNote(c,k);
 const label=pair?'穿甲风暴雷':showWeapon(first?.name||w.name,c);
 return `<div class="equipped" data-item="${h(k)}"><div class="item-label"><span class="copies">${pair?2:n} ×</span><strong>${h(label)}</strong>${label!==w.en?'<small>'+h(w.en)+'</small>':''}
 ${grant?badge('附带武器 · '+dual(profileTitle(grant.name,c),grant.name)):note?badge(note):!idx.length?badge('非攻击装备'):''}${toggle}${first?.charge?'<b class="fee">+'+first.charge+' 分 / 件</b>':''}</div>
 ${pair?pairNote():pickable?salvo(c,idx,n):''}${grant?profileRows({weapons:[grant]},[0]):profileRows(c,idx,first?.pick)}</div>`
}
function combatRows(kit,items,mapped=new Map()){
 return Object.entries(bag(items)).map(([k,n])=>weapon(kit,k,n,mapped.get(k))).join('')
}
function sizeName(kit,counts){
 const n=sum(counts);
 return n+' 人'+(counts.length>1?'　·　'+counts.map((x,i)=>x?roleLabel(kit,i)+' × '+x:'').filter(Boolean).join('、'):'')
}
function quota(p){
 const {kit,vs,counts}=p;
 const tags=[];
 for(const [i,r]of kit.rules.entries()){
  const used=sum(vs.map(v=>v.picks[i].length)),limit=quantityLimit(r,counts);
  if(!Number.isFinite(limit)&&!r.all)continue;
  if(!limit&&!used&&r.size)continue;
  const tag=r.give.map(g=>labels(kit,g)).join(' / ');
  if(r.all)tags.push('<span title="'+h(kit.c.options[r.i])+'">'+h(r.who!=null?roleLabel(kit,r.who)+'统一':'全队统一')+'　'+h([labels(kit,r.take||[]),tag].join(' 或 '))+'</span>');
  else{
   const short=tag.length<27?tag:r.take?'替换'+labels(kit,r.take):'可选装备';
   const scope=r.perRole==null?'人':' 名'+roleLabel(kit,r.perRole);
   tags.push('<span class="'+(used>=limit?'full':'')+'" title="'+h(kit.c.options[r.i])+'">'+h(short)+'　<strong>'+used+' / '+limit+'</strong>'+(r.per?'　每 '+r.per+' '+h(scope)+'可选 '+(r.max||1):'')+'</span>')
  }
 }
 return tags.length?'<div class="allowances">'+tags.join('')+'</div>':''
}
function broken(db,m,fit){
 const {kit}=fit;
 if(!kit)return warnings(['请先重新绑定数据卡，再确认模型与装备。']);
 const repairs=repairOptions(db,m),keys=gearKeys(db,m,kit);
 const raw=m.gear.map((g,i)=>{
  const known=keys[i];
  const opts=[...kit.index.values()].filter(w=>kit.roles.some(t=>t.sets.some(s=>s.base.includes(w.key)))||kit.rules.some(r=>r.give.some(xs=>xs.includes(w.key))));
  return known?weapon(kit,known,g.count,{g,i},false):
   `<div class="unverified equipped"><b>${g.count} × ${h(g.name)} · 未匹配</b>${sel('matchitem:'+i,[['','确认原文对应的装备…'],...opts.map(w=>[w.key,w.name+(w.name!==w.en?' / '+w.en:'')+'　'+profileChoice(kit.c,w.indices)])],'','class="grow" aria-label="核对'+h(g.name)+'"')}</div>`
 }).join('');
 return `<div class="fixbox"><b>配装待核对</b>　可保留草稿，修正后再计算攻防。
 ${repairs.length?'<p>以下方案均符合当前配装规则，点击后确认修改。</p>':''}
 ${repairs.map((a,i)=>`<div class="repair"><div class="flex"><strong>${h(a.label)}</strong>${btn('kitfix','采用此方案',i,'push')}</div>${combatRows(kit,a.more)}</div>`).join('')}
 </div><div class="cohort"><div class="cohort-head">当前记录　·　${h(m.models.map(p=>p.count+' × '+modelTitle(p.name)).join('、'))}</div>${raw}</div>`
}
export function kitPanel(db,m){
 const fit=fitMember(db,m),{kit,plan:p}=fit,c=kit?.c;
 let inside='';
 if(fit.ok){
  const counts=kit.sizes.map((s,i)=>[i,sizeName(kit,s)]),keys=gearKeys(db,m,kit);
  inside=`<div class="kit-size"><b>模型组成</b>${counts.length>1?sel('kitsize',counts,kit.sizes.findIndex(s=>s.join()===p.counts.join()),'aria-label="选择合法人数和模型组成"'):'<span>'+h(counts[0][1])+'</span>'}</div>${quota(p)}`;
  const groups=cohorts(p),hasPick=new Set();
  inside+=groups.map(group=>{
   const {idx,role,targets,v}=group,edits=editsFor(p,group),n=targets.length;
   const displayed=new Map();
   for(const k of v.items){
    const matches=m.gear.map((g,i)=>({g,i})).filter(x=>keys[x.i]===k);
    const item=matches.find(x=>targets.some(j=>p.owners[j]===(x.g.bin??m.models.findIndex(t=>t.name===x.g.carrier))))||matches[0];
    if(item&&!hasPick.has(item.i))displayed.set(k,item)
   }
   for(const {i}of displayed.values())hasPick.add(i);
   const name=roleLabel(kit,role);
   return `<section class="cohort" data-cohort="${idx}"><div class="cohort-head flex"><strong title="${h(kit.roles[role]?.name)}">${h(name)}${role>=0?' × '+n:''}</strong>
   ${edits.length?btn('kitswap','换装　'+edits.length+' ›',idx,'push change-kit'):'<small class="push">'+(kit.rules.length?'当前无可换项':'固定配装')+'</small>'}</div>
   ${v.items.length?combatRows(kit,targets.flatMap(j=>p.vs[j].items),displayed):'<p class="kit-empty">未选择额外装备</p>'}</section>`
  }).join('')
 }else inside=broken(db,m,fit);
 return `<div class="kit"><div class="flex kit-caption"><h3>武器与装备</h3><small>A 按单件或标注的整组计算</small>${kit&&!kit.stale?btn('resetgear','恢复默认配装','','link push'):''}</div>
 ${kit?.pending.length?warnings(['原卡中有 '+kit.pending.length+' 条换装说明与基础装备或武器档冲突，相关选项未开放。']):''}
 ${inside}
 ${c?.options.length?'<details><summary>换装选项 · 原卡</summary>'+c.options.map((x,i)=>'<p>'+(kit.pending.includes(i)?'【部分待核对】':'')+h(x)+'</p>').join('')+'</details>':''}
 ${fit.ok&&(m.notes.length||m.checkGear)?btn('resolve','确认已校对其他提示'):''}</div>`
}
export function swapPanel(p,group,actions){
 const {kit}=p;
 return `<div class="swap-caption"><div class="sub">${group.role<0?'当前全队装备':'当前每个模型'}</div>${group.v.items.length?combatRows(kit,group.v.items):'<b>无额外装备</b>'}${quota(p)}</div>
 ${actions.map((a,i)=>{
  const price=a.cost?(a.cost>0?'＋':'−')+Math.abs(a.cost)+' 分'+(a.max>1?' / 人':''):'';
  return `<article class="swap" data-rule="${a.i}"><div class="flex"><span class="badge">${h(a.scope)}</span><strong>${h(a.label)}</strong><span class="fee">${price}</span></div>
  ${combatRows(kit,a.more)}
  <div class="flex actionbar">${a.max>1?'<label class="push">换装数量 <select aria-label="换装数量" data-amount>'+Array.from({length:a.max},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' 人</option>').join('')+'</select></label>':''}${btn('kitapply',a.whole?'一起更换':'应用换装',i,'primary'+(a.max>1?'':' push'))}</div></article>`
 }).join('')}`
}

