// The user explicitly starts every request. No install, Python, dynamic import,
// untrusted URLs or archive extraction to disk. Update these as one reviewed pin.
import {inAndroid} from './android.mjs';
export const release=Object.freeze({
 name:'wh40kdc-1.6.2.tar.gz',version:'1.6.2',date:'2026-12-09',
 url:'https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz',
 bytes:2358249,sha:'4f396137cc088c670ec78bdd405a2e1a04df012db885557b2832d00f9bd90dd8',
 jsonBytes:13516998,jsonSha:'10fafb839a29358efa49949a9814f431482ce4d99d8d6f7a0906fa34d1ee7948',
 member:'wh40kdc-1.6.2/src/wh40kdc/_bundle.json'
});
function guard(signal){
 if(signal?.aborted)throw new DOMException('下载已取消','AbortError')
}
function support(){
 if(!globalThis.crypto?.subtle||typeof DecompressionStream==='undefined'||!Blob.prototype.stream)
  throw Error('需要支持安全校验和 gzip 解压的浏览器。请升级 Chrome、Edge 或 Android System WebView，使用本地文件或 HTTPS 打开。')
}
async function digest(bytes,hash){
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(actual!==hash)throw Error('SHA-256 校验未通过，请重新下载原始文件。')
}
export async function downloadSource(signal,report=()=>{},request=globalThis.fetch){
 support();guard(signal);
 const target=inAndroid()?'/roster/community.tgz':release.url;
 report('正在连接公开数据源',0);
 let result;
 try{
  result=await request(target,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal})
 }catch{guard(signal);throw Error('无法连接 PyPI，请检查网络，或下载后在本地选择原文件。')}
 guard(signal);
 if(result.status!==200||!result.body||result.redirected)throw Error('数据源未返回原文件（HTTP '+result.status+'）。');
 const len=result.headers.get('content-length');
 // Android verifies the remote length before handing a stream to WebView.
 // WebView may synthesize a second, conflicting content-length for that
 // local response. The exact byte cap and both hashes apply on every path.
 if(!inAndroid()&&len!=null&&Number(len)!==release.bytes){
  await result.body.cancel().catch(()=>{});
  throw Error('下载大小与发布记录不符，已停止。')
 }
 const out=new Uint8Array(release.bytes),reader=result.body.getReader();
 let n=0;
 try{
  for(;;){
   guard(signal);
   const {done,value}=await reader.read();
   if(done)break;
   if(n+value.length>out.length)throw Error('下载超出大小限制。');
   out.set(value,n);n+=value.length;
   report('正在下载　'+(n/1e6).toFixed(2)+' / '+(out.length/1e6).toFixed(2)+' MB',Math.floor(n/out.length*72))
  }
 }catch(e){
  guard(signal);
  throw Error('下载中断或文件长度异常，请重试。')
 }finally{reader.cancel().catch(()=>{})}
 if(n!==out.length)throw Error('下载不完整，请重试。');
 return out
}
// Scan regular tar entries only, bounded even if the archive is changed in a
// future update. Skip PAX metadata and stop reading as soon as the JSON ends.
async function readBundle(bytes,signal){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const text=new TextDecoder('utf-8',{fatal:true});
 const header=new Uint8Array(512),out=new Uint8Array(release.jsonBytes);
 let pos=0,skip=0,take=false,read=0;
 try{
  for(;;){
   guard(signal);
   const {done,value}=await reader.read();
   if(done)break;
   read+=value.length;
   if(read>18*1024*1024)throw Error('上游存档超出解压限制。');
   let i=0;
   while(i<value.length){
    if(skip){const n=Math.min(skip,value.length-i);skip-=n;i+=n;continue}
    const dest=take?out:header,n=Math.min(value.length-i,dest.length-pos);
    dest.set(value.subarray(i,i+n),pos);pos+=n;i+=n;
    if(pos<dest.length)continue;
    if(take)return out;
    pos=0;
    const path=text.decode(header.subarray(0,100)).split('\0')[0];
    const size=text.decode(header.subarray(124,136)).replace(/\0.*$/,'').trim();
    if(!path||!/^[0-7]+$/.test(size))throw Error('数据存档目录无效。');
    const length=parseInt(size,8);
    if(path===release.member){
     if(![0,48].includes(header[156])||length!==out.length)throw Error('数据条目类型或长度不符。');
     take=true
    }else skip=Math.ceil(length/512)*512
   }
  }
 }finally{reader.cancel().catch(()=>{})}
 throw Error('存档中没有完整的目标数据。')
}
export async function decodeSource(bytes,signal,report=()=>{}){
 support();guard(signal);
 if(!(bytes instanceof Uint8Array)||bytes.length!==release.bytes)throw Error('请使用原版 '+release.name+'，无需解压。');
 report('正在核对原文件的 SHA-256',74);
 await digest(bytes,release.sha);guard(signal);
 report('正在解压并校验数据',79);
 const data=await readBundle(bytes,signal);
 await digest(data,release.jsonSha);guard(signal);
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 if(!raw?.game_versions?.some(v=>v.edition==='11th'&&v.dataslate===release.date))
  throw Error('数据版本不符合当前规则。');
 return raw
}
