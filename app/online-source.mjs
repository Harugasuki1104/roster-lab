// Only user-initiated requests. No Python installation, script evaluation,
// general-purpose network bridge or extraction to the user's file system.
import {inAndroid} from './android.mjs';
import {archiveInfo,indexURL,maxIndex,maxJSON,parseIndex,release,rulesDate} from './source-index.mjs';
export {release};
export function guard(signal){
 if(signal?.aborted)throw new DOMException('下载已取消','AbortError')
}
function support(){
 if(!globalThis.crypto?.subtle||typeof DecompressionStream==='undefined'||!Blob.prototype.stream)
  throw Error('需要支持安全校验和 gzip 解压的浏览器。请升级 Chrome、Edge 或 Android System WebView，使用本地文件或 HTTPS 打开。')
}
export async function digest(bytes,hash){
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash&&actual!==hash)throw Error('SHA-256 校验未通过，请重新下载原始文件。');
 return actual
}
async function get(target,request,signal){
 support();guard(signal);
 let result;
 try{
  result=await request(target,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal})
 }catch{guard(signal);throw Error('无法连接 PyPI，请检查网络或稍后重试。')}
 guard(signal);
 if(result.status!==200||!result.body||result.redirected){
  await result.body?.cancel().catch(()=>{});
  throw Error('PyPI 数据源未返回原文件（HTTP '+result.status+'）。')
 }
 return result
}
export async function latestSource(current,signal,report=()=>{},request=globalThis.fetch){
 report('正在检查 PyPI 数据版本',2);
 const result=await get(inAndroid()?'/roster/wh40kdc.json':indexURL,request,signal);
 // Limit the decoded stream too. Some browsers decompress transfer encoding.
 const reader=result.body.getReader(),bytes=new Uint8Array(maxIndex);
 let pos=0;
 try{
  for(;;){
   guard(signal);
   const {done,value}=await reader.read();
   if(done)break;
   if(pos+value.length>maxIndex)throw Error('PyPI 版本索引超出大小限制。');
   bytes.set(value,pos);pos+=value.length
  }
 }finally{reader.cancel().catch(()=>{})}
 guard(signal);
 let data;
 try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,pos)))}
 catch{throw Error('未读到有效的 PyPI 版本索引。')}
 return parseIndex(data,current)
}
export async function downloadSource(signal,report=()=>{},request=globalThis.fetch,source=release,indexed=false){
 const info=archiveInfo(source);
 const route=!indexed&&info.version===release.version?'/roster/community.tgz':'/roster/package/'+info.sha+'.tgz';
 report('正在连接数据源 · '+info.version,6);
 const result=await get(inAndroid()?route:info.url,request,signal);
 const len=result.headers.get('content-length');
 // WebView can synthesize a second content-length for local responses.
 if(!inAndroid()&&len!=null&&Number(len)!==info.bytes){
  await result.body.cancel().catch(()=>{});
  throw Error('下载大小与发布记录不符，已停止。')
 }
 const out=new Uint8Array(info.bytes),reader=result.body.getReader();
 let n=0;
 try{
  for(;;){
   guard(signal);
   const {done,value}=await reader.read();
   if(done)break;
   if(n+value.length>out.length)throw Error('下载超出大小限制。');
   out.set(value,n);n+=value.length;
   report('正在下载 '+info.version+'　'+(n/1e6).toFixed(2)+' / '+(out.length/1e6).toFixed(2)+' MB',6+Math.floor(n/out.length*66))
  }
 }catch(e){
  guard(signal);
  throw Error('下载中断或文件长度异常，请重试。')
 }finally{reader.cancel().catch(()=>{})}
 guard(signal);
 if(n!==out.length)throw Error('下载不完整，请重试。');
 return out
}
// Scan only regular entries. Ignore PAX metadata, never unpack a filesystem
// path. Both the decompressed stream and target JSON have hard byte limits.
async function readBundle(bytes,signal,info){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const text=new TextDecoder('utf-8',{fatal:true}),header=new Uint8Array(512);
 let pos=0,skip=0,out=null,read=0;
 try{
  for(;;){
   guard(signal);
   const {done,value}=await reader.read();
   if(done)break;
   read+=value.length;
   if(read>maxJSON+8*1024*1024)throw Error('上游存档超出解压限制。');
   let i=0;
   while(i<value.length){
    if(skip){const n=Math.min(skip,value.length-i);skip-=n;i+=n;continue}
    const dest=out||header,n=Math.min(value.length-i,dest.length-pos);
    dest.set(value.subarray(i,i+n),pos);pos+=n;i+=n;
    if(pos<dest.length)continue;
    if(out)return out;
    pos=0;
    const path=text.decode(header.subarray(0,100)).split('\0')[0];
    const size=text.decode(header.subarray(124,136)).replace(/\0.*$/,'').trim();
    if(!path||!/^[0-7]+$/.test(size))throw Error('数据存档目录无效。');
    const length=parseInt(size,8);
    if(path===info.member){
     if(![0,48].includes(header[156])||header[345]!==0||!length||length>maxJSON||(info.jsonBytes&&length!==info.jsonBytes))
      throw Error('数据条目类型或长度不符。');
     out=new Uint8Array(length)
    }else skip=Math.ceil(length/512)*512
   }
  }
 }finally{reader.cancel().catch(()=>{})}
 throw Error('上游存档中没有兼容的单位数据，请检查应用更新。')
}
export async function unpackSource(bytes,source=release,signal,report=()=>{},floor=release.date){
 support();guard(signal);
 const info=archiveInfo(source,source?.date!==undefined);
 if(!(bytes instanceof Uint8Array)||bytes.length!==info.bytes)throw Error('请使用原版 '+info.name+'，无需解压。');
 report('正在核对压缩包的 SHA-256',74);
 await digest(bytes,info.sha);guard(signal);
 report('正在检查规则版本与数据文件',79);
 const data=await readBundle(bytes,signal,info);
 const jsonSha=await digest(data,info.jsonSha);guard(signal);
 let bundle;
 try{bundle=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}
 catch{throw Error('压缩包中的单位数据不是有效的 JSON。')}
 const date=rulesDate(bundle,floor);
 if(info.date&&date!==info.date)throw Error('数据版本与校验记录不符。');
 return {bundle,info:archiveInfo({...info,date,jsonSha,jsonBytes:data.length},true)}
}
export async function decodeSource(bytes,signal,report=()=>{}){
 return (await unpackSource(bytes,release,signal,report)).bundle
}
