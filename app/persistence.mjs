import {KEY,decode,uuid} from './library.mjs';
import {openArchive,sameRevision} from './archive.mjs';
import {createMirror} from './file-mirror.mjs';

// The old v1 key stays readable by previous releases. Keep one synchronous copy
// for quick closes and an independent, transactional IndexedDB history.
export function packed(rosters){
 const raw=JSON.stringify({format:KEY,rosters});
 decode(raw);
 return raw
}
export function localRecord(text){
 if(text==null)return null;
 const data=JSON.parse(text),rs=decode(text),m=data._save;
 return {raw:JSON.stringify({format:KEY,rosters:rs}),n:rs.length,
  at:Number(m?.at)||0,seq:Number(m?.seq)||0,id:typeof m?.id==='string'?m.id:''}
}
export function localText(record){
 const {id,at,seq}=record;
 return record.raw.slice(0,-1)+',"_save":'+JSON.stringify({id,at,seq})+'}'
}
export function latest(a,b){
 if(!a)return b;if(!b)return a;
 if(a.seq!==b.seq)return a.seq>b.seq?a:b;
 if(a.at!==b.at)return a.at>b.at?a:b;
 return a
}
function storage(){try{return globalThis.localStorage}catch{return null}}
function filePicker(){try{return globalThis.showSaveFilePicker?.bind(globalThis)}catch{return null}}
function manager(){try{return globalThis.navigator?.storage}catch{return null}}
export async function openLibrary({key=KEY,seed,notify=()=>{},local=storage(),archive,picker=filePicker(),policy=manager()}){
 const status={local:'off',database:'off',at:0,pending:0,history:[],blocked:'',notice:'',persisted:null};
 let lastLocal=null,ls=null,head=null,good=null,recovered=null,invalid=null,chain=Promise.resolve();
 if(archive===undefined)try{archive=await openArchive(key)}catch{archive=null}
 if(local){
  try{
   lastLocal=local.getItem(key);status.local='ready';
   try{ls=localRecord(lastLocal)}catch{invalid=lastLocal;status.local='bad'}
  }catch{local=null}
 }
 if(archive){
  try{
   head=await archive.get('head');status.database='ready';
   status.history=Array.isArray(head?.history)?head.history:[];
   if(head)try{decode(head.raw);good=head}catch{invalid??=head.raw}
   if(!good&&!ls&&status.history.length){
    for(const v of status.history){
     try{recovered=decode(await archive.get('copy:'+v.id));break}catch{}
    }
   }
  }catch{archive=null;status.database='off'}
 }
 let saved=latest(ls,good);
 if(invalid!=null){
  if(!saved&&!recovered)status.blocked='原存档无法读取，已停止覆盖。请导出原始数据或导入备份。';
  else status.notice='有一份存档无法读取，已从另一份有效副本恢复。';
  if(archive)try{await archive.set('damaged',invalid)}catch{}
 }else if(!ls&&good&&lastLocal==null&&local)status.notice='已从本机数据库恢复军表。';
 const rosters=saved?decode(saved.raw):recovered||seed();
 status.at=saved?.at||0;
 let previous=saved?.raw||null,dbEnabled=!!archive,lsEnabled=!!local,loadedFile=false,badHead=!!head&&!good;
 const mirror=createMirror({archive,picker,notify});status.file=mirror.status;
 async function policyState(request=false){
  if(!policy?.persisted)return;
  try{
   status.persisted=request&&policy.persist?await policy.persist():await policy.persisted();
   notify()
  }catch{status.persisted=null}
 }
 function conflict(){
  status.blocked='其他窗口已更改军表，已暂停保存。请先导出当前军表，再刷新合并。';
  notify()
 }
 function commit(rs,reason='编辑前'){
  if(status.blocked){notify();return}
  const raw=packed(rs);
  const replace=raw!==previous||!saved?.id;
  if(lsEnabled){
   try{if(lastLocal!==local.getItem(key)){conflict();return}}
   catch{lsEnabled=false;status.local='off'}
  }
  if(!replace&&loadedFile&&status.database!=='error'&&status.local!=='full')return;
  const next=replace?{id:uuid(),at:Math.max(Date.now(),(saved?.at||0)+1),
     seq:(saved?.seq||0)+1,raw,n:rs.length}:{id:saved.id,seq:saved.seq,at:saved.at,raw,n:rs.length};
  const skipLS=sameRevision(ls,next);
  let localOK=skipLS&&lsEnabled;
  if(lsEnabled&&!skipLS){
   try{
    const text=localText(next);
    local.setItem(key,text);lastLocal=text;ls=next;status.local='ready';localOK=true
   }catch(e){
    status.local=e.name==='QuotaExceededError'?'full':'off'
   }
  }
  previous=raw;saved=next;status.pending++;
  if(localOK)status.at=next.at;
  notify();
  chain=chain.then(async()=>{
   let dbOK=false;
   if(status.blocked)return;
   if(dbEnabled){
    try{
     if(!sameRevision(head,next))head=await archive.write(head,next,reason,badHead);
     badHead=false;
     status.history=head?.history||[];status.database='ready';dbOK=true
    }catch(e){
     if(e.name==='LibraryConflict'){conflict();return}
     status.database='error'
    }
   }
   if((localOK||dbOK)&&saved===next)status.at=next.at;
   if(!status.blocked&&saved===next){
    mirror.changed(raw);
    if(!loadedFile){
     loadedFile=true;
     if(!recovered&&invalid==null&&good)await mirror.load()
    }
   }
  }).catch(()=>{status.database='error'}).finally(()=>{status.pending--;notify()});
  return chain
 }
 async function getVersion(id){
  if(!status.history.some(x=>x.id===id))throw Error('此版本已更新，请重新选择');
  return decode(await archive.get('copy:'+id))
 }
 function current(){return !status.blocked&&(status.local==='ready'||status.database==='ready'&&!status.pending)}
 function fileSaved(){return !status.blocked&&!status.pending&&status.file.state==='ready'}
 async function settled(){await chain;await mirror.settled()}
 return {rosters,commit,status,mirror,current,fileSaved,getVersion,settled,policyState,
  damaged:async()=>invalid??saved?.raw??(archive&&await archive.get('damaged'))}
}
