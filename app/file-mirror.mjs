// Optional user-selected JSON. Never pick a path, upload, or ask for write access
// in the background. A different file, including an externally edited one, is not a target.
export function createMirror({picker,archive,notify}){
 let binding=null,target=null,current=null,work=null,active=false,busy=false;
 const status={available:typeof picker==='function',state:'off',name:'',at:0,detail:''};
 function show(state,detail=''){
  Object.assign(status,{state,detail,name:binding?.name||'',at:binding?.at||0});
  notify()
 }
 function pause(e){
  active=false;
  if(e?.name==='FileChanged')show('changed','文件内容已被修改，已停止写入。请先检查文件或换一个新文件。');
  else if(e?.name==='NotAllowedError'||e?.name==='SecurityError')show('permission','浏览器需要重新授权。');
  else show('error','未能写入备份。请检查文件和可用空间。')
 }
 async function remember(){
  if(!archive)return false;
  try{await archive.set('file',binding);return true}catch{return false}
 }
 async function available(handle){
  return !handle.queryPermission||await handle.queryPermission({mode:'readwrite'})==='granted'
 }
 async function verify(item){
  const old=await item.handle.getFile();
  if(await old.text()!==item.expected){
   const err=Error('备份内容已经改变');err.name='FileChanged';throw err
  }
 }
 async function flush(){
  if(work||!active||!target||!binding||busy)return;
  const item=binding;
  const run=async()=>{
   while(active&&target&&binding===item){
    const next=target;target=null;
    show('writing');
    if(!await available(item.handle)){show('permission','请重新授权写入备份。');active=false;return}
    await verify(item);
    if(!active||binding!==item)return;
    if(item.expected!==next.raw){
     const writer=await item.handle.createWritable();
     try{
      // Another editor can modify the document during a permission prompt.
      await verify(item);
      if(!active||binding!==item){await writer.abort();return}
      await writer.write(next.raw);await writer.close()
     }catch(e){try{await writer.abort()}catch{}throw e}
     item.expected=next.raw;item.at=Date.now();
     const remembered=await remember();
     if(!remembered)item.sessionOnly=true
    }
    if(active&&binding===item)show('ready',item.sessionOnly?'仅本次打开有效，下次请重新选择文件。':'')
   }
  };
  work=run().catch(pause).finally(()=>{work=null;if(target&&active)flush()});
  return work
 }
 function changed(raw){
  current={raw};target=current;
  if(active&&!busy)flush()
 }
 async function load(){
  if(!status.available||!archive)return;
  busy=true;
  try{
   const stored=await archive.get('file');
   if(!stored?.handle||!stored.expected)return;
   binding=stored;
   if(!await available(binding.handle)){show('permission','请重新授权写入备份。');return}
   await verify(binding);
   active=true;target=current
  }catch(e){if(binding)pause(e)}
  finally{busy=false;if(active)flush()}
 }
 async function connect(){
  if(!status.available||busy||work||!current)return;
  busy=true;
  try{
   const handle=await picker({suggestedName:'军表工坊-自动备份-'+new Date().toISOString().slice(0,10)+'.json',
    types:[{description:'军表工坊备份',accept:{'application/json':['.json']}}],excludeAcceptAllOption:true});
   const file=await handle.getFile();
   if(file.size||!/\.json$/i.test(handle.name))throw Error('请选择一个新的空白 .json 文件，已有文件不会写入。');
   binding={handle,name:handle.name,expected:'',at:0};active=true;target=current;
   // Do not keep writing to the previous file if the new destination fails.
   if(archive)await archive.set('file',null).catch(()=>{binding.sessionOnly=true})
  }catch(e){if(e.name!=='AbortError')throw e}
  finally{busy=false;if(active&&target)flush()}
 }
 async function resume(){
  if(!binding||busy||work)return;
  busy=true;
  try{
   const h=binding.handle;
   if(h.requestPermission&&await h.requestPermission({mode:'readwrite'})!=='granted'){
    show('permission','未获得写入授权。');return
   }
   await verify(binding);
   active=true;target=current
  }catch(e){pause(e)}
  finally{busy=false;if(active)flush()}
 }
 async function stop(){
  active=false;target=null;
  if(work)await work;
  binding=null;
  if(archive)await archive.set('file',null);
  show('off')
 }
 async function settled(){while(work)await work}
 return {status,load,changed,connect,resume,stop,settled}
}
