import {drawTerrain,terrainInfo,terrainLegend} from './terrain.mjs';
import {h} from './html.mjs';
import {guideFile,missions,missionId,battlefield,schematic} from './battlefields.mjs';
import {guideCache,embeddedGuide,verifyGuide,openGuide,viewportReader} from './guide-file.mjs';

const link=(url,text)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
const control=(key,name,opts='')=>`<button type="button" data-map="${key}" ${opts}>${name}</button>`;
const step=[1,1.5,2,3];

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
 <li>摆好 <b>44″ × 60″</b> 的桌面。${atlas?'点击地图上的底板查看量距，先铺地形底板':'根据手册的距离标注先铺地形底板'}，再摆建筑和目标点。</li>
 <li>图中<b class="bg-green">绿</b>代表密集地形，<b class="bg-gold">黄</b>代表轻型地形。${atlas?'「合」表示一整块地形区，「分」表示分开计算。':'睁眼标志表示一整块地形区，斜线划过的眼睛表示分开计算。'}</li>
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
 let zoom=0,turn=0,mode=atlas?'terrain':'map',doc=null,job=0,attempt=0,loading=false,plate=0;
 let status='',message='',checking=false,selected=false,cached=false,storedBlob=null;
 let picture=null,prevKey='',viewer=null;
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
  return [['terrain','完整地形'],['measure','摆放尺寸'],['zone','部署区'],...(doc?[['map','原图'],['page','整页'],['key','图例']]:[])]
 }
 function toolbar(){
  const r=pair();
  if(viewer?.open)return `<div class="bg-full-tools"><div>${[0,1,2].map(i=>control('layout'+i,'ABC'[i],`aria-pressed="${i===variant}"`)).join('')}</div>
   <div>${control('turn','↻','aria-label="顺时针旋转 90 度"')}
   ${control('less','−','aria-label="缩小" '+(zoom?'':'disabled'))}${control('fit',Math.round(100*step[zoom])+'%','aria-label="恢复初始缩放"')}${control('more','＋','aria-label="放大" '+(zoom===step.length-1?'disabled':''))}</div>
   ${atlas?control(mode==='measure'?'view-terrain':'view-measure',mode==='measure'?'全图':'量距'):''}
   ${control('shrink','关闭','autofocus')}</div>`;
  return `<div class="bg-map-title"><div><b>布局 ${r.letter} · ${r.zone.name}</b>${r.revised?'<em>12 月修订</em>':''}</div>
  ${link(r.url,'手册第 '+r.page+' 页')}</div>
  <div class="bg-tools">
   <div class="bg-view-choices">${views().map(([key,label])=>control('view-'+key,label,`aria-pressed="${(atlas||doc?mode:'zone')===key}"`)).join('')}</div>
   <div class="bg-zoom">
   ${control('expand','看大图','class="primary"')}
   ${control('turn','↻','aria-label="顺时针旋转 90 度" title="顺时针旋转 90 度"')}
   ${control('less','−','aria-label="缩小" '+(zoom?'':'disabled'))}
   ${control('fit',Math.round(100*step[zoom])+'%','aria-label="恢复初始缩放"')}
   ${control('more','＋','aria-label="放大" '+(zoom===step.length-1?'disabled':''))}
   </div></div>`
 }
 function library(){
  const download=link(guideFile.url,'下载官方 PDF');
  const info=`<div class="bg-manual"><div class="bg-state"><span>${status||(doc?'已就绪':atlas?'对照原手册 · 可选':'精确地形与尺寸')}</span>${doc?'':' '+download}</div>
  ${loading?'<p>正在核验并打开手册，稍后显示尺寸图…</p>':''}
  ${message?`<div class="bg-error" role="alert">${h(message)}</div>`:''}
  ${!embedded&&!doc&&!loading?`<p>${atlas?'已内置 45 张摆桌图，查看官方原页时再导入英文 PDF。':'先下载英文原版，再选择文件。手册仅保存在本机，随身版和备份不含 PDF。'}</p>
   ${control('choose',atlas?'导入手册对照':'导入手册，离线看图',atlas?'':'class="primary"')}`:''}
  ${doc&&!embedded?`<div class="bg-stash">${control('forget',cached?'移除本机手册':'关闭手册','class="link"')}${link(guideFile.url,'官方原件')}</div>`:''}
  ${!doc&&embedded&&!loading?control('retry','重新打开'):''}
  ${doc&&embedded?'<small>个人设备使用 · 随身版和备份不含手册</small>':''}
  </div>`;
  return (atlas?terrainLegend():'')+info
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
     <div data-bg="toolbar"></div>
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
  const maxH=large?Math.max(100,frame.clientHeight-12):window.matchMedia('(max-width: 760px)').matches?Math.min(620,Math.max(390,window.innerHeight*.68)):Math.max(380,window.innerHeight-(mode==='measure'?403:346));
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
  showPicture(host.firstElementChild,caption||'部署区示意 · 网格每格 4″，地形、目标点和具体尺寸请查看手册第 '+r.page+' 页。','zone')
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
   const {svg,current}=drawTerrain(atlas,r,turn,mode==='measure'?plate:-1);
   host.innerHTML=svg;
   showPicture(host.firstElementChild,'',mode);
   part('caption').innerHTML=terrainInfo(current,turn);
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
   const canvas=await reader.draw(doc,n,mode!=='map',mode==='map'?1440:1680);
   if(!view||job!==id||!canvas)return;
   showPicture(canvas,mode==='key'?'第 8 页 · 地形、部署区与目标点图例':`手册第 ${n} 页 · ${r.letter}　尺寸以英寸为准，放大后可拖动或滚动。`,mode)
  }catch(ex){
   if(job!==id||!view)return;
   prevKey='';
   sketch(r,'此设备未能绘制手册，已显示部署区。请用右上方链接打开官方原图。');
   console.warn('Guide view',ex.message)
  }
 }
 function refresh(){
  if(!view)return;
  const active=document.activeElement?.dataset?.map;
  part('choices').innerHTML=choices();part('toolbar').innerHTML=toolbar();
  part('library').innerHTML=library();
  if(active)view.querySelector('[data-map="'+active+'"]')?.focus({preventScroll:true});
  draw()
 }
 function closeDocument(){
  job++;reader.clear();prevKey='';picture=null;
  const old=doc;doc=null;
  if(old)old.loadingTask.destroy().catch(()=>{})
 }
 async function open(file,persist=false){
  if(checking||doc)return;
  const id=++attempt;
  checking=loading=true;message='';status='正在读取手册';refresh();
  try{
   if(!file&&embedded)file=embeddedGuide(embedded);
   if(!file){
    file=storedBlob||await guideCache('read');
    if(!file){status='';return}
    cached=!storedBlob||cached
   }
   const bytes=await verifyGuide(file);
   if(id!==attempt)return;
   const next=await openGuide(kit,bytes);
   if(id!==attempt){await next.loadingTask.destroy();return}
   doc=next;if(!atlas||persist)mode='map';
   if(persist){
    try{
     // Persist a snapshot, not a File backed by a removable Android document provider.
     const snapshot=new Blob([await file.arrayBuffer()],{type:'application/pdf'});
     await guideCache('write',snapshot);
     cached=true
    }catch{message='浏览器未能保存手册，本次仍可使用。'}
   }
   if(!embedded)storedBlob=file;
   status=embedded?'本机手册 · 离线可用':cached?'已保存在本机 · 离线可用':'本次已打开 · 未持久保存'
  }catch(ex){
   if(id!==attempt)return;
   status='';
   if(file){
    message=/^(请选用|当前浏览器|手册页)/.test(ex.message)?ex.message:'无法打开手册，请用最新版 Chrome、Edge 或 Android 系统 WebView 重试，或打开官方页码链接。';
    console.warn('Local guide',ex.message)
   }else message='不能读取本机缓存。仍可选择 PDF 在本次使用。'
  }finally{
   if(id===attempt){checking=loading=false;refresh()}
  }
 }
 async function forget(){
  if(checking||!doc||!confirm('仅移除本应用中的手册副本？原 PDF 和军表会保留。'))return;
  try{if(cached)await guideCache('remove')}catch{toast('本机副本暂时无法移除，请稍后重试。');return}
  cached=false;storedBlob=null;status=message='';closeDocument();mode=atlas?'terrain':'map';refresh()
 }
 function choose(key){
  if(key==='expand'){
   viewer.append(view.querySelector('.bg-board'));
   viewer.showModal();refresh();align();viewer.querySelector('[data-map=shrink]')?.focus();return
  }
  if(key==='shrink'){viewer.close();return}
  if(key==='choose'){input.value='';input.click();return}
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
  }else if(key.startsWith('view-')){mode=key.slice(5);zoom=turn=0}
  else if(key==='turn'){turn=(turn+90)%360}
  else if(key==='fit'){zoom=0}
  else if(key==='more'){zoom=Math.min(zoom+1,step.length-1)}
  else if(key==='less'){zoom=Math.max(zoom-1,0)}
  if(/^(sync|side|layout|random)/.test(key)){
   if(mode==='key')mode=atlas?'terrain':'map';
   if(mode==='measure')plate=0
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
   view.querySelector('.bg-tips').before(viewer.querySelector('.bg-board'));
   refresh();align();frame.focus({preventScroll:true})
  });
  const win=part('window');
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
   plate=Number(obj.dataset.plate);
   mode='measure';refresh();
   win.scrollLeft=pos[0];win.scrollTop=pos[1];
   if(key)win.querySelector('[data-plate="'+plate+'"]')?.focus({preventScroll:true})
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
  view=null;attempt++;checking=loading=false;status=message='';closeDocument();
  if(cached)storedBlob=null
 }
 return {mount,leave}
}
