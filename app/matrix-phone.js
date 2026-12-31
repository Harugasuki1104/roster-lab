// Use the same attack grid and inspector in the embedded and exported document.
// A/B always name the physical axes, even after the direction is reversed.
const phoneMode=window.matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1200px)');
let rankAxis='A',fixedRank=0;
const shortGrid=window.matchMedia('(max-height: 318px) and (min-width: 480px)');
let requestedFold=null;
function foldControl(fold){
 const btn=$('foldGrid');
 document.documentElement.classList.toggle('foldGrid',fold);
 btn.setAttribute('aria-expanded',!fold);
 btn.title=fold?'展开控制区':'收起控制区';
 btn.setAttribute('aria-label',btn.title);
}
function sizeGrid(){
 const matrix=$('matrix');
 if(!phoneMode.matches){matrix.style.minWidth=(130+cols.length*90)+'px';matrix.style.removeProperty('--axis');return}
 const width=$('scroll').clientWidth||window.innerWidth,axis=width>530?125:width<348?88:99;
 const min=pinned?101:86,room=Math.max(min,width-axis),n=Math.max(1,Math.floor(room/min));
 const w=Math.floor(room/n);
 matrix.style.setProperty('--axis',axis+'px');
 matrix.style.minWidth=(axis+cols.length*w)+'px'
}
function phoneDirection(c){
 const title=side=>'<span><b>'+side+'</b> '+meta[side].short.slice(4)+'</span>';
 return title(c?'A':'B')+icon('arrow')+title(c?'B':'A')+icon('reverse')
}
function phoneOptions(s,list,warnings){
 const text=mask[s.phase]+(s.phase==='fight'?'':' · '+s.dist+'″');
 const conditions=[...list.map(b=>b.title),...(s.atkCP?['攻方重掷'+(s.cpChoice==='hit'?'命中':'造伤')]:[]),...(s.defCP?['守方重掷']:[])];
 $('num').textContent=conditions.length;
 $('phoneState').textContent=warnings.length?warnings.join(' · '):conditions.length?conditions.join(' · '):'未启用可选修正';
 $('phoneState').classList.toggle('warning',!!warnings.length);
 $('phoneState').dataset.mode=(s.dir==='A'?'A → B':'B → A')+' · '+text+' · '+(s.metric==='wipe'?'灭队率':'扣血 / 击杀')+'　';
 $('adjustTitle').textContent='修正与 CP　·　'+text;
 $('adjust').querySelector('.solid').textContent=conditions.length?'查看矩阵 · 已选 '+conditions.length+' 项':'查看矩阵';
 $('adjust').querySelector('.phoneBody').classList.toggle('hasWarnings',!!warnings.length)
}
function openAdjust(){
 expanded=true;drawOptions();
 const dlg=$('adjust');
 if(!dlg.open)dlg.showModal();
 dlg.querySelector('.phoneBody').scrollTop=0
}
function openResult(){
 $('resultPanel').showModal();$('resultContent').scrollTop=0
}
function touchBreakdown(detail,length){
 // Give each cell a persistent label after the wide table is reflowed.
 const rows=$('inspector').querySelectorAll('.colwide tbody tr');
 const labels=['武器','总 A','命中','S','造伤','AP','D','扣血','击杀'];
 for(const row of rows){
  const cells=row.cells;
  if(cells.length===1){row.classList.add('explain');continue}
  for(let i=1,k=1;i<cells.length;i++){
   const cell=cells[i];if(cell.colSpan===1)cell.dataset.stat=labels[k];
   k+=cell.colSpan
  }
 }
 const slider=document.createElement('input');
 slider.id='binSlider';slider.type='range';slider.min='0';slider.max=String(length-1);slider.step='1';
 slider.setAttribute('aria-label','选择扣血数查看概率');
 slider.oninput=()=>detail(+slider.value);
 $('hist').nextElementSibling.after(slider);
}
function openRank(side,index){
 const dlg=$('rankPanel'),vs=side==='A'?arr:cols;
 rankAxis=side;fixedRank=index??pick[side==='A'?0:1];
 for(const b of dlg.querySelectorAll('[data-axis]')){
  const chosen=b.dataset.axis===side;
  b.textContent='固定 '+b.dataset.axis+' 方 · '+(state.dir===b.dataset.axis?'进攻':'防守');
  b.classList.toggle('active',chosen);b.setAttribute('aria-pressed',chosen)
 }
 const select=$('rankUnit');
 select.replaceChildren(...vs.map((u,i)=>new Option((u.axisTitle?'':(i+1)+' · ')+u.short+'　'+u.points+' 分',i)));
 select.value=String(fixedRank);
 showRank();
 if(!dlg.open)dlg.showModal()
}
function showRank(){
 const fixA=rankAxis==='A',unit=(fixA?arr:cols)[fixedRank],other=fixA?cols:arr;
 const wipe=state.metric==='wipe',metric=wipe?'wipe':'dmg';
 const rows=other.map((target,k)=>{
  const row=fixA?fixedRank:k,col=fixA?k:fixedRank;
  return {x:grid[row][col],k,row,col,target}
 }).sort((a,b)=>Number(b.x.contact)-Number(a.x.contact)||b.x[metric]-a.x[metric]||b.x.kills-a.x.kills||a.k-b.k);
 $('fixedName').textContent=unit.long+'　·　'+mask[state.phase]+(state.phase==='fight'?'':' '+state.dist+'″');
 $('rankNote').textContent=(rankAxis===state.dir?'目标':'对手')+'　'+(wipe?'灭队率':'扣血')+' ↓';
 $('rankList').innerHTML=rows.map(({x,k,row,col,target})=>{
  const area=wipe?x.wipe:x.dmg/(rankAxis===state.dir?target:unit).hp;
  const active=row===pick[0]&&col===pick[1];
  const prev=pinned?.grid[row][col];
  const delta=prev?'<small>'+(wipe?signed(100*(x.wipe-prev.wipe))+' 个百分点':signed(x.dmg-prev.dmg)+' / '+signed(x.kills-prev.kills))+'</small>':'';
  return '<button class="rankRow" data-match-row="'+k+'" aria-pressed="'+active+'"><span>'+target.short+'<small>T'+target.t+' · '+target.hp+'W · '+target.count+' 模型</small></span><span class="'+(wipe?'':'em')+'">'+(x.contact?fmt(x.dmg)+' / '+fmt(x.kills):'—')+(!wipe?delta:'')+'</span><span class="'+(wipe?'em':'')+'">'+(x.contact?percent(x.wipe):'—')+(wipe?delta:'')+'</span><i style="width:'+bound(area*100,0,100)+'%"></i></button>'
 }).join('');
 $('rankList').scrollTop=0;
}
function chooseRank(k){
 pick=rankAxis==='A'?[fixedRank,k]:[k,fixedRank];
 $('rankPanel').close();updateSelection();positionPick();
}
function setupPhoneMatrix(){
 const embedded=window.parent!==window;
 document.documentElement.classList.toggle('framed',embedded);
 if(embedded&&window===globalThis){
  // A file opened as a sandboxed srcdoc has an opaque origin. No army data
  // crosses the boundary. The host may only dismiss the visible top dialog.
  const dialogs=Array.from(document.querySelectorAll('dialog'));
  const notify=()=>window.parent.postMessage({kind:'rosterlab:overlay',open:dialogs.some(d=>d.open)},'*');
  const observer=new MutationObserver(notify);
  for(const d of dialogs)observer.observe(d,{attributes:true,attributeFilter:['open']});
  window.addEventListener('message',e=>{
   if(e.source===window.parent&&e.data==='rosterlab:back'&&phoneMode.matches)
    dialogs.filter(d=>d.open).at(-1)?.close()
  })
 }
 const commands=document.querySelector('.command'),cp=document.querySelector('.cpLine'),quick=document.querySelector('.quickline'),right=document.querySelector('.right'),strip=document.querySelector('.stripBtns'),phone=$('adjustOptions');
 const arrange=()=>{
  const small=phoneMode.matches;
  document.documentElement.classList.toggle('phoneGrid',small);
  if(small){
   quick.append($('rankBtn'),$('pinBtn'),$('foldGrid'));
   foldControl(requestedFold??shortGrid.matches);
   $('adjustActions').append($('preset'),$('help'),$('resetAll'));
   phone.append(cp,$('active'),$('extra'));
   $('resultContent').append($('inspector'));
   $('options').setAttribute('aria-haspopup','dialog')
  }else{
   foldControl(false);
   for(const d of document.querySelectorAll('dialog.phonePanel[open]:not(#rankPanel)'))d.close();
   right.append($('help'),$('resetAll'));strip.append($('rankBtn'),$('preset'),$('pinBtn'));
   commands.append(cp,$('extra'),$('active'));
   $('gridbox').after($('inspector'));
   $('options').removeAttribute('aria-haspopup')
  }
  expanded=false
 };
 arrange();
 $('foldGrid').onclick=()=>{
  requestedFold=$('foldGrid').getAttribute('aria-expanded')==='true';
  foldControl(requestedFold);positionPick()
 };
 shortGrid.addEventListener('change',()=>{
  if(phoneMode.matches){requestedFold=null;foldControl(shortGrid.matches);positionPick()}
 });
 $('rankUnit').onchange=ev=>{fixedRank=+ev.target.value;showRank()};
 $('adjust').addEventListener('close',()=>{if(!$('adjust').open){expanded=false;drawOptions()}});
 phoneMode.addEventListener('change',()=>{arrange();redraw(false)});
 let req;
 window.addEventListener('resize',()=>{
  cancelAnimationFrame(req);
  req=requestAnimationFrame(()=>{sizeGrid();positionPick()})
 });
}
