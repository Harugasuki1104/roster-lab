import {memberTitle} from './labels-zh.mjs';
import {h,btn} from './html.mjs';

// Keep the editor and its data shared. Only the narrow layout separates list and detail.
const paths={
 back:'m15 6-6 6 6 6M9 12h12',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
 add:'M12 5v14M5 12h14',swap:'M3 7h17l-4-4m5 14H4l4 4',
 list:'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
 grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
 duel:'M3 3l4 1 13 13-3 3L4 7 3 3Zm18 0-4 1-4 4m-5 5-5 5m2-5 5 5m4-1 5-5M16 8l4-4',
 map:'M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16',
 book:'M12 6c-3-2-7-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
 backup:'M3 14v6h18v-6m-9 2V3M7 8l5-5 5 5',
 more:'M5 11a1 1 0 1 0 .01 0M12 11a1 1 0 1 0 .01 0M19 11a1 1 0 1 0 .01 0',
 upload:'M4 14v6h16v-6m-8 1V3m-5 7 5 5 5-5'
};
export function glyph(name){
 return '<svg class="pico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
export function phoneButton(a,label,icon,v='',cls='',disabled=false){
 return `<button class="pbtn ${cls}" data-a="${a}" data-v="${h(v)}" aria-label="${h(label)}" ${disabled?'disabled':''}>${glyph(icon)}<span>${h(label)}</span></button>`
}
export function editNav(st,u){
 if(!u)return '';
 const {r,i,j,summary:a}=st,n=r.units.length;
 return `<div class="phone localhead">
 ${phoneButton('outline','单位列表','back')}
 <div><strong>${h(r.name)}</strong><small>${a.total} / ${r.limit} 分</small></div>
 ${phoneButton('unittools','单位操作','more','','symbol')}
 </div>
 <div class="phone member-tabs" ${u.members.length<2?'hidden':''}>${u.members.map((m,k)=>`<button data-a="member" data-v="${k}" aria-pressed="${j===k}"><small>${h(m.role||'成员')}</small><b>${h(memberTitle(m))}</b></button>`).join('')}</div>
 <div class="phone unitnav">
 ${phoneButton('unit','上一个','left',i-1,'',!i)}
 <span>${i+1} / ${n}</span>
 ${phoneButton('unit','下一个','right',i+1,'reverse',i>=n-1)}
 ${phoneButton('addunit','添加单位','add','','primary')}
 </div>`
}
export function unitTools(st){
 const {r,i,j}=st,u=r.units[i],m=u.members[j];
 return `<div class="tools"><strong>整队　·　${st.summary.lines[i].points} 分</strong>
 <div class="flex"><button data-a="up" ${i?'':'disabled'}>上移</button><button data-a="down" ${i+1<r.units.length?'':'disabled'}>下移</button></div>
 ${btn('duplicate','复制单位')+btn('del','删除整队','','danger')}
 <strong>${h(memberTitle(m))}</strong><div data-m="${j}" class="tools member-tools">
 ${btn('rebind','重新绑定数据卡',j)}
 ${u.members.length>1?btn('removeM','移除此成员',j,'danger'):''}
 </div></div>`
}
export function cardBack(){
 return `<div class="phone localhead">${phoneButton('index','资料库','back')}<div><strong>单位数据卡</strong></div></div>`
}

// Browser back should leave the detail first. Store only navigation coordinates,
// never rosters or exported HTML in session history. Android dialogs close natively.
export function phoneNavigation(st,restore){
 const media=matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1200px)');
 const root=document.documentElement;
 let last=null,restoring=false,enabled=true,childOverlay=false;
 const dlg=document.getElementById('dialog');
 const scroll=new Map();
 const state=()=>{
  const name=st.focus||st.view;
  return {lab:1,name,id:st.view==='editor'?st.r?.id:'',i:st.i,j:st.j,ref:st.ref}
 };
 const key=v=>v.name+'|'+(v.id||'');
 function remember(){
  if(last&&media.matches)scroll.set(key(last),window.scrollY)
 }
 function record(method,v){
  if(!enabled)return;
  try{history[method+'State'](v,'')}catch{enabled=false}
 }
 function layout(){
  root.classList.toggle('compact',media.matches);
  if(media.matches&&last){
   record('replace',last)
  }
 }
 layout();
 media.addEventListener('change',layout);
 for(const [key,icon]of Object.entries({home:'list',compare:'grid',duel:'duel',maps:'map',db:'book'})){
  document.querySelector('nav [data-a='+key+']')?.insertAdjacentHTML('afterbegin',glyph(icon))
 }
 document.querySelector('.top .dark')?.insertAdjacentHTML('afterbegin',glyph('backup'));
 function update(){
  const next=state();
  root.dataset.view=st.view;
  root.dataset.screen=next.name;
  if(media.matches&&!restoring){
   const parent=next.name==='unit'?'editor':next.name==='card'?'db':next.name==='matrix'?'compare':'';
   if(parent&&last?.name!==parent&&last?.name!==next.name){
    record('push',{...next,name:parent,parent:last?.name})
   }
   const replace=!last||key(last)===key(next)||
    (next.name==='editor'&&last.name==='unit'&&next.id===last.id)||
    (next.name==='db'&&last.name==='card')||(next.name==='compare'&&last.name==='matrix');
   next.parent=replace?last?.parent:(parent||last?.name);
   // Leaving the first screen through an overlay reuses its history entry.
   if(last&&history.state?.labSheet&&key(next)===key(last))return;
   record(replace||history.state?.labSheet?'replace':'push',next)
  }
  if(restoring)next.parent=history.state?.parent;
  last=next;
  if(last.name!=='matrix')childOverlay=false
 }
 function backTo(name){
  if(media.matches&&enabled&&last&&last.parent===name){history.back();return}
  restore({...(last||state()),name},true)
 }
 // The very first screen has no previous in-app entry. While its sheet is
 // open, give browser Back a same-document landing point. Never block normal exit.
 function sheet(){
  if(media.matches&&enabled&&last&&!last.parent&&!history.state?.labSheet)
   record('push',{...last,labSheet:true})
 }
 dlg.addEventListener('close',()=>{
  if(!dlg.open&&history.state?.labSheet)history.back()
 });
 window.addEventListener('message',ev=>{
  const win=document.getElementById('matrix')?.contentWindow;
  if(win&&ev.source===win&&ev.data?.kind==='rosterlab:overlay')childOverlay=ev.data.open===true
 });
 window.addEventListener('popstate',ev=>{
  if(!media.matches||!ev.state?.lab)return;
  const open=document.querySelector('dialog[open]');
  if(open){
   open.close();if(last?.parent)record('push',last);return
  }
  const sheet=document.getElementById('matrix')?.contentDocument?.querySelectorAll('dialog[open]');
  if(sheet?.length){sheet[sheet.length-1].close();record('push',last);return}
  if(childOverlay&&last.name==='matrix'){
   document.getElementById('matrix')?.contentWindow?.postMessage('rosterlab:back','*');
   record('push',last);return
  }
  if(last&&!last.parent&&key(ev.state)===key(last))return;
  restoring=true;
  try{restore(ev.state,true)}finally{restoring=false}
 });
 return {remember,update,backTo,sheet,get compact(){return media.matches},scroll:()=>last&&media.matches?scroll.get(key(last))||0:0}
}
