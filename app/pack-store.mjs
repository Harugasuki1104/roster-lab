// The catalog, history pointers and active selection change in one transaction.
// v0.2.0 wrote the same cache record with no installed descriptor.
import {archiveInfo,compareVersions,release} from './source-index.mjs';
const table='packs',key='community:active';
const cacheKey=info=>'community:40kdc:'+info.version;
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

function matches(rec,context){
 if((rec.revision||0)!==(context.revision||0))throw Error('另一窗口已切换数据包，请刷新后重试。')
}
export function selectionInfo(rec){
 const current=rec.available===release.version?release:rec.installed?archiveInfo(rec.installed,true):null;
 if(rec.available&&rec.available!==current?.version)throw Error('实战库索引不完整。');
 let previous=null;
 try{if(rec.previous)previous=archiveInfo(rec.previous,true)}catch{/* keep a readable current dataset */}
 if(previous?.version===current?.version||!current)previous=null;
 return {installed:current,previous}
}
export async function assertCurrent(context){
 return access(rec=>matches(rec,context))
}
export async function readOnline(info=release,context){
 const req=await access((rec,os)=>{
  if(context)matches(rec,context);
  return os.get(cacheKey(info))
 });
 const cache=req.result;
 if(!cache?.pack||cache.sha!==info.sha||cache.pack.sourceVersion!==info.version||cache.pack.points?.date!==info.date||
    cache.pack.id!=='community-40kdc-11')throw Error('本机实战数据不可用，请重新获取。');
 return cache.pack
}
// Pure transition for both normal upgrades and reversible, offline rollback.
// A network response is never permitted to move the active dataset backwards.
export function transition(old,mode,info){
 const {installed,previous}=old;
 if(mode==='rollback'){
  if(!installed||!previous||previous.sha!==info?.sha)throw Error('本机没有可切换的上一版。');
  return {installed:previous,previous:installed}
 }
 const next=archiveInfo(info,true);
 if(!installed)return {installed:next,previous:null};
 const cmp=compareVersions(next.version,installed.version);
 if(cmp<0||next.date<installed.date)throw Error('不允许用下载结果覆盖更新的版本，请从数据包页面回退。');
 if(!cmp&&(next.sha!==installed.sha||next.jsonSha!==installed.jsonSha||next.date!==installed.date))
  throw Error('同版本的校验记录发生变化。');
 return {installed:next,previous:cmp?installed:previous}
}
export async function commitSelection(context,mode,raw,signal,info,summary=''){
 try{
  await access((rec,os,tx)=>{
   matches(rec,context);
   if(signal?.aborted)throw new DOMException('操作已取消','AbortError');
   const install=['online','archive','baseline','bundled','rollback'].includes(mode);
   if(install){
    let old;
    try{old=selectionInfo(rec)}catch{
     if(context.installed)throw Error('实战库索引不一致，请刷新。');
     old={installed:null,previous:null}
    }
    const next=transition(old,mode,info);
    if(mode!=='rollback')os.put({pack:raw,sha:info.sha},cacheKey(info));
    const prior=old.previous;
    if(prior&&![next.installed.version,next.previous?.version].includes(prior.version))os.delete(cacheKey(prior));
    Object.assign(rec,next,{available:next.installed.version,summary,installedAt:Date.now()})
   }
   if(mode==='import')rec.raw=raw;
   rec.active=mode==='import'||mode==='resume';
   rec.online=install||mode==='cached'?rec.available:'';
   rec.revision=(rec.revision||0)+1;
   os.put(rec,key);
   if(signal)signal.addEventListener('abort',()=>{try{tx.abort()}catch{}},{once:true})
  },true)
 }catch(e){
  if(e.name==='QuotaExceededError')throw Error('本机空间不足，未切换。请清理其他文件后重试。');
  throw e
 }
}

// A validated offer lets a later local file import work offline even if
// fetching the larger archive failed. It never selects a dataset by itself.
export async function saveOffer(context,info){
 await access((rec,os)=>{
  matches(rec,context);
  os.put(archiveInfo(info),'community:40kdc-offer')
 },true)
}
export async function readOffer(){
 const req=await access((rec,os)=>os.get('community:40kdc-offer'));
 return req.result?archiveInfo(req.result):null
}
