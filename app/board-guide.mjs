import {drawTerrain,terrainInfo,terrainLegend} from './terrain.mjs';
import {h} from './html.mjs';
import {guideFile,missions,missionId,battlefield,schematic} from './battlefields.mjs';
import {guideCache,embeddedGuide,verifyGuide,openGuide,viewportReader,fetchGuide} from './guide-file.mjs';
import {guideFailure} from './guide-compat.mjs';

const link=(url,text)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
const control=(key,name,opts='')=>`<button type="button" data-map="${key}" ${opts}>${name}</button>`;
const step=[1,1.5,2,3,4];

function pickers(which,chosen,roster){
 const m=missions[chosen];
 return `<div class="bg-side" role="group" aria-label="${which?'对方':'己方'}任务">
 <div><span>${which?'对方':'己方'}</span><strong style="color:${m.ink}">${m.name}</strong><small>${h(roster||'手动')}</small></div>
 <div class="bg-colors">${missions.map((v,i)=>control('side'+which+'-'+i,
  `<i aria-hidden="true"></i>${v.color}`,`style="--tone:${v.ink}" aria-label="${v.color} · ${v.name}" title="${v.name} / ${v.en}" aria-pressed="${chosen===i}"`)).join('')}</div></div>`
}

function setup(atlas){
 return `<section class="bg-tips">
 <h2>摆桌顺序</h2>
 <ol>
 <li>摆好 <b>44″ × 60″</b> 的桌面。${atlas?'尺寸图中，沿细线从桌边量到黑点，点底板可看两角距离。先摆好底板':'根据手册的距离标注先铺地形底板'}，再摆建筑和目标点。</li>
 <li>图中<b class="bg-green">绿</b>代表密集地形，<b class="bg-gold">黄</b>代表轻型地形。${atlas?'「合」或睁眼表示整块地形区，「分」或划线眼睛表示分开计算。':'睁眼标志表示一整块地形区，斜线划过的眼睛表示分开计算。'}</li>
 <li>确认双方桌边后掷骰，胜者决定攻守。<b class="bg-red">红区为进攻方</b>，<b class="bg-blue">蓝区为防守方</b>，与任务颜色无关。</li>
 </ol>
 <details><summary>准备地形底板 · 全套 16 块</summary><div class="bg-checklist">
 ${['6″ × 4″|4','10″ × 2.5″|2','6″ × 2″|4','7″ × 11.5″|4','8″ × 11.5″ 多边形|2'].map(text=>{const [size,n]=text.split('|');return `<div><span>${size}</span><b>${n} 块</b></div>`}).join('')}
 </div><small>这是整套用量，各图实际使用数量以图为准。</small></details>
 <div class="bg-source">${link(guideFile.url+'#page=7','地形说明')} · ${link(guideFile.url+'#page=8','符号图例')} · ${link('https://www.warhammer-community.com/en-gb/downloads/warhammer-40000/','官方更新')}</div>
 </section>`
}

export function boardGuide(root,kit,toast,atlas=null){
 const input=document.getElementById('mapfile'),embedded=document.getElementById('local-guide');
 const reader=viewportReader();
 let view=null,st=null,selection=[0,0],rosters=[],signature='',variant=0;
 let zoom=0,turn=0,mode=atlas?'measure':'map',doc=null,job=0,attempt=0,loading=false,plate=-1;
 let status='',message='',checking=false,selected=false,cached=false,storedBlob=null;
 let picture=null,prevKey='',viewer=null,transfer=null,progress=0,preferred=false;
 function pair(){return battlefield(selection[0],selection[1],variant)}
 function manualPair(){
  return [st.A,st.B].map(id=>st.rs.find(r=>r.id===id))
 }
 function sync(){
  rosters=manualPair();
  const ids=rosters.map(r=>missionId(r?.mission));
  selection=ids.map(v=>v<0?0:v);
  selected=true;
  return ids.includes(-1)
 }
 function views(){
  if(!atlas)return doc?[['map','地图'],['page','整页'],['key','图例'],['zone','部署区']]:[['zone','部署区示意']];
  return [['map',doc?'高清原图':'高清原图 ↓'],['measure','摆放尺寸'],['terrain','地形编号'],['zone','部署区'],...(doc?[['page','整页'],['key','图例']]:[])]
 }
 function toolbar(){
  const r=pair();
  if(viewer?.open)return `<div class="bg-full-tools"><div>${[0,1,2].map(i=>control('layout'+i,'ABC'[i],`aria-pressed="${i===variant}"`)).join('')}</div>
   <div>${control('turn','↻','aria-label="顺时针旋转 90 度"')}
   ${control('less','−','aria-label="缩小" '+(zoom?'':'disabled'))}${control('fit',Math.round(100*step[zoom])+'%','aria-label="恢复初始缩放"')}${control('more','＋','aria-label="放大" '+(zoom===step.length-1?'disabled':''))}</div>
   ${atlas&&mode!=='map'?control('view-map',doc?'原图':'原图 ↓',checking?'disabled':''):''}
   ${atlas?control(mode==='measure'&&plate<0?'view-terrain':'view-measure',mode==='measure'?(plate<0?'编号':'半场'):'尺寸'):''}
   ${control('shrink','关闭','autofocus')}</div>`;
  return `<div class="bg-map-title"><div><b>布局 ${r.letter} · ${r.zone.name}</b>${r.revised?'<em>12 月修订</em>':''}</div>
  ${link(r.url,'手册第 '+r.page+' 页')}</div>
  <div class="bg-tools">
   <div class="bg-view-choices">${views().map(([key,label])=>control('view-'+key,label,`aria-pressed="${(atlas||doc?mode:'zone')===key}" ${key==='map'&&!doc?'title="从官方获取 19.5 MB 手册，保存在本机"'+(checking?' disabled':''):''}`)).join('')}</div>
   <div class="bg-zoom">
   ${control('expand','看大图','class="primary"')}
   ${control('turn','↻','aria-label="顺时针旋转 90 度" title="顺时针旋转 90 度"')}
   ${control('less','−','aria-label="缩小" '+(zoom?'':'disabled'))}
   ${control('fit',Math.round(100*step[zoom])+'%','aria-label="恢复初始缩放"')}
   ${control('more','＋','aria-label="放大" '+(zoom===step.length-1?'disabled':''))}
   </div></div>`
 }
 function transferHint(){
  if(!atlas)return '';
  if(transfer)return `<div class="bg-transfer" role="status"><span>正在获取官方原图　<b data-bg="percent">${progress}%</b></span>${control('cancel-guide','取消')}</div>`;
  if(!doc&&checking)return '<div class="bg-transfer" role="status">正在读取本机手册…</div>';
  if(message)return `<div class="bg-transfer error" role="alert"><span>${h(message)}${doc?'':' '+link(guideFile.url,'下载官方 PDF')}</span>${doc?'':control('choose','选择 PDF')}</div>`;
  if(!doc)return '<div class="bg-transfer tip">「高清原图」首次从官方下载 19.5 MB，保存后可离线看图。</div>';
  return ''
 }
 function library(){
  const download=link(guideFile.url,'下载官方 PDF');
  const info=`<div class="bg-manual"><div class="bg-state"><span>${status||(doc?'已就绪':atlas?'对照原手册 · 可选':'精确地形与尺寸')}</span>${doc?'':' '+download}</div>
  ${loading?'<p>正在读取手册…</p>':''}
  ${message?`<div class="bg-error" role="alert">${h(message)}</div>`:''}
  ${!embedded&&!doc&&!loading?`<p>${atlas?'内置 45 张摆桌图。点「高清原图」获取官方布局，也可以把已下载的英文手册拖到地图上。手册仅保存在本机。':'先下载英文原版，再选择文件。手册仅保存在本机，随身版和备份不含 PDF。'}</p>
   ${control('choose',atlas?'选择本机 PDF':'导入手册，离线看图',atlas?'':'class="primary"')}`:''}
  ${doc&&!embedded?`<div class="bg-stash">${control('forget',cached?'移除本机手册':'关闭手册','class="link"')}${link(guideFile.url,'官方原件')}</div>`:''}
  ${!doc&&embedded&&!loading?control('retry','重新打开'):''}
  ${doc&&embedded?'<small>个人设备使用 · 随身版和备份不含手册</small>':''}
  </div>`;
  return (atlas?terrainLegend(mode==='map'&&!!doc):'')+info
 }
 function choices(){
  const r=pair(),m=selection.map(i=>missions[i]);
  const names=selection.map((i,j)=>selected&&missionId(rosters[j]?.mission)===i?rosters[j].name:'');
  return `<div class="bg-controls">
   <div class="bg-pick-title"><h2>双方任务</h2>${control('sync','从矩阵同步','class="link" title="读取攻防矩阵所选两份军表的任务，不修改军表"')}</div>
   ${pickers(0,selection[0],names[0])}${pickers(1,selection[1],names[1])}
   <div class="bg-pick-title bg-pick-layout"><h2>选择布局</h2>${control('random','随机抽一张','class="link"')}</div>
   <div class="bg-variants" role="group" aria-label="选择布局">${[0,1,2].map(i=>control('layout'+i,`<b>${'ABC'[i]}</b><span>第 ${i+1} / ${i+4} / ${i+7} 轮</span>`,`aria-pressed="${variant===i}"`)).join('')}</div>
   <small>赛事指定优先。建议按 A → B → C 循环，双方也可约定随机。</small>
   <div class="bg-note"><span>${m[0].color} × ${m[1].color}</span><span>${r.zone.axis}边部署</span><span>${r.count} 个目标点</span></div>
   <p class="bg-depth">${r.zone.note}</p>
  </div>`
 }
 function skeleton(){
  return `<div class="bg-title"><div><small class="tag">EVENT COMPANION　 /　 ${guideFile.date}</small><h1>任务地图</h1></div>
    <span>15 种配对 · 45 张布局${atlas?' · 已内置':''}</span></div>
   <dialog class="bg-enlarge" aria-label="放大查看战场布局"></dialog>
   <div class="bg-grid">
    <div data-bg="choices"></div>
    <div data-bg="library" aria-live="polite"></div>
    <section class="bg-board" aria-label="战场布局">
     <div data-bg="toolbar"></div><div data-bg="transfer"></div>
     <div class="bg-window" data-bg="window" tabindex="0" aria-label="地图。放大后可滚动查看细节"><div data-bg="stage" class="bg-stage"></div></div>
     <div data-bg="caption" class="bg-caption" role="status"></div>
    </section>
    ${setup(atlas)}
   </div>`
 }
 const part=name=>view?.querySelector('[data-bg="'+name+'"]');
 function align(center=true){
  if(!view||!picture)return;
  const frame=part('window'),stage=part('stage'),rotated=turn%180!==0;
  const ratio=picture.tagName.toLowerCase()==='canvas'?picture.width/picture.height:50/66;
  const large=viewer?.open;
  const maxH=large?Math.max(100,frame.clientHeight-12):window.matchMedia('(max-width: 760px)').matches?Math.min(620,Math.max(390,window.innerHeight*.68)):Math.max(380,window.innerHeight-(mode==='measure'&&plate>=0?403:338));
  const aspect=rotated?1/ratio:ratio;
  const base=Math.max(1,Math.min(frame.clientWidth-12,maxH*aspect));
  const width=base*step[zoom],height=width/aspect;
  frame.classList.toggle('bg-pannable',zoom!==0);
  frame.style.height=large?'':Math.ceil(base/aspect+12)+'px';
  const w=Math.max(width,frame.clientWidth),hh=Math.max(height,frame.clientHeight);
  stage.style.width=w+'px';stage.style.height=hh+'px';
  picture.style.width=(rotated?height:width)+'px';
  picture.style.height=(rotated?width:height)+'px';
  picture.style.transform='translate(-50%,-50%) rotate('+turn+'deg)';
  if(center){frame.scrollLeft=(w-frame.clientWidth)/2;frame.scrollTop=(hh-frame.clientHeight)/2}
 }
 function showPicture(element,caption,kind){
  const stage=part('stage');picture=element;
  stage.replaceChildren(element);stage.dataset.kind=kind;
  part('caption').textContent=caption;
  part('window').setAttribute('aria-busy','false');align()
 }
 function sketch(r,caption){
  const host=document.createElement('div');
  host.innerHTML=schematic(r.style,turn);
  showPicture(host.firstElementChild,caption||'部署区示意 · 网格每格 1″，地形、目标点和具体尺寸请查看手册第 '+r.page+' 页。','zone')
 }
 async function draw(){
  if(!view)return;
  const r=pair(),n=mode==='key'?8:r.page;
  const plan=atlas&&(mode==='terrain'||mode==='measure');
  const key=plan?[mode,n,turn,plate].join('-'):doc&&mode!=='zone'?mode+n:'zone'+n+'-'+turn;
  if(key===prevKey&&picture){align();return}
  prevKey=key;
  const id=++job;
  reader.cancel();
  if(plan){
   const host=document.createElement('div');
   const {svg,current,plan:dimensions}=drawTerrain(atlas,r,turn,mode==='measure'?plate:-1,mode==='measure');
   host.innerHTML=svg;
   showPicture(host.firstElementChild,'',mode);
   part('caption').innerHTML=terrainInfo(current,turn,dimensions);
   if(viewer?.open)align();
   return
  }
  if(!doc||mode==='zone'){
   sketch(r);return
  }
  const frame=part('window');
  frame.setAttribute('aria-busy','true');
  const stage=part('stage');
  picture=null;
  stage.dataset.kind='loading';
  stage.innerHTML='<span>正在展开第 '+n+' 页…</span>';
  part('caption').textContent='正在本机读取手册…';
  try{
   const canvas=await reader.draw(doc,n,mode!=='map',mode==='map'?1920:1680);
   if(!view||job!==id||!canvas)return;
   showPicture(canvas,mode==='key'?'第 8 页 · 地形、部署区与目标点图例':`官方手册第 ${n} 页 · 布局 ${r.letter}　${cached?'已保存至本机':'仅本次可用'} · 点击＋放大，拖动看细节。`,mode)
  }catch(ex){
   if(job!==id||!view)return;
   prevKey='';
   if(atlas){mode='measure';plate=-1;message=guideFailure(ex,'render');refresh()}
   else sketch(r,'此设备未能绘制手册，已显示部署区。请用右上方链接打开官方原图。');
   console.warn('Guide view',ex.message)
  }
 }
 function refresh(){
  if(!view)return;
  const active=document.activeElement?.dataset?.map;
  part('choices').innerHTML=choices();part('toolbar').innerHTML=toolbar();
  part('library').innerHTML=library();
  part('transfer').innerHTML=transferHint();
  if(active)view.querySelector('[data-map="'+active+'"]')?.focus({preventScroll:true});
  draw()
 }
 function closeDocument(){
  job++;reader.clear();prevKey='';picture=null;
  const old=doc;doc=null;
  if(old)old.loadingTask.destroy().catch(()=>{})
 }
 async function downloadGuide(){
  if(transfer||doc||checking)return;
  const controller=new AbortController();
  transfer=controller;progress=0;message='';refresh();
  const limit=setTimeout(()=>controller.abort(),95000);
  try{
   const file=await fetchGuide(controller.signal,n=>{
    if(!view||transfer!==controller)return;
    progress=n;const el=part('percent');if(el)el.textContent=n+'%'
   });
   if(!view||transfer!==controller||controller.signal.aborted)return;
   transfer=null;await open(file,true)
  }catch{
   if(transfer===controller&&view)message='未能获取原图。可重试，或下载后选择 PDF。'
  }finally{
   clearTimeout(limit);
   if(transfer===controller){transfer=null;refresh()}
  }
 }
 function stopDownload(){
  const job=transfer;
  if(!job)return;
  transfer=null;job.abort()
 }
 async function open(file,persist=false){
  if(checking||doc)return;
  const id=++attempt;
  const picked=persist&&file instanceof File;
  let stage='verify';
  checking=loading=true;message='';status='正在读取手册';refresh();
  try{
   if(!file&&embedded)file=embeddedGuide(embedded);
   if(!file){
    file=storedBlob||await guideCache('read');
    if(id!==attempt)return;
    if(!file){status='';cached=false;return}
    cached=!storedBlob||cached
   }
   const bytes=await verifyGuide(file);
   if(id!==attempt)return;
   // PDF.js can transfer the byte buffer to a worker. Snapshot a File now,
   // while its verified bytes are available. A downloaded Blob is already
   // independent of the Android document provider and needs no second read.
   if(picked)file=new Blob([bytes],{type:'application/pdf'});
   stage='open';
   const next=await openGuide(kit,bytes);
   if(id!==attempt){await next.loadingTask.destroy();return}
   doc=next;if(!atlas||persist||!preferred){mode='map';plate=-1}
   if(persist){preferred=false;zoom=turn=0}
   if(persist){
    try{
     await guideCache('write',file);
     if(id!==attempt)return;
     cached=true
    }catch{if(id!==attempt)return;cached=false;message='浏览器未能保存手册，本次仍可使用。'}
   }
   if(!embedded)storedBlob=cached?null:file;
   status=embedded?'本机手册 · 离线可用':cached?'已保存在本机 · 离线可用':'本次已打开 · 未持久保存'
  }catch(ex){
   if(id!==attempt)return;
   status='';
   if(file){
    message=guideFailure(ex,stage);
    console.warn('Local guide',ex.message)
   }else message='不能读取本机缓存。仍可选择 PDF 在本次使用。'
  }finally{
   if(id===attempt){
    checking=loading=false;refresh();
    // The mobile file picker can be a whole screen below the map. Return to
    // the result after an explicit choice, never on a background cache read.
    if(picked&&matchMedia('(max-width: 760px)').matches)requestAnimationFrame(()=>{
     if(id!==attempt||!view||viewer?.open)return;
     const board=view.querySelector('.bg-board'),top=board.getBoundingClientRect().top;
     if(top<0||top>innerHeight*.35)board.scrollIntoView({block:'start'})
    })
   }
  }
 }
 async function forget(){
  if(checking||!doc||!confirm('仅移除本应用中的手册副本？原 PDF 和军表会保留。'))return;
  try{if(cached)await guideCache('remove')}catch{toast('本机副本暂时无法移除，请稍后重试。');return}
  cached=false;storedBlob=null;status=message='';closeDocument();mode=atlas?'measure':'map';plate=-1;preferred=false;refresh()
 }
 function choose(key){
  if(key==='expand'){
   viewer.append(view.querySelector('.bg-board'));
   viewer.showModal();refresh();align();viewer.querySelector('[data-map=shrink]')?.focus();return
  }
  if(key==='shrink'){viewer.close();return}
  if(key==='cancel-guide'){stopDownload();refresh();return}
  if(key==='view-map'&&!doc&&atlas){downloadGuide();return}
  if(key==='choose'){if(transfer||checking)return;input.value='';input.click();return}
  if(key==='forget'){forget();return}
  if(key==='retry'){open();return}
  if(key==='nextPlate'||key==='prevPlate'){
   plate=(plate+(key==='nextPlate'?1:15))%16;mode='measure'
  }else if(key==='sync'){
   if(sync())toast('部分军表未选择已知任务，已用绿色占领与坚守暂代，可手动调整。');
  }else if(key.startsWith('side')){
   selection[Number(key[4])]=Number(key[6]);
  }else if(key.startsWith('layout'))variant=Number(key[6]);
  else if(key==='random'){
   const roll=1+Math.floor(Math.random()*6);variant=Math.floor((roll-1)/2);
   toast('D6 掷出 '+roll+'，使用布局 '+pair().letter)
  }else if(key.startsWith('view-')){
   const next=key.slice(5);
   if(!['measure','terrain','zone'].includes(next)||!['measure','terrain','zone'].includes(mode))zoom=turn=0;
   if(transfer)stopDownload();
   mode=next;plate=-1;preferred=mode!=='map';message=''
  }
  else if(key==='turn'){turn=(turn+90)%360}
  else if(key==='fit'){zoom=0}
  else if(key==='more'){zoom=Math.min(zoom+1,step.length-1)}
  else if(key==='less'){zoom=Math.max(zoom-1,0)}
  if(/^(sync|side|layout|random)/.test(key)){
   if(mode==='key')mode=atlas?'measure':'map';
   plate=-1
  }
  refresh()
 }
 input.addEventListener('change',()=>{const f=input.files?.[0];input.value='';if(f)open(f,true)});
 let resize;
 window.addEventListener('resize',()=>{if(view){clearTimeout(resize);resize=setTimeout(()=>align(),120)}});
 function mount(state){
  st=state;
  const sig=JSON.stringify(manualPair().map(r=>[r?.id,r?.mission,r?.name]));
  if(signature!==sig){
   signature=sig;
   if(sync())toast('缺少任务的一方暂按绿色占领与坚守显示，可手动选择。')
  }
  view=document.createElement('div');view.className='bg-guide';view.innerHTML=skeleton();root.replaceChildren(view);
  viewer=view.querySelector('dialog.bg-enlarge');
  viewer.addEventListener('close',ev=>{
   if(!view||ev.target!==viewer)return;
   const frame=part('window');
   view.querySelector('.bg-grid > .bg-tips').before(viewer.querySelector('.bg-board'));
   refresh();align();frame.focus({preventScroll:true})
  });
  const win=part('window');
  const board=view.querySelector('.bg-board');
  board.addEventListener('dragover',ev=>{
   if(!ev.dataTransfer?.types.includes('Files'))return;
   ev.preventDefault();
   ev.dataTransfer.dropEffect=doc||checking?'none':'copy';
   if(!doc&&!checking)board.classList.add('bg-drop')
  });
  board.addEventListener('dragleave',ev=>{
   if(!board.contains(ev.relatedTarget))board.classList.remove('bg-drop')
  });
  board.addEventListener('drop',ev=>{
   ev.preventDefault();board.classList.remove('bg-drop');
   if(doc||checking||!ev.dataTransfer?.files.length)return;
   stopDownload();open(ev.dataTransfer.files[0],true)
  });
  let pan=null,dragged=false;
  win.addEventListener('pointerdown',e=>{
   dragged=false;
   if(e.pointerType!=='mouse'||e.button!==0||!zoom)return;
   pan=[e.clientX,e.clientY,win.scrollLeft,win.scrollTop];
   e.preventDefault()
  });
  win.addEventListener('pointermove',e=>{
   if(!pan)return;
   if(!dragged&&Math.hypot(pan[0]-e.clientX,pan[1]-e.clientY)<4)return;
   if(!dragged){win.setPointerCapture(e.pointerId);dragged=true}
   win.scrollLeft=pan[2]+pan[0]-e.clientX;win.scrollTop=pan[3]+pan[1]-e.clientY
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])win.addEventListener(key,()=>{pan=null});
  win.addEventListener('pointerleave',()=>{if(!dragged)pan=null});
  function selectPlate(obj,key=false){
   if(!obj||(!key&&dragged))return;
   const pos=[win.scrollLeft,win.scrollTop];
   if(transfer)stopDownload();preferred=true;
   plate=mode==='measure'&&plate===Number(obj.dataset.plate)?-1:Number(obj.dataset.plate);
   mode='measure';refresh();
   win.scrollLeft=pos[0];win.scrollTop=pos[1];
   if(key)win.querySelector('[data-plate="'+obj.dataset.plate+'"]')?.focus({preventScroll:true})
  }
  win.addEventListener('click',e=>selectPlate(e.target.closest('[data-plate]')));
  win.addEventListener('keydown',e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-plate]')){
    e.preventDefault();selectPlate(e.target,true)
   }
  });
  win.addEventListener('dblclick',()=>{zoom=zoom?0:2;refresh()});
  view.addEventListener('click',ev=>{const b=ev.target.closest('[data-map]');if(b&&!b.disabled)choose(b.dataset.map)});
  prevKey='';refresh();
  if(!doc&&!checking)open()
 }
 function leave(){
  if(!view)return;
  if(viewer?.open)viewer.close();viewer=null;
  stopDownload();view=null;attempt++;checking=loading=false;status=message='';closeDocument();
  if(atlas){mode='measure';plate=-1;preferred=false;zoom=turn=0}
  if(cached)storedBlob=null
 }
 return {mount,leave}
}
