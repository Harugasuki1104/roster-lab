// A library, its history and its optional backup handle live in one dedicated
// database per edition. A read/compare/write transaction guards against stale tabs.
const MAX_COPIES=8, HISTORY_CHARS=8*1024*1024;
export function sameRevision(a,b){
 return (!a&&!b)||!!a&&!!b&&a.id===b.id&&a.raw===b.raw
}
export function newHistory(current,oldHistory,next,reason){
 if(!current?.id||typeof current.raw!=='string'||current.raw===next.raw)return oldHistory;
 const item={id:current.id,at:current.at,n:current.n,length:current.raw.length,reason};
 let size=0;
 return [item,...oldHistory].slice(0,MAX_COPIES).filter((q,i)=>{
  size+=q.length;return i===0||size<=HISTORY_CHARS
 })
}
export async function openArchive(key,provider=globalThis.indexedDB){
 if(!provider)return null;
 const db=await new Promise((resolve,reject)=>{
  const req=provider.open('rosterlab:archive:1:'+key,1);
  let done=false;
  const finish=value=>{if(done){value?.close();return}done=true;clearTimeout(timer);resolve(value)};
  const timer=setTimeout(()=>finish(null),3000);
  req.onupgradeneeded=()=>req.result.createObjectStore('library');
  req.onerror=()=>{clearTimeout(timer);reject(req.error)};
  req.onblocked=()=>finish(null);
  req.onsuccess=()=>finish(req.result)
 });
 if(!db)return null;
 db.onversionchange=()=>db.close();
 function tx(mode,op){
  return new Promise((resolve,reject)=>{
   let t,ret,why;
   try{t=db.transaction('library',mode,{durability:'strict'})}
   catch{t=db.transaction('library',mode)}
   t.oncomplete=()=>resolve(ret);
   t.onabort=()=>reject(why||t.error||Error('本机存储事务中断'));
   const fail=e=>{why=e;t.abort()};
   try{op(t.objectStore('library'),v=>ret=v,fail)}catch(e){fail(e)}
  })
 }
 function get(key){
  return tx('readonly',(s,ok)=>{
   const req=s.get(key);req.onsuccess=()=>ok(req.result??null)
  })
 }
 function set(key,value){return tx('readwrite',s=>{if(value==null)s.delete(key);else s.put(value,key)})}
 function write(expect,next,reason,skipBad=false){
  return tx('readwrite',(s,ok,fail)=>{
   const req=s.get('head');
   req.onsuccess=()=>{
    try{
     const head=req.result;
     if(sameRevision(head,next)){ok(head);return}
     if(!sameRevision(head,expect)){
      const e=Error('另一个窗口已保存更新的军表');e.name='LibraryConflict';fail(e);return
     }
     const old=Array.isArray(head?.history)?head.history:[];
     const history=skipBad?old:newHistory(head,old,next,reason);
     if(history[0]&&history[0].id===head?.id)s.put(head.raw,'copy:'+head.id);
     for(const q of old)if(!history.some(x=>x.id===q.id))s.delete('copy:'+q.id);
     const value={...next,history};
     s.put(value,'head');ok(value)
    }catch(e){fail(e)}
   }
  })
 }
 return {get,set,write,close:()=>db.close()}
}
