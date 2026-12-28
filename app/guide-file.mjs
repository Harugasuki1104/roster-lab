import {guideFile,guideCrop} from './battlefields.mjs';

// This store is independent of the roster vault and all backup / export operations.
export function guideCache(op,blob){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('rosterlab:local-manual',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('guide');
  request.onblocked=request.onerror=()=>reject(new Error('本机手册存储不可用'));
  request.onsuccess=()=>{
   const db=request.result;
   try{
    const tx=db.transaction('guide',op==='read'?'readonly':'readwrite');
    const store=tx.objectStore('guide');
    const key=guideFile.hash;
    const req=op==='read'?store.get(key):op==='write'?store.put(blob,key):store.delete(key);
    tx.oncomplete=()=>{db.close();resolve(req.result)};
    tx.onabort=()=>{db.close();reject(tx.error||new Error('无法保存手册'))}
   }catch(error){db.close();reject(error)}
  }
 })
}

function decode(s){
 const raw=atob(s),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out
}
export function embeddedGuide(element){
 return new Blob([decode(element.textContent)],{type:'application/pdf'})
}
export async function verifyGuide(blob){
 const mismatch='请选用 2026 年 12 月 9 日英文版 Event Companion 原始 PDF。其他版本的页码可能不同。';
 if(!blob||blob.size!==guideFile.bytes)throw Error(mismatch);
 if(!globalThis.crypto?.subtle)throw Error('当前浏览器无法核验手册。请用新版 Chrome 或 Edge 打开本页。');
 const file=new Uint8Array(await blob.arrayBuffer());
 const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',file));
 const hash=Array.from(sum,n=>n.toString(16).padStart(2,'0')).join('');
 if(hash!==guideFile.hash)throw Error(mismatch);
 return file
}

let modulePromise;
async function loadPdfKit(kit){
 if(!modulePromise)modulePromise=(async()=>{
  // The blobs contain only the two vendor modules hashed by the build, never file contents.
  const [main,worker]=await Promise.all(kit.map(async payload=>{
   const stream=new Blob([decode(payload)]).stream().pipeThrough(new DecompressionStream('gzip'));
   const bytes=await new Response(stream).arrayBuffer();
   return URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}))
  }));
  try{
   const lib=await import(main);
   lib.GlobalWorkerOptions.workerSrc=worker;
   return lib
  }finally{URL.revokeObjectURL(main)}
 })().catch(error=>{modulePromise=null;throw error});
 return modulePromise
}

export async function openGuide(kit,bytes){
 const pdf=await loadPdfKit(kit);
 const reader=pdf.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useWasm:false,useWorkerFetch:false,
  disableAutoFetch:true,disableStream:true,disableRange:true,isOffscreenCanvasSupported:false,isImageDecoderSupported:false});
 try{
  const doc=await reader.promise;
  if(doc.numPages!==guideFile.pages)throw Error('手册页数不符');
  return doc
 }catch(ex){await reader.destroy().catch(()=>{});throw ex}
}

// At most one render runs. A stale job is cancelled when another layout is selected.
export function viewportReader(){
 let pending,serial=0,lastPage=null;
 function cancel(){
  serial++;
  pending?.cancel();
  pending=null
 }
 async function draw(doc,n,full,width){
  cancel();
  const token=serial;
  const page=await doc.getPage(n);
  if(serial!==token)return;
  if(lastPage&&lastPage!==page)lastPage.cleanup();
  lastPage=page;
  const [x,y,x1,y1]=full?page.view:guideCrop(n);
  const scale=width/(x1-x),viewport=page.getViewport({scale});
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=Math.round((y1-y)*scale);
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','赛事手册第 '+n+' 页'+(full?'':'战场尺寸图'));
  const ctx=canvas.getContext('2d',{alpha:false});
  const task=pending=page.render({canvasContext:ctx,viewport,transform:[1,0,0,1,-x*scale,-y*scale],background:'white'});
  try{await task.promise;if(token===serial)return canvas}
  catch(e){if(token===serial)throw e}
  finally{if(token===serial)pending=null}
 }
 function clear(){cancel();lastPage?.cleanup();lastPage=null}
 return {draw,clear,cancel}
}
