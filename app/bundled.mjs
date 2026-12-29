// The public binary contains only the compressed, compiled roster fields.
// This code path never calls fetch. Remote updates still verify the sdist.
import {bundledSource,compareVersions} from './source-index.mjs';
import {guard,digest} from './online-source.mjs';
import {parsePack} from './pack-schema.mjs';

export function canUseBundle(ctx){
 if(!ctx.snapshot||ctx.portable)return false;
 const v=ctx.installed?.version;
 return !v||compareVersions(v,bundledSource.version)<0||(!ctx.cached&&v===bundledSource.version)
}
export async function unpackEmbedded(snapshot,signal){
 guard(signal);
 const {gzip,sha,version,length}=snapshot||{};
 if(version!==bundledSource.version||typeof gzip!=='string'||gzip.length>8*1024*1024||
    !Number.isInteger(length)||length<1||length>12*1024*1024||!/^[0-9a-f]{64}$/.test(sha))
  throw Error('内置数据版本或体积不正确。请重新下载应用。');
 if(typeof DecompressionStream==='undefined'||!Blob.prototype.stream)
  throw Error('浏览器无法解压内置包，请升级 Chrome、Edge 或 Android 系统 WebView。');
 const bytes=Uint8Array.from(atob(gzip),c=>c.charCodeAt(0));
 // Some non-secure file viewers do not expose WebCrypto. These bytes
 // already live in the signed app or local HTML, never in an external file.
 if(globalThis.crypto?.subtle)await digest(bytes,sha);
 guard(signal);
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const content=new Uint8Array(length);
 let n=0;
 try{
  for(;;){
   guard(signal);
   const {value,done}=await stream.read();
   if(done)break;
   if(n+value.length>length)throw Error('内置数据超过预期体积。');
   content.set(value,n);n+=value.length
  }
 }finally{await stream.cancel().catch(()=>{})}
 if(n!==length)throw Error('内置数据不完整。');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(content))
}
export async function readBundlePack(snapshot,signal){
 const raw=await unpackEmbedded(snapshot,signal);
 if(raw.id!=='community-40kdc-11'||raw.sourceVersion!==bundledSource.version||raw.points?.date!==bundledSource.date)
  throw Error('内置数据与应用不匹配。');
 return {raw:parsePack(raw),info:bundledSource}
}
