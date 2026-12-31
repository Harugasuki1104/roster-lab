import {rideEditor} from './ride-view.mjs';
import {forgetRide,reconcileRides} from './transport.mjs';
import {rememberKit} from './kit-compact.mjs';
import {adjustItem,resizeLoose} from './kit-steps.mjs';
import {competitionSeed,addMissing} from './tournament.mjs';
import {androidFiles,inAndroid} from './android.mjs';
import {duelPage} from './duel.mjs';
import {boardGuide} from './board-guide.mjs';
import {unpackEmbedded} from './bundled.mjs';
import {checkAtlas} from './terrain.mjs';
import {rosterPicker} from './roster-pick-view.mjs';
import {phoneNavigation,unitTools} from './phone.mjs';
import {addAndJoin} from './join-candidates.mjs';
import {moveMember,formationContext,fixRoles} from './formation.mjs';
import {joinGuide} from './formation-view.mjs';
import {enhancementGuide} from './enhancement-view.mjs';
import {chooseMelee} from './armament.mjs';
import {syncMandatory,addEnhancement,removeEnhancement,promotion,marksFor} from './upgrades.mjs';
import {swapPanel} from './kit-view.mjs';
import {memberTitle} from './labels-zh.mjs';
import {fitMember,roleLabel} from './kit-fit.mjs';
import {cohorts,editsFor,applyChange,writePlan,resetPlan,resized,repairOptions,matchLine,inventory,changeText} from './kit-edit.mjs';
import {sourceProgress,sourceCurrent,sourceFailure} from './source-panel.mjs';
import {checkApp,appUpdatePanel,statusText} from './app-release.mjs';
import {eventPanel,openPack,changePack,liveActions,packPanel,packBanner,makeSamples,packName} from './packs.mjs';
import {alignAllies,titans} from './allies.mjs';
import {normalizeArmy,chapterChecks} from './chapters.mjs';
import {stamp,restoreBindings,refreshCosts} from './snapshot.mjs';
import {catalog,number} from './catalog.mjs';
import {openLibrary} from './persistence.mjs';
import {backupView,storagePanel,saveLabel,storageNotice,versionsPanel,portablePage} from './backup-view.mjs';
import {cloneRoster,decode,backup,merge,KEY} from './library.mjs';
import {empty,fromText,inspect,members,toText} from './roster.mjs';
import {h,btn,sel,field,options,warnings,home,rows,editor,setup,unitList,database,cardView,allyPanel} from './views.mjs';
import {renderMatch} from './match.mjs';
export async function start(data,source,shell,mountMatrix){
 const $=id=>document.getElementById(id),root=$('root'),dlg=$('dialog');
 const context=await openPack(data.starter,source.portable,data.snapshot);
 const pack=context.current;
 const db=catalog(pack);
 db.packTitle=packName(pack);
 db.communityData=!!context.online;
 db.sourceVersion=context.online?pack.sourceVersion:'';
 const storageKey=source.portable?KEY+':copy:'+source.portable.id:KEY+':community:'+(context.online?'download:':'')+pack.id;
 const examples=()=>pack.events?competitionSeed(pack):makeSamples(pack,db);
 const exampleCount=pack.events?.rosters.length||pack.presets?.length||0;
 let rs=[],timer,dialogName='',temp,html='',lastFile='',added=null;
 let atlas=null;
 if(data.snapshot?.atlas)try{atlas=checkAtlas(await unpackEmbedded(data.snapshot.atlas))}
 catch{context.warning='未能打开内置地形，仍可导入手册。'}
 const st={banner:packBanner(context),db,rs,view:'home',query:'',filter:'',A:'',B:'',dbf:db.allNames[0],dbq:'',legend:false,i:0,j:0,r:null,focus:''};
 const phone=phoneNavigation(st,restoreScreen),files=androidFiles(toast);
 const boards=boardGuide(root,data.pdfKit,toast,atlas);
 const rides=rideEditor({db,dlg,modal,close,edit});
 const picker=rosterPicker({db,dlg,modal,allyPanel,apply:addTeams,bind:replaceCard});
 const duel=duelPage({root,dlg,db,library:()=>rs,modal,close,toast,mountMatrix});
 function restoreScreen(item,previous=false){
  close();
  let view=item.name;st.focus='';
  if(view==='editor'||view==='unit'){
   const r=rs.find(r=>r.id===item.id);
   if(r){
    st.r=r;st.i=Math.max(0,Math.min(r.units.length-1,item.i||0));
    st.j=Math.min((r.units[st.i]?.members.length||1)-1,item.j||0);
    if(view==='unit'&&r.units[st.i])st.focus='unit';
    view='editor'
   }else view='home'
  }else if(view==='card'){view='db';st.focus='card';st.ref=item.ref}
  else if(view==='matrix'&&!html)view='compare';
  render(view,true);
  if(previous&&phone.compact)window.scrollTo(0,phone.scroll());
  if(added)revealAdded()
 }
 function revealUnit(){
  if(!phone.compact)document.querySelector('.picker.active')?.scrollIntoView({block:'nearest'})
 }
 function focusUnit(i,j=0){
  st.i=i;st.j=j;st.focus='unit'
 }
 let vault,older=[],requestSeq=0,activeArmy=null;
 function saveStatus(){
  if(!vault)return;
  const [text,short,paused]=saveLabel(vault),save=$('save');
  save.textContent=text;save.title=text;save.setAttribute('aria-label',text);save.dataset.short=short;save.classList.toggle('paused',paused);
  save.dataset.state=vault.status.pending?'pending':vault.current()?'saved':vault.fileSaved()?'file-only':'unsaved';
  save.dataset.file=vault.status.file.state;save.dataset.db=vault.status.database;
  save.dataset.local=vault.status.local;
  const warning=storageNotice(vault),box=$('save-alert');
  box.hidden=!warning;
  box.innerHTML=warning?h(warning)+' '+btn('backup','备份与恢复','','link'):'';
  if(dlg.open&&dialogName==='backup'&&$('vault'))$('vault').innerHTML=storagePanel(vault,rs.length)
 }
 function toast(msg){
  if(dlg.open){
   let note=dlg.querySelector('.modal-message');
   if(!note){note=document.createElement('div');note.className='modal-message';note.setAttribute('role','status');dlg.querySelector('.modalhead').after(note)}
   note.textContent=msg;clearTimeout(note.timer);note.timer=setTimeout(()=>note.remove(),4500);return
  }
  clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3400)}
 function error(ex){console.error(ex);toast(ex.message||String(ex))}
 const migrate=r=>refreshCosts(db,alignAllies(db,normalizeArmy(db,restoreBindings(db,r))));
 function sync(reason='编辑前'){
  try{rs.forEach(r=>stamp(db,r));return vault.commit(rs,reason)}
  catch(e){vault.status.blocked='军表未通过存档检查，请先导出备份。';saveStatus();error(e)}
 }
 async function chooseVersion(id){
  const seq=++requestSeq,list=vault.status.history;
  const key=id||list[0]?.id;
  const records=key?await vault.getVersion(key):[];
  if(seq!==requestSeq||!['backup','versions'].includes(dialogName))return;
  older=records;
  modal('versions','找回军表',versionsPanel(list,key,older),btn('backup','返回备份与恢复'))
 }
 const seed=()=>source.portable?decode(JSON.stringify(source.portable.data)):examples();
 try{
  vault=await openLibrary({key:storageKey,seed,notify:saveStatus});
  context.migrated=context.online&&vault.rosters.some(r=>r.snapshot&&r.snapshot!==db.points.version);
  rs=vault.rosters.map(r=>migrate(r))
 }catch(e){
  // Never replace unreadable user data with demo data.
  if(!vault){root.textContent='无法读取本机军表，原存档未覆盖。'+e.message;return}
  vault.status.blocked='原存档无法迁移，已停止覆盖。请导出原存档。';
  rs=[];error(e)
 }
 st.rs=rs;st.A=rs[0]?.id||'';st.B=rs[1]?.id||'';
 sync(context.migrated?'数据切换前':'本次打开前');vault.policyState();
 if(context.online&&!context.portable)try{
  const notice=JSON.parse(sessionStorage.getItem('rosterlab:dataset-notice')||'null');
  if(notice?.version===context.installed?.version){
   sessionStorage.removeItem('rosterlab:dataset-notice');
   toast('已切换数据 · '+notice.summary)
  }
 }catch{/* Session storage is optional. */}
 if(vault.status.notice)toast(vault.status.notice);
 function render(view=st.view,top=false){
  phone.remember();
  if(view!=='editor'&&view!=='db')st.focus='';
  if(view==='editor'){
   const team=st.r.units[st.i];
   if(!team)st.focus='';
   if(!team?.members[st.j])st.j=0
  }
  st.view=view;st.rs=rs;phone.update();
  for(const b of document.querySelectorAll('nav button')){
   const on=b.dataset.a===({editor:'home',matrix:'compare'}[view]||view);
   b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
  }
  const scr=document.querySelector('.unitlist')?.scrollTop||0;
  root.classList.toggle('wide',view==='matrix');
  if(view!=='maps')boards.leave();
  if(view==='maps')boards.mount(st);
  else if(view==='duel')duel.mount();
  else if(view==='matrix'){
   root.innerHTML=`<div class="matrixbar flex">${btn('compare','← 重新配对')}<span class="grow">独立满编交战　·　${h(db.points.version)}</span>${btn('scope','计算范围')+btn('exportmatrix','导出独立 HTML','','primary')}</div><iframe id="matrix" title="双向攻防矩阵" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>`;
   const frame=$('matrix');
   frame.onload=()=>{
    if(frame!==$('matrix'))return;
    const doc=frame.contentDocument;
    if(!doc){
     // Some file viewers give the parent an opaque origin. Keep script execution
     // sandboxed in a separate frame in that case. Never combine the permissions.
     const isolated=document.createElement('iframe');
     isolated.id=frame.id;isolated.title=frame.title;
     isolated.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox');
     isolated.srcdoc=html;frame.replaceWith(isolated);return
    }
    if(doc.getElementById('gridbox')){
     doc.querySelector('noscript')?.remove();
     mountMatrix(activeArmy,frame.contentWindow,doc)
    }
   };
   frame.srcdoc=html.slice(0,html.lastIndexOf('<script>'))+'</body></html>'
  }else root.innerHTML=view==='editor'?editor(st,phone.compact):view==='db'?database(st):home(st,view==='compare');
  if(view==='editor'&&scr)document.querySelector('.unitlist').scrollTop=scr;
  if(top)window.scrollTo(0,0)
 }
 function modal(name,title,body,footer=''){
  const y=dialogName===name?dlg.querySelector('.body')?.scrollTop||0:0;
  dialogName=name;dlg.dataset.panel=name;
  dlg.innerHTML=`<div class="modalhead"><h2 id="modal-title">${title}</h2><button data-a="close" class="ghost" aria-label="关闭">×</button></div><div class="body">${body}</div>${footer?'<div class="foot">'+footer+'</div>':''}`;
  if(phone.compact)dlg.querySelector('[autofocus]')?.removeAttribute('autofocus');
  if(!dlg.open){phone.sheet();dlg.showModal()}
  dlg.querySelector('.body').scrollTop=y
 }
 function close(){if(dialogName==='appupdates')appRequest?.abort();if(dialogName==='getting')pendingSource?.abort();dlg.close();dlg.replaceChildren();dialogName=''}
 dlg.addEventListener('close',()=>{if(!dlg.open){if(dialogName==='appupdates')appRequest?.abort();if(dialogName==='getting')pendingSource?.abort();dialogName='';dlg.replaceChildren()}});
 function sizeModal(){
  const vh=window.visualViewport;
  if(vh&&vh.scale===1){
   document.documentElement.style.setProperty('--sheet-h',Math.floor(vh.height)+'px');
   document.documentElement.style.setProperty('--ime-gap',Math.max(0,Math.round(window.innerHeight-vh.height-vh.offsetTop))+'px')
  }
 }
 sizeModal();window.visualViewport?.addEventListener('resize',sizeModal);window.visualViewport?.addEventListener('scroll',sizeModal);
 async function copyList(){
  const box=dlg.querySelector('textarea');if(!box)return;
  let ok=false;
  try{await navigator.clipboard.writeText(box.value);ok=true}catch{
   box.focus();box.select();box.setSelectionRange(0,box.value.length);
   try{ok=document.execCommand('copy')}catch{}
  }
  if(dlg.open&&dialogName==='raw'){
   const tip=dlg.querySelector('.copy-result');if(tip)tip.textContent=ok?'已复制当前军表':'已选中军表，请长按复制'
  }
 }
 function download(file,text,type='text/plain'){
  if(files)return files.save(file,text);
  const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'})),a=document.createElement('a');
  a.download=file.replace(/[<>:"/\\|?*]/g,'_');a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 function open(r,i=0){close();st.r=r;st.i=i;st.j=0;st.focus='';render('editor',true)}
 function saveEdits(reason='编辑「'+st.r.name+'」前'){reconcileRides(db,st.r);syncMandatory(db,st.r);st.r.modified=Date.now();sync(reason)}
 function edit(top=false){saveEdits();render('editor',top)}
 function insert(r){rs.unshift(r);st.filter=st.query='';if(!st.A)st.A=r.id;else if(!st.B)st.B=r.id;sync('添加军表前');open(r)}
 function settings(isNew){
  modal(isNew?'new':'settings',isNew?'新建军表':'军表设置',setup({db,r:temp}),btn('close','取消')+btn('apply',isNew?(phone.compact?'创建军表':'创建并添加单位'):'保存设置','','primary'))
 }
 function revealAdded(){
  const batch=added;added=null;
  if(st.r!==batch.roster||st.view!=='editor')return;
  const rows=root.querySelectorAll('.unitlist [data-a=unit]');
  for(let i=batch.first;i<rows.length;i++)rows[i].classList.add('recent');
  if(!phone.compact){revealUnit();return}
  // Back from the unit page restores a browser scroll position after popstate.
  // Wait until then, and keep the whole batch on screen when it fits.
  requestAnimationFrame(()=>{
   const first=rows[batch.first],last=rows[rows.length-1];
   if(!first?.isConnected||st.focus)return;
   const height=last.getBoundingClientRect().bottom-first.getBoundingClientRect().top;
   (height<window.innerHeight-165?last:first).scrollIntoView({block:'nearest'})
  })
 }
 function addTeams(teams){
  const first=st.r.units.length;
  st.r.units.push(...teams);
  close();saveEdits('添加单位前');
  added={roster:st.r,first};
  if(phone.compact&&st.focus==='unit')return phone.backTo('editor');
  st.i=first;st.j=0;st.focus='';
  render('editor',!phone.compact);revealAdded()
 }
 function replaceCard({i,j},item){
  const old=st.r.units[i].members[j];
  if(!confirm('将绑定新卡并换成默认配装，保留角色分工、主将和强化。原文仍可查阅。'))return;
  Object.assign(old,item,{role:old.role,warlord:old.warlord,upgrades:old.upgrades});
  close();edit(true);revealUnit()
 }
 function launch(go=false){
  const pair=[st.A,st.B].map(id=>rs.find(r=>r.id===id));
  if(pair.some(r=>!r?.units.length))throw Error('请先选择两份包含单位的军表');
  const out=renderMatch(db,pair,data.template);
  st.scope=out.messages;
  if(out.errors.length){modal('invalid','请先校对军表',warnings(out.errors),btn('close','返回军表库'));return}
  if(!go&&out.messages.length){
   modal('review','计算前核对',`<p>以下情况会影响结果。继续将使用列出的建模条件，原表保持不变。</p>${warnings(out.messages)}`,btn('close','返回')+btn('go','按此口径计算','','primary'));return
  }
  close();lastFile=pair.map(r=>r.name).join(' × ');html=out.html;activeArmy=out.army;render('matrix',true)
 }
 let swap=null,whoJoined=-1;
 function relocate(j,to){
  const r=st.r;
  const moving=r.units[st.i].members[j];
  st.i=moveMember(db,r,st.i,j,to);
  st.j=Math.max(0,r.units[st.i].members.indexOf(moving));
  close();edit(true);revealUnit()
 }
 function refit(member,p,restore=null){
  const team=st.r.units[st.i],ctx=formationContext(db,st.r),trial={...member};
  writePlan(db,trial,p);
  const errors=ctx.errors(team.members.map(x=>x===member?trial:x));
  if(errors.length&&!ctx.errors(team.members).length)throw Error(errors[0]);
  Object.assign(member,trial);refreshCosts(db,st.r);
  close();edit();if(restore)restore();else toast('配装已更新，已重算人数与费用')
 }
 function onClick(el,keyboard){
  const a=el.dataset.a,v=el.dataset.v,i=+v,r=st.r,u=r?.units[st.i],j=Number(el.closest('[data-m]')?.dataset.m??0),m=u?.members[j];
  if(dlg.open&&dialogName==='pick'&&a!=='close')return picker.action(a,v,keyboard);
  if(dlg.open&&dialogName==='unittools'&&a!=='close')close();
  if(['home','compare','db','maps','duel'].includes(a)){
   if(phone.compact&&((st.view==='matrix'&&a==='compare')||(st.view==='editor'&&a==='home'&&!st.focus)))return phone.backTo(a);
   st.focus='';close();return render(a,true)
  }
  switch(a){
   case 'embark':rides.open(r,i);return;
   case 'ridesave':case 'rideauto':case 'ridegun':if(dialogName==='rides')rides.act(el);return;
   case 'outline':phone.backTo('editor');return;
   case 'index':phone.backTo('db');return;
   case 'member':if(u?.members[i]){st.j=i;render('editor',true)}return;
   case 'unittools':modal('unittools','单位操作',unitTools(st));return;
   case 'copylist':copyList();return;
   case 'close':close();return;
   case 'new':temp=empty('新军表',db.allNames[0]);settings(true);return;
   case 'settings':temp=structuredClone(r);settings(false);return;
   case 'unselect':temp.det=temp.det.filter(n=>n!==v);settings(dialogName==='new');return;
   case 'apply':{
    delete temp.legacyFaction;
    alignAllies(db,temp);
    if(titans(db.factions(temp.faction)[0]?.id))temp.mission='占领与坚守';
    temp.name=temp.name.trim()||'未命名军表';
    const isNew=dialogName==='new';close();
    if(isNew){insert(temp);if(!phone.compact)picker.begin(temp)}else{Object.assign(r,temp);edit()}
    return
   }
   case 'import':modal('import','粘贴黑图书馆军表',`${context.builtin?'<div class="notice">当前使用虚构卡片。导入其他阵营前，请先加载配套数据包。 '+btn('packs','管理数据包','','link')+'</div>':''}<p>从标题复制到最后一项装备，保留模型行的缩进。相同编码会新建独立记录。</p><textarea id="pasted" autofocus placeholder="在这里粘贴导出的完整军表"></textarea><div id="importerr"></div>`,btn('close','取消')+btn('parse','识别军表 →','','primary'));return;
   case 'parse':{
    try{temp=fromText(db,$('pasted').value);const q=inspect(db,temp),miss=[...q.fits.values()].filter(x=>!x.ok).length;
    modal('preview','导入预览',`<h2>${h(temp.name)}</h2><p>${h(temp.faction)}　·　${temp.units.length} 单位　·　${q.models} 模型　·　原表 ${temp.declared} 分，现计 ${q.total} 分</p>
    <p>${temp.recoveredIndent?'已恢复 '+temp.recoveredIndent+' 个成员的模型分组　·　':''}${q.fits.size-miss} / ${q.fits.size} 项配装已通过　${miss?'· '+miss+' 项需核对，保存后可修正':'· 配装完整'}</p>
    ${warnings([...temp.warnings,...q.issues])}${temp.units.map((u,i)=>`<div class="line"><b>${h(u.members.map(memberTitle).join(' ＋ '))}</b><span>${q.lines[i].points} 分</span></div>${warnings(q.lines[i].warnings)}`).join('')}`,btn('revise','返回原文')+btn('accept',miss?'保存草稿并校对':'保存军表','','primary'))}
    catch(e){$('importerr').innerHTML=warnings([e.message])}return
   }
   case 'revise':document.querySelector('[data-a="import"]').click();$('pasted').value=temp.source;return;
   case 'accept':{
    const first=inspect(db,temp).lines.findIndex(l=>l.warnings.length);
    insert(temp);if(first>=0&&!phone.compact){
     const ix=temp.units[first].members.findIndex(m=>!fitMember(db,m).ok);
     focusUnit(first,Math.max(0,ix));render('editor',true);revealUnit()
    }return
   }
   case 'edit':open(rs[i]);return;
   case 'more':modal('more',h(rs[i].name),`<div class="flex">${btn('edit','编辑',i)+btn('copy','复制',i)+btn('saveone','导出 JSON',i)+btn('remove','删除',i,'danger')}</div>`);return;
   case 'copy':insert(cloneRoster(rs[i]));return;
   case 'remove':if(!confirm('确定删除「'+rs[i].name+'」？'))return;const old=rs.splice(i,1)[0];close();sync('删除「'+old.name+'」前');
    if(st.A===old.id)st.A='';
    if(st.B===old.id)st.B='';
    render();return;
   case 'A':case 'B':st[a]=rs[i].id;render();if(phone.compact)toast('已将「'+rs[i].name+'」设为 '+a+' 方');return;
   case 'switch':[st.A,st.B]=[st.B,st.A];render();return;
   case 'versus':st.A=r.id;if(st.B===r.id)st.B=rs.find(x=>x!==r)?.id||'';render('compare',true);return;
   case 'launch':case 'go':return launch(a==='go');
   case 'exportmatrix':{
    const current=html.replace(/^const army=[^\n]*;/m,()=> 'const army='+JSON.stringify(activeArmy).replace(/</g,'\\u003c')+';');
    download(lastFile+' · 攻防矩阵.html',current,'text/html');return
   }
   case 'scope':modal('scope','计算范围',`<p><strong>${h(lastFile)}</strong></p><p>含武器档、关键词、模型分层及已实现的条件。每格独立，默认按满编、可见、可接战计算。未实现的阵营与角色技能不自动计入，请查看矩阵内「计算口径」。</p>${warnings(st.scope)}`);return;
   case 'events':modal('events','上位军表参考',eventPanel(),btn('packs','数据包'));return;
   case 'packs':case 'source':modal('packs','本地数据包',packPanel(context));return;
   case 'appupdates':applicationUpdates();return;
   case 'online':case 'cached':case 'baseline':case 'bundled':switchPack(a);return;
   case 'rollback':{
    const prev=context.previous;
    if(prev&&confirm('切换至 wh40kdc '+prev.version+'（'+prev.date+'）？\n保留当前军表，按所选版本重新核算。当前数据仍可切回。'))switchPack(a);
    return
   }
   case 'choosearchive':$('sourcefile').click();return;
   case 'choosepack':$('packfile').click();return;
   case 'samplepack':download('roster-lab-demo.json',JSON.stringify({...data.starter,id:'my-demo',title:'我的演练库'},null,2),'application/json');return;
   case 'backpack':case 'resumePack':switchPack(a==='backpack'?'demo':'resume');return;
   case 'backup':modal('backup','备份与恢复',backupView(vault,rs.length,exampleCount,source.portable)+(!source.portable?btn('packs','管理本地数据包','','link'):''));return;
   case 'retain':vault.policyState(true).then(()=>toast(vault.status.persisted?'已获长期保留许可':'浏览器未授予长期保留，仍可导出备份')).catch(error);return;
   case 'connectFile':vault.mirror.connect().catch(e=>toast(e.name==='Error'?e.message:'此环境未能关联文件，请使用导出 JSON 或随身版。'));return;
   case 'resumeFile':vault.mirror.resume().catch(error);return;
   case 'stopFile':vault.mirror.stop().catch(error);return;
   case 'portable':if(!context.builtin&&!confirm('随身版会内嵌当前数据包和军表原文。仅在有权保存时继续，分享前请核对授权和隐私。'))return;download('军表工坊-随身版-'+new Date().toISOString().slice(0,10)+'.html',portablePage(shell,$('runtime').textContent,rs,context.builtin?null:context.raw),'text/html');return;
   case 'damaged':vault.damaged().then(raw=>{if(raw!=null)download('军表工坊-原存档.json',raw,'application/json');else toast('没有可导出的原始记录')});return;
   case 'history':chooseVersion().catch(error);return;
   case 'recover':if(dialogName==='versions'&&older[i]){
    insert(migrate(cloneRoster(older[i],older[i].name+' · 找回')));toast('已找回一份独立副本')
   }return;
   case 'saveone':download(rs[i].name+'.json',backup([rs[i]]),'application/json');return;
   case 'saveall':download('军表工坊-'+new Date().toISOString().slice(0,10)+'.json',backup(rs),'application/json');return;
   case 'restore':$('open').click();return;
   case 'examples':{const n=addMissing(rs,examples().map(migrate));close();if(n)sync('补回样表前');render('home');toast(n?'已补回 '+n+' 份样表':'样表已在军表库中');return}
   case 'raw':modal('raw','军表文本',`<p>${r.units.some(u=>u.ride)?'纯文本不含搭乘与射击孔选枪。请用 JSON 完整保存。':'当前编组　·　完整还原请使用 JSON'}</p><div class="copy-tools flex">${btn('copylist','复制军表')}<span class="copy-result" role="status"></span></div><textarea readonly aria-label="军表文本">${h(toText(db,r))}</textarea>${r.source?'<details><summary>查看导入时的原文与提示</summary>'+warnings(r.warnings||[])+'<pre>'+h(r.source)+'</pre></details>':''}`,btn('saveone','保存 JSON',rs.indexOf(r))+btn('txt','导出 TXT','','primary'));return;
   case 'txt':download(r.name+'.txt',toText(db,r));return;
   case 'checkunit':{
    const team=r.units[i];if(!team)return;
    const k=team.members.findIndex(m=>!fitMember(db,m).ok);
    focusUnit(i,Math.max(0,k));render('editor',true);revealUnit();return
   }
   case 'unit':if(r.units[i]){focusUnit(i);render('editor',true)}return;
   case 'addunit':picker.begin(r);return;
   case 'rebind':picker.begin(r,{i:st.i,j});return;
   case 'card':modal('card',h(memberTitle(m)),cardView(db,db.byId.get(m.pid),m.cardId));return;
   case 'ref':
    st.ref=v;st.focus='card';
    if(phone.compact)render('db',true);
    else{$('detail').innerHTML=cardView(db,db.byId.get(v));$('detail').scrollTop=0}
    return;

   case 'duplicate':{
    const v=forgetRide(structuredClone(u));v.members.forEach(m=>m.warlord=false);
    const candidate=inspect(db,{...r,units:[...r.units,v]});
    const blocked=candidate.allies.bad.find(b=>!st.summary.allies.bad.includes(b)&&/上限|不可重复|不能混编/.test(b));
    const extra=candidate.upgrades.issues.find(x=>!st.summary.upgrades.issues.includes(x));
    if(blocked||extra)throw Error(blocked||extra);
    r.units.splice(++st.i,0,v);break
   }
   case 'up':case 'down':{const k=st.i+(a==='up'?-1:1);if(!r.units[k])return;r.units.splice(st.i,1);r.units.splice(k,0,u);st.i=k;break}
   case 'del':case 'removeM':{
    const other=u.members.filter(x=>x!==m),ctx=formationContext(db,r),roles=ctx.assign(other);
    if(a==='removeM'&&!roles&&u.members.length>1&&!ctx.errors(u.members).length)throw Error('移除此成员会使其他成员失去合法编组。请先转移或移除辅助。');
    if(!confirm('确认移除所选单位？'))return;
    if(a==='del'||u.members.length===1){r.units.splice(st.i,1);st.i=Math.max(0,st.i-1)}
    else{u.members.splice(j,1);if(roles)u.members.forEach((m,i)=>m.role=roles[i]);else if(u.members.length===1)u.members[0].role=''}
    if(a==='del'||!r.units.includes(u)){
     st.j=0;
     if(phone.compact){saveEdits('删除单位前');return phone.backTo('editor')}
     st.focus=''
    }
    else st.j=Math.min(st.j,u.members.length-1);
    edit(true);return
   }
   case 'delup':removeEnhancement(st.summary.upgrades,db.card.get(m.cardId),m,i);break;
   case 'primarypick':{
    const [slot,option,all]=v.split(':').map(Number);
    chooseMelee(db,st.summary,m,slot,option,!!all);break
   }
   case 'takeup':{
    if(dialogName!=='eligibility'||!m)return;
    addEnhancement(inspect(db,r).upgrades,u,m,i);
    close();break
   }
   case 'resolve':m.notes=[];m.checkGear=false;break;
   case 'joins':whoJoined=j;modal('joins',h(memberTitle(m))+' · 联合名单',joinGuide(st,m,j),btn('close','关闭'));return;
   case 'recruit':if(dialogName==='joins'){addAndJoin(db,r,st.i,v);close();if(phone.compact)st.j=r.units[st.i].members.length-1;edit(phone.compact);toast('已添加成员并按名单联合')}return;
   case 'joinapply':if(dialogName==='joins')relocate(whoJoined,i);return;
   case 'fixroles':fixRoles(db,r,st.i);break;
   case 'eligibility':modal('eligibility',h(memberTitle(m))+' · 强化与升级',enhancementGuide(st,m),btn('close','关闭'));return;
   case 'kitstep':{
    const restore=rememberKit(el);
    adjustItem(db,m,i);refreshCosts(db,r);edit();restore();return
   }
   case 'kitswap':{
    const fit=fitMember(db,m);if(!fit.ok)return;
    const group=cohorts(fit.plan).find(g=>g.idx===i),actions=editsFor(fit.plan,group);
    swap={m,fit,actions,restore:rememberKit(el)};
    modal('kitswap','换装 · '+h(roleLabel(fit.kit,group.role)),swapPanel(fit.plan,group,actions),btn('close','取消'));return
   }
   case 'kitapply':{
    if(dialogName!=='kitswap'||!swap||fitMember(db,swap.m)!==swap.fit)throw Error('配装已改变，请重新打开换装窗口');
    const n=Number(el.closest('.swap')?.querySelector('select[data-amount]')?.value||1);
    const p=applyChange(swap.fit.plan,swap.actions[i],n);
    if(!p)throw Error('本次选择超过换装限额');
    refit(swap.m,p,swap.restore);swap=null;return
   }
   case 'kitfix':{
    const action=repairOptions(db,m)[i];
    if(!action||!confirm('确认修改「'+memberTitle(m)+'」？\n'+action.label+'\n导入原文会保留。'))return;
    refit(m,action.plan);return
   }
   case 'resetgear':{
    const p=resetPlan(db,m);
    if(!p||!confirm('将整队恢复为 '+p.counts.reduce((a,b)=>a+b,0)+' 人的默认装备。原有换装会被替换，导入原文会保留。'))return;
    refit(m,p);return
   }
   default:return
  }
  edit()
 }
 function change(el){
  const [k,n]=el.dataset.field.split(':'),i=+n,v=el.value,b=el.checked,nn=Math.max(+el.min||0,Math.min(+el.max||100,number(v)));
  if(k==='version'){chooseVersion(v).catch(error);return}
  if(['query','filter'].includes(k)){st[k]=v;$('rows').innerHTML=rows(st);return}
  if(['A','B'].includes(k)){st[k]=v;render();return}
  if(k==='dbf'||k==='dbchapter'||k==='legend'){if(k==='legend')st.legend=b;else st.dbf=v;st.ref='';st.dbq='';st.focus='';render();return}
  if(k==='dbq'){st.dbq=v;$('catalog').innerHTML=unitList(db,st.dbf,v,st.legend);return}
  if(dlg.open&&dialogName==='rides')return rides.change(el);
  if(dlg.open&&dialogName==='pick')return picker.change(k,el);
  if(dlg.open&&['settings','new'].includes(dialogName)){
   if(k==='name'){temp.name=v;return}
   if(k==='limit'){
    temp.limit=nn;
    const preview=document.createElement('template');
    preview.innerHTML=setup({db,r:temp});
    $('detachments').replaceWith(preview.content.querySelector('#detachments'));
    return
   }
   if(k==='det')temp.det=b?[...temp.det,v]:temp.det.filter(d=>d!==v);
   if(k==='faction'||k==='chapter'){
    temp.faction=v;
    temp.det=temp.det.filter(n=>db.detachments(v).some(d=>d.name===n));temp.mission=''
   }
   if(k==='mission')temp.mission=v;
   const ms=db.detachments(temp.faction).filter(d=>temp.det.includes(d.name)).flatMap(d=>d.missions);
   if(['det','chapter','faction'].includes(k)&&!ms.includes(temp.mission))temp.mission=ms[0]||'';
   settings(dialogName==='new');return
  }
  const r=st.r,u=r.units[st.i],j=+el.closest('[data-m]').dataset.m,m=u.members[j],g=m.gear[i],p=m.models[i];
  switch(k){
   case 'warlord':if(b)members(r).forEach(m=>m.warlord=false);m.warlord=b;break;
   case 'patron':m.patron=v;break;
   case 'mark':if(marksFor(db.card.get(m.cardId),r.det).includes(v))m.mark=v;else delete m.mark;break;
   case 'asCharacter':{
    const c=db.card.get(m.cardId),tag=promotion(c,r.det);
    if(!tag||b&&(st.summary.upgrades.who.get(tag.label)||0)>=tag.cap){render();throw Error('该团策的角色名额已用完')}
    m.asCharacter=b;if(!b&&!c.keywords.includes('CHARACTER'))m.warlord=false;break
   }
   case 'override':m.override=v===''?null:nn;break;
   case 'move':if(v!=='')relocate(j,+v);return;
   case 'kitsize':{
    const {plan,loose,kit}=fitMember(db,m),counts=kit?.sizes[+v];
    if(loose){
     const restore=rememberKit(el);resizeLoose(db,m,counts);refreshCosts(db,r);edit();restore();return
    }
    if(!counts)throw Error('无效的模型组成');
    const p=resized(plan,counts);
    if(!p)throw Error('该编制无法应用当前配装');
    if(plan.vs.some(x=>x.assigned.length)&&p.slots.length<=plan.slots.length&&!confirm('将按新人数重算换装上限。\n'+changeText(plan.kit,inventory(plan),inventory(p))+'\n确认调整？')){render();return}
    return refit(m,p,rememberKit(el))
   }
   case 'matchitem':if(v){matchLine(db,m,i,v);refreshCosts(db,r)}break;
   case 'pick':if(!g||v!=='-1'&&!g.indices.includes(+v))throw Error('该武器没有此档位');{const restore=rememberKit(el);g.pick=+v;edit();restore();return}
   case 'mainhand':chooseMelee(db,st.summary,m,i,+v);break;
  }
  edit()
 }
 document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el)try{onClick(el,e.detail===0)}catch(ex){error(ex)}});
 for(const ev of ['input','change'])document.addEventListener(ev,e=>{
  const el=e.target;if(!el.dataset?.field||e.isComposing)return;
  const live=['search','query','dbq','name','limit'].includes(el.dataset.field);
  if(ev==='input'&&!live||ev==='change'&&live)return;
  try{change(el)}catch(ex){error(ex)}
 });
 document.addEventListener('compositionend',e=>{if(['search','query','dbq','name'].includes(e.target.dataset.field))change(e.target)});
 let pendingSource=null,appRequest=null;
 async function applicationUpdates(){
  appRequest?.abort();
  const controller=appRequest=new AbortController();
  modal('appupdates','检查应用更新',appUpdatePanel(),btn('close','关闭'));
  const target=$('app-check-result'),timer=setTimeout(()=>controller.abort(),15000);
  let state;
  try{state=await checkApp(controller.signal)}catch{/* GitHub's direct link remains available. */}
  finally{
   clearTimeout(timer);
   if(appRequest===controller){
    appRequest=null;
    if(dlg.open&&dialogName==='appupdates'&&target===document.getElementById('app-check-result'))target.textContent=statusText(state)
   }
  }
 }
 async function switchPack(action,file){
  if(pendingSource)return;
  const live=liveActions.includes(action);
  const ctl=live?new AbortController():null;
  let timeout,expired=false;
  const report=(label,pct)=>{
   if(ctl&&pendingSource===ctl&&dlg.open&&dialogName==='getting'){
    $('source-status').textContent=label;$('source-meter').value=pct
   }
  };
  try{
   if(live){
    pendingSource=ctl;
    modal('getting',action==='bundled'?'打开内置数据':action==='cached'?'打开实战数据':action==='rollback'?'切换本机版本':context.online?'更新数据':'获取实战数据',sourceProgress(context,action),btn('close','取消'));
    timeout=setTimeout(()=>{expired=true;ctl.abort()},90000)
   }
   if(source.portable)throw Error('随身版锁定随附数据包。请在标准版管理数据包。');
   await vault.settled();
   if(!vault.current()||vault.status.pending)throw Error('军表尚未写入，请先确认保存状态。');
   const result=await changePack(action,file,context,(pack,verifyLibrary)=>{
    const db2=catalog(pack);
    db2.communityData=live;
    if(verifyLibrary){
     const copies=structuredClone(rs);
     for(const copy of copies){
      const prepared=refreshCosts(db2,alignAllies(db2,normalizeArmy(db2,restoreBindings(db2,copy))));
      inspect(db2,prepared);stamp(db2,prepared)
     }
     decode(backup(copies))
    }
    const rosters=pack.events?competitionSeed(pack):makeSamples(pack,db2);
    for(const r of rosters)inspect(db2,refreshCosts(db2,alignAllies(db2,normalizeArmy(db2,restoreBindings(db2,r)))));
   },{signal:ctl?.signal,report});
   if(result?.unchanged&&!ctl.signal.aborted&&dlg.open&&dialogName==='getting')modal('current','更新数据',sourceCurrent(result.info),btn('packs','数据包')+btn('close','完成','','primary'));
  }catch(ex){
   if(!ctl){error(ex);return}
   if(!dlg.open||dialogName!=='getting'||ctl.signal.aborted&&!expired)return;
   const msg=expired?'连接超时，请检查网络或稍后重试。':ex.name==='QuotaExceededError'?'存储空间不足。':ex.message||'本机无法保存数据，请检查浏览器存储权限。';
   modal('sourceerror',context.online?'更新数据':'获取实战数据',sourceFailure(msg,context),btn('close','返回'))
  }finally{
   clearTimeout(timeout);
   if(ctl&&pendingSource===ctl)pendingSource=null
  }
 }
 $('sourcefile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)await switchPack('archive',file)
 };
 $('packfile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)await switchPack('import',file)
 };
 $('open').onchange=async e=>{
  try{const f=e.target.files[0];if(!f)return;const incoming=decode(await f.text()).map(migrate);rs=merge(rs,incoming);sync('导入备份前');close();st.filter=st.query='';
   if(!st.A)st.A=rs[0]?.id||'';
   if(!st.B)st.B=rs.find(x=>x.id!==st.A)?.id||'';
   render('home',true);toast('已导入 '+incoming.length+' 份军表')}
  catch(ex){error(ex)}finally{e.target.value=''}
 };
 render()
}
