import {downloadSource,guard,latestSource,unpackSource,digest} from './online-source.mjs';
import {readBundlePack,canUseBundle} from './bundled.mjs';
import {bundledSource,compareVersions,maxArchive,release} from './source-index.mjs';
import {planReview} from './source-review.mjs';
import {convertSource} from './source-convert.mjs';
import {assertCurrent,readOnline,saveOffer} from './pack-store.mjs';

export function changeSummary(old,next){
 if(!old||old.id!==next.id||!old.sourceVersion)return '';
 const priceMap=p=>new Map(p.points.factions.flatMap(f=>f.units.map(u=>[
  f.id+':'+u.id,JSON.stringify([u.costs,u.gear])
 ])));
 const prevPrices=priceMap(old),prices=priceMap(next);
 const cards=new Map(old.cards.map(c=>[c.id,c]));
 let added=0,updated=0,repriced=0;
 for(const [key,v] of prices)if(prevPrices.has(key)&&prevPrices.get(key)!==v)repriced++;
 const fields=c=>JSON.stringify([c.weapons,c.profiles,c.keywords,c.composition,c.equipment]);
 for(const c of next.cards){
  const prev=cards.get(c.id);
  if(!prev)added++;
  else{
   if(fields(c)!==fields(prev))updated++;
   cards.delete(c.id)
  }
 }
 const parts=[];
 if(repriced)parts.push(repriced+' 条价目变化');
 if(updated)parts.push(updated+' 张卡的属性或配装变化');
 if(added)parts.push('新增 '+added+' 张卡');
 if(cards.size)parts.push('移除 '+cards.size+' 张卡');
 return old.sourceVersion+' → '+next.sourceVersion+'　'+(parts.join('，')||'价目、主要属性和默认配装未变')
}
async function diskSource(file,context,signal){
 if(!file||file.size>maxArchive||!file.size)throw Error('请提供未解压的原始数据包，最大 8 MiB。');
 const bytes=new Uint8Array(await file.arrayBuffer());
 guard(signal);
 const sha=await digest(bytes);
 const info=[context.installed,bundledSource,release,context.offered].find(i=>i?.sha===sha&&i.bytes===file.size);
 if(!info)throw Error('无法核对压缩包的 SHA-256。请先点击更新数据读取新版校验值，或选用已核对的基础版。');
 if(context.installed&&compareVersions(info.version,context.installed.version)<0)
  throw Error('本机数据更新，请用「数据包」里的回退功能。');
 return {bytes,info}
}
export async function prepareSource(action,file,context,{signal,report,advance}){
 const current=context.installed;
 if(action==='bundled'){
  if(!canUseBundle(context))throw Error('本机已有可用的同版或新版实战数据。');
  await advance('正在展开内置数据 · '+bundledSource.version,45);
  return readBundlePack(context.snapshot,signal)
 }
 if(action==='cached'||action==='rollback'){
  const info=action==='cached'?current:context.previous;
  if(!info)throw Error('找不到所选的离线数据。');
  await advance('正在打开本机数据 · '+info.version,45);
  return {raw:await readOnline(info,context),info}
 }
 let bytes,candidate;
 if(action==='archive'){
  ({bytes,info:candidate}=await diskSource(file,context,signal))
 }else{
  if(action==='baseline'){
   if(current&&current.version!==release.version)throw Error('已有较新的数据，请使用本机回退。');
   candidate=release
  }else{
   candidate=await latestSource(current,signal,report);
   guard(signal);
   await assertCurrent(context);
   if(context.online&&current?.version===candidate.version&&context.cached){
    guard(signal);
    return {unchanged:true,info:current}
   }
   if(candidate.version!==release.version){
    context.offered=candidate;
    try{await saveOffer(context,candidate)}catch(e){if(e.name!=='QuotaExceededError')throw e}
   }
  }
  bytes=await downloadSource(signal,report,globalThis.fetch,candidate,action==='online')
 }
 const {bundle,info}=await unpackSource(bytes,candidate,signal,report,current?.date||release.date);
 await advance('正在核对数据卡和配装 · '+info.date,84);
 let raw;
 try{
  const review=await planReview(bundle,info);
  guard(signal);
  raw=convertSource(bundle,info,review)
 }catch(e){
  guard(signal);
  throw Error('该社区数据结构与当前应用不兼容，请检查应用更新。'+(e instanceof TypeError?'':' '+e.message))
 }
 if(context.online&&raw.cards.length<context.current.cards.length*.95)
  throw Error('新版单位数异常减少，已保留当前版本，请核对上游数据或检查应用更新。');
 return {raw,info}
}
