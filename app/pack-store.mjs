// Retain v0's manual pack in its original record. Keep the converted public
// source separate and commit the cache and active selection atomically.
import {release} from './online-source.mjs';
const table='packs',key='community:active',onlineKey='community:40kdc:'+release.version;
function access(edit,write=false){
 return new Promise((resolve,reject)=>{
  let request,blocked=false;
  try{request=indexedDB.open('rosterlab-packs-v1',1)}catch(e){reject(e);return}
  request.onupgradeneeded=()=>request.result.createObjectStore(table);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>{blocked=true;reject(Error('其他窗口正在使用数据包，请关闭后重试。'))};
  request.onsuccess=()=>{
   const db=request.result;
   if(blocked){db.close();return}
   try{
    const tx=db.transaction(table,write?'readwrite':'readonly'),os=tx.objectStore(table),q=os.get(key);
    let result,problem;
    q.onsuccess=()=>{
     const rec=q.result||{};
     if(!edit){result=rec;return}
     try{result=edit(rec,os,tx)}catch(e){problem=e;tx.abort()}
    };
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(problem||tx.error||Error('本机存储中断。'))
   }catch(e){reject(e)}
   finally{db.close()}
  }
 })
}
export function readSelection(){return access()}
export async function readOnline(){
 const req=await access((rec,os)=>os.get(onlineKey));
 const cache=req.result;
 if(!cache?.pack||cache.sha!==release.sha)throw Error('本机实战数据不可用，请重新获取。');
 return cache.pack
}
export async function commitSelection(context,mode,raw,signal){
 try{
  await access((rec,os,tx)=>{
   if((rec.revision||0)!==(context.revision||0))throw Error('另一窗口已切换数据包，请刷新后重试。');
   if(signal?.aborted)throw new DOMException('操作已取消','AbortError');
   const live=mode==='online'||mode==='archive'||mode==='cached';
   if(mode==='online'||mode==='archive'){
    os.put({pack:raw,sha:release.sha},onlineKey);
    rec.available=release.version
   }
   if(mode==='import')rec.raw=raw;
   rec.active=mode==='import'||mode==='resume';
   rec.online=live?release.version:'';
   rec.revision=(rec.revision||0)+1;
   os.put(rec,key);
   if(signal)signal.addEventListener('abort',()=>{try{tx.abort()}catch{}},{once:true})
  },true)
 }catch(e){
  if(e.name==='QuotaExceededError')throw Error('本机空间不足，未切换。请清理其他文件后重试。');
  throw e
 }
}
