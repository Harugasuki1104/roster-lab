import {h,btn,field} from './html.mjs';
import {rosterPick,filterChoices,typeFilters,toggleTag} from './roster-pick.mjs';

const roles=[['','全部'],['hq','HQ'],['nonhq','非 HQ']];
function tagButtons(options){
 return options.map(([id,label])=>`<button type="button" data-a="picktag" data-v="${id}" aria-pressed="${!id}">${label}</button>`).join('')
}
function filterBar(){
 return `<div class="pick-filterbar">
 <div class="pick-search">${field('search','','placeholder="搜索中英文单位名" type="search" aria-label="搜索单位" autocomplete="off" enterkeyhint="search" autofocus')}
 <button data-a="pickreset" class="link">重置</button></div>
 <div class="pick-facets">
 <div class="pick-by-role"><div class="pick-roles" role="group" aria-label="按 HQ 身份筛选">${tagButtons(roles)}</div>
 <label><input type="checkbox" data-field="leg">传奇</label><label><input type="checkbox" data-field="all">联军</label></div>
 <div class="pick-types" role="group" aria-label="按关键词筛选，多选须同时满足">${tagButtons(typeFilters)}</div></div></div>`
}
function entryRow(x,info,replace){
 const {entry:u,tags}=x,{points,reason,quantity:n,subtotal,existing}=info;
 const id=h(u.pid),name=h(u.label),disabled=reason?'disabled':'';
 const labels=[tags.includes('hq')?'HQ':'',...typeFilters.filter(([id])=>tags.includes(id)).map(([,t])=>t),
  u.ally?.label,u.legends?'传奇':'',u.cardId?'':'缺卡',existing?'表内 '+existing+' 队':''].filter(Boolean);
 const description=`<span class="pick-name"><strong>${name}</strong>${u.label!==u.en?'<small lang="en">'+h(u.en)+'</small>':''}<small class="pick-meta">${h(labels.join(' · '))}</small></span>`;
 // The next copy's price can be higher than the current selection.
 const note=reason||(n&&subtotal!==points*n?'再加 '+points+' 分':'');
 const cost=`<span class="pick-price"><b>${n>1?'共 ':''}${n?subtotal:points} 分</b>${note?'<small>'+h(note)+'</small>':''}</span>`;
 if(replace)return `<button class="pick-row" data-a="add" data-v="${id}" ${disabled}>${description}${cost}</button>`;
 const add=`data-a="add" data-v="${id}" ${disabled}`;
 if(!n)return `<button class="pick-row" ${add}>${description}${cost}<span class="pick-plus" aria-hidden="true">＋</span></button>`;
 return `<div class="pick-row picked">${description}<div class="pick-amount">${cost}<div>
 <button data-a="pickless" data-v="${id}" aria-label="少选一队${name}">−</button><strong>${n}</strong>
 <button ${add} aria-label="再选一队${name}">＋</button></div></div></div>`
}

export function rosterPicker({db,dlg,modal,allyPanel,apply,bind}){
 const $=s=>dlg.querySelector(s);
 let draft,replace,filters,review,original,listY;
 function reset(){
  filters={query:'',tags:[],legends:false,allies:false,group:''};review=false;listY=0
 }
 function begin(roster,target=null){
  draft=rosterPick(db,roster,target);replace=target;original=draft.summary.total;reset();
  modal('pick',target?'更换数据卡':'添加单位',`${filterBar()}
   <div id="pick-content"><div class="pick-result"></div><div id="pick-allies"></div><div id="picker"></div></div>`,
   target?'':'<div class="pick-total"></div><button data-a="pickdone" class="primary" disabled>加入军表</button>');
  paint()
 }
 function paint(keep=false,refocus='',action=''){
  const {tags,allies,legends,query,group}=filters;
  const body=$('.body'),y=body.scrollTop;
  const {summary,size}=draft;
  const choices=review?draft.selected():filterChoices(draft.choices,filters);
  $('.pick-filterbar').hidden=review;
  for(const el of dlg.querySelectorAll('[data-a=picktag]')){
   const v=el.dataset.v;
   el.setAttribute('aria-pressed',String(v?tags.includes(v):!tags.includes('hq')&&!tags.includes('nonhq')))
  }
  $('[data-field=leg]').checked=legends;$('[data-field=all]').checked=allies;
  const search=$('[data-field=search]');if(search.value!==query)search.value=query;
  $('[data-a=pickreset]').disabled=!(query||tags.length||allies||legends);
  const match=`<span role="status">${choices.length} 种单位</span>`;
  $('.pick-result').innerHTML=review?btn('pickreview','← 返回选择','','link')+match:
   match+'<span>'+(tags.length>1?'已同时应用 '+tags.length+' 个条件':tags.includes('hq')?'HQ 含人物、史诗英雄、领导与辅助':tags.includes('nonhq')?'排除人物、史诗英雄、领导与辅助':'多选须同时满足')+'</span>';
  $('#pick-allies').innerHTML=allies&&!review?allyPanel({summary},group):'';
  $('#picker').innerHTML=choices.map(x=>entryRow(x,draft.quote(x.entry.pid),replace)).join('')||
   `<div class="empty"><strong>没有符合条件的单位</strong><p>${allies?'可切回本阵或减少筛选条件。':'试试其他名称或减少筛选条件。'}</p>${btn('pickreset','重置筛选')}</div>`;
  if(!replace){
   const total=summary.total,over=total-summary.limit,delta=total-original;
   const amount=$('.pick-total');
   amount.innerHTML=`<button data-a="pickreview" class="link" aria-pressed="${review}" ${size?'':'disabled'}>${review?'返回选择':size?'已选 '+size+' 队 ›':'尚未选择'}</button>
    <div role="status"><b class="${over>0?'warn':''}">${total}</b> / ${summary.limit} 分<small>${over>0?'超出 '+over+' 分':size?'本次 +'+delta+' 分':'剩余 '+(-over)+' 分'}</small></div>`;
   const done=$('[data-a=pickdone]');
   done.disabled=!size;done.textContent=size?'添加 '+size+' 队':'加入军表'
  }
  body.scrollTop=keep?y:0;
  if(refocus){
   const candidates=Array.from(dlg.querySelectorAll('#picker [data-v]')).filter(el=>el.dataset.v===refocus&&!el.disabled);
   (candidates.find(el=>el.dataset.a===action)||candidates[0])?.focus({preventScroll:true})
  }
 }
 function change(k,el){
  if(k==='search')filters.query=el.value;
  if(k==='allygroup')filters.group=el.value;
  if(k==='leg')filters.legends=el.checked;
  if(k==='all'){filters.allies=el.checked;filters.group=''}
  paint()
 }
 function action(a,v,keyboard){
  if(!draft)return;
  switch(a){
   case 'pickreset':reset();paint();return;
   case 'picktag':filters.tags=toggleTag(filters.tags,v);paint();return;
   case 'pickreview':{
    if(!review)listY=$('.body').scrollTop;
    review=!review&&!!draft.size;paint();
    if(!review)$('.body').scrollTop=listY;
    return
   }
   case 'pickless':case 'add':{
    if(replace){if(a==='add')bind(replace,draft.member(v));return}
    draft.adjust(v,a==='add'?1:-1);
    const leaveReview=review&&!draft.size;
    if(leaveReview)review=false;
    paint(!leaveReview,keyboard?v:'',a);if(leaveReview)$('.body').scrollTop=listY;return
   }
   case 'pickdone':if(!replace&&draft.size)apply(draft.pending());return
  }
 }
 dlg.addEventListener('close',()=>{if(!dlg.open)draft=null});
 return {begin,change,action}
}
