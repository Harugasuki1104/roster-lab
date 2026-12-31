import {h} from './html.mjs';
import {norm} from './catalog.mjs';
import {allChoices,selectEntry,joinChoices,joined,savedChoices,copyGroup} from './duel-side.mjs';

// Both the top-level and attach buttons enter the same picker. The latter's
// source is the formation validator, never the unrestricted database.
export function duelPicker({db,dlg,modal,close,library},accept){
 let directory=null,pick=null,visible=[];
 function rows(){
  const {mode,faction,search,attached,saved}=pick,q=norm(search);
  let items=mode==='join'?attached:mode==='library'?saved:faction?directory.map.get(faction):directory.all;
  if(!faction&&mode==='unit'&&!q)items=directory.all.slice(0,80);
  const matches=x=>!q||x.find.includes(q)||norm(x.faction).includes(q);
  visible=items.filter(matches);
  if(!visible.length&&q&&mode==='unit'&&faction&&directory.all.some(matches)){
   return `<div class="pk-none" role="status"><p>${h(faction)}中没有匹配的单位。</p><button type="button" data-pkfac="" class="pk-widen">在全部阵营中查找</button></div>`
  }
  if(q)visible.sort((a,b)=>+b.find.startsWith(q)- +a.find.startsWith(q));
  const sliced=visible.slice(0,250);
  const note=mode==='unit'&&!faction&&!q?'全部阵营 · 输入名称可查 '+directory.all.length+' 个单位':
    (mode==='join'?'可以联合':mode==='library'?'已保存编组':faction||'全部阵营')+' · '+visible.length+' 项';
  return `<div class="pk-count" role="status">${h(note)}</div>`+(sliced.map((x,k)=>
   `<button class="pk-choice" data-pksel="${k}"><span><b>${h(x.name)}</b><small>${h((mode==='unit'&&faction?'':x.faction+' · ')+x.tip)}</small></span><span>${x.role?'<b>'+h(x.role)+'</b>':''}${x.fee!=null?h(x.fee)+' 分':'›'}</span></button>`
  ).join('')||`<p class="pk-none">${q?'没有匹配结果，试试其他中英文关键词。':mode==='library'?'军表库中暂无可选编组。':'此编组没有可加入的单位，可能已满编或缺少符合条件的护卫。'}</p>`)+
   (visible.length>sliced.length?'<p class="pk-none">已列出前 250 项，请补充搜索词或按阵营筛选。</p>':'')
 }
 function list(){
  const box=dlg.querySelector('.pk-choices');
  box.innerHTML=rows();box.scrollTop=0
 }
 function body(){
  const {mode,faction,search}=pick;
  const menu=mode==='unit'?`<div class="pk-rail" aria-label="按阵营选择">${['',...directory.map.keys()].map(x=>
   `<button data-pkfac="${h(x)}" aria-pressed="${x===faction}">${h(x||'全部阵营')}</button>`).join('')}</div>`:'';
  return `<div class="pk-picker">
  ${mode==='join'?'<p class="pk-sub">只显示能与当前单位合法联合的护卫、领导或辅助。</p>':
   `<div class="pk-seg">${[['unit','按阵营选'],['library','从军表库选']].map(([k,l])=>`<button data-pksrc="${k}" aria-pressed="${mode===k}">${l}</button>`).join('')}</div>`}
  <label class="pk-search"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input autofocus type="search" autocomplete="off" aria-label="搜索单位" placeholder="${mode==='library'?'搜索军表、单位或阵营':'搜索中文或英文单位名'}" value="${h(search)}"></label>
  <div class="pk-list${menu?'':' pk-single'}">${menu}<div class="pk-choices">${rows()}</div></div></div>`
 }
 function show(){
  modal('duelPicker',(pick.index?'防守方':'进攻方')+' · '+(pick.mode==='join'?'新增联合单位':'选择单位'),body());
  const chip=dlg.querySelector('[data-pkfac][aria-pressed=true]');
  if(chip)chip.parentElement.scrollTop=chip.offsetTop-chip.parentElement.offsetTop;
 }
 function process(el){
  if(el.dataset.pksrc){
   pick.mode=el.dataset.pksrc;pick.search='';show();return
  }
  if(el.dataset.pkfac!==undefined){
   pick.faction=el.dataset.pkfac;
   const expand=el.classList.contains('pk-widen');
   for(const b of dlg.querySelectorAll('.pk-rail [data-pkfac]'))b.setAttribute('aria-pressed',String(b.dataset.pkfac===pick.faction));
   if(expand)dlg.querySelector('.pk-rail').scrollTop=0;
   list();
   if(expand)dlg.querySelector('.pk-choice')?.focus({preventScroll:true});
   return
  }
  const x=visible[+el.dataset.pksel];
  if(!x)return;
  let side;
  if(pick.mode==='join')side=joined(db,pick.side,x.u.pid);
  else if(pick.mode==='library')side=copyGroup(db,library()[x.i],x.j);
  else{side=selectEntry(db,x.faction,x.u.pid)}
  const index=pick.index;close();accept(index,side)
 }
 return {
  open(index,side,attach=false){
   directory??=allChoices(db);
   pick={index,side,mode:attach?'join':'unit',faction:side.r?.faction||'',search:'',
    attached:attach?joinChoices(db,side):[],saved:attach?[]:savedChoices(library(),db)};
   if(!directory.map.has(pick.faction))pick.faction='';
   show()
  },
  click:process,
  search(value){pick.search=value;list()}
 }
}
