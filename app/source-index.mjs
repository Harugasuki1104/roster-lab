// Application releases and community datasets have independent version numbers.
// Both tested archives have built-in digests. A newer digest must come
// from the live PyPI project index, never from the archive it authenticates.
export const indexURL='https://pypi.org/pypi/wh40kdc/json';
export const fileHost='https://files.pythonhosted.org';
export const maxIndex=1024*1024,maxArchive=8*1024*1024,maxJSON=24*1024*1024;
const validHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const stable=v=>typeof v==='string'&&/^(?:0|[1-9]\d{0,3})(?:\.(?:0|[1-9]\d{0,3})){2}$/.test(v);
export function validDate(v){
 return typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
}
export function compareVersions(left,right){
 if(!stable(left)||!stable(right))throw Error('无法识别稳定版版本号。');
 const a=left.split('.'),b=right.split('.');
 return +a[0]-b[0]||+a[1]-b[1]||+a[2]-b[2]
}
export const release=Object.freeze({
 name:'wh40kdc-1.6.2.tar.gz',version:'1.6.2',date:'2026-12-09',
 url:'https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz',
 bytes:2358249,sha:'4f396137cc088c670ec78bdd405a2e1a04df012db885557b2832d00f9bd90dd8',
 jsonBytes:13516998,jsonSha:'10fafb839a29358efa49949a9814f431482ce4d99d8d6f7a0906fa34d1ee7948',
 member:'wh40kdc-1.6.2/src/wh40kdc/_bundle.json'
});
export const bundledSource=Object.freeze({
 name:'wh40kdc-1.6.3.tar.gz',version:'1.6.3',date:'2026-12-09',
 url:'https://files.pythonhosted.org/packages/50/94/84961b6b99d858d5152ac324f6d2b04180f312f55c42b1155edd85e8ff13/wh40kdc-1.6.3.tar.gz',
 bytes:2388999,sha:'57187e491d570d678758a2b5b56bf7d2c0fd63660f7a165c2f68a6b59346174a',
 jsonBytes:13805286,jsonSha:'d029a7bc573a8fa68fab2c440c37993478de1387dfe2833ee5012be041e1db79',
 member:'wh40kdc-1.6.3/src/wh40kdc/_bundle.json'
});
export function archiveInfo(input,installed=false){
 const {version,name,url,bytes,sha,jsonBytes,jsonSha,date}=input||{};
 if(!stable(version)||!version.startsWith('1.'))throw Error('数据包主版本或版本格式已变化，请检查应用更新。');
 if(compareVersions(version,release.version)<0)throw Error('索引早于应用支持的基础版，已停止。');
 const file='wh40kdc-'+version+'.tar.gz';
 if(name!==file||typeof url!=='string'||!url.startsWith(fileHost+'/packages/')||!url.endsWith('/'+file)||
    !/^[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{60}$/.test(url.slice((fileHost+'/packages/').length,-file.length-1))||
    !Number.isSafeInteger(bytes)||bytes<=0||bytes>maxArchive||!validHash(sha))
  throw Error('PyPI 的文件名、地址、体积或 SHA-256 不符合要求。');
 const known=[release,bundledSource].find(v=>v.version===version);
 if(known){
  if(url!==known.url||bytes!==known.bytes||sha!==known.sha||
     (installed&&(date!==known.date||jsonSha!==known.jsonSha||jsonBytes!==known.jsonBytes)))
   throw Error('基础版本与内置校验记录不一致。');
  return known
 }
 const info={version,name,url,bytes,sha,member:'wh40kdc-'+version+'/src/wh40kdc/_bundle.json'};
 if(installed){
  if(!validDate(date)||date<release.date||!validHash(jsonSha)||!Number.isSafeInteger(jsonBytes)||jsonBytes<=0||jsonBytes>maxJSON)
   throw Error('缓存中的数据版本信息不完整。');
  Object.assign(info,{date,jsonBytes,jsonSha})
 }
 return Object.freeze(info)
}
export function parseIndex(project,current){
 const {info,urls}=project||{};
 if(info?.name!=='wh40kdc'||info.yanked===true||!Array.isArray(urls)||urls.length>100)
  throw Error('PyPI 未返回有效的 wh40kdc 版本信息。');
 const entries=urls.filter(x=>x?.packagetype==='sdist');
 if(entries.length!==1||entries[0].yanked!==false)throw Error('当前版本缺少唯一且未撤回的源码压缩包。');
 const f=entries[0],candidate=archiveInfo({version:info.version,name:f.filename,url:f.url,bytes:f.size,sha:f.digests?.sha256});
 if(current){
  const cmp=compareVersions(candidate.version,current.version);
  if(cmp<0)throw Error('上游索引早于已安装版本，已保留本机数据。');
  if(!cmp&&(current.sha!==candidate.sha||current.bytes!==candidate.bytes))
   throw Error('同版本的文件校验记录发生变化，已停止更新。')
 }
 return candidate
}

// A new package number can mean a library fix with no new dataslate. Use
// the dated 11th-edition record actually referenced by matched-play cards.
export function rulesDate(bundle,floor=release.date){
 if(!Array.isArray(bundle?.game_versions)||!Array.isArray(bundle?.units)||bundle.game_versions.length>400)
  throw Error('数据包缺少规则版本或单位记录。');
 const dated=new Map(bundle.game_versions.filter(v=>v?.edition==='11th'&&validDate(v.dataslate)).map(v=>[v.dataslate,0]));
 let n=0;
 for(const u of bundle.units){
  if(u?.is_legend||u?.game_modes?.includes('combat-patrol')||!u?.points?.length)continue;
  const v=u.game_version;
  if(v?.edition!=='11th')throw Error('该数据包不再使用受支持的 11 版单位格式，请检查应用更新。');
  n++;
  if(dated.has(v.dataslate))dated.set(v.dataslate,dated.get(v.dataslate)+1)
 }
 const day=[...dated.keys()].filter(d=>dated.get(d)>0).sort().at(-1);
 if(!day||dated.get(day)<n/2)throw Error('未能确认统一的 11 版价目日期，请检查应用更新。');
 if(day<floor)throw Error('上游数据的规则日期早于本机版本，已停止更新。');
 return day
}
