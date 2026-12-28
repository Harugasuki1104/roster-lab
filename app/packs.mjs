import {parsePack} from './pack-schema.mjs';
import {installRules} from './registry.mjs';
import {h,btn} from './html.mjs';
import {empty,inspect} from './roster.mjs';
import {createMember} from './catalog.mjs';
import {stamp} from './snapshot.mjs';
import {references} from './references.mjs';

export function makeSamples(pack,db){
 return (pack.presets||[]).map(p=>{
  const r=empty(p.name,p.faction);
  r.id='sample-'+p.ids[0]; r.sample=true;r.det=[p.det];r.mission=p.mission;
  r.units=p.ids.map(id=>{
   const u=db.byId.get(id);if(!u)throw Error('示例单位不存在');
   return {members:[createMember(db,u)]}
  });
  const lead=r.units.find(x=>db.card.get(x.members[0].cardId).keywords.includes('CHARACTER'));
  if(lead)lead.members[0].warlord=true;
  r.declared=inspect(db,r).total;
  return stamp(db,r)
 })
}
const table='packs',key='community:active';
function store(operation){
 return new Promise((resolve,reject)=>{
  let request;
  try{request=indexedDB.open('rosterlab-packs-v1',1)}catch(e){reject(e);return}
  request.onupgradeneeded=()=>request.result.createObjectStore(table);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('其他窗口正在使用数据包'));
  request.onsuccess=()=>{
   const db=request.result;
   try{
    const tx=db.transaction(table,operation?'readwrite':'readonly');
    const os=tx.objectStore(table),q=operation?os.put(operation,key):os.get(key);
    tx.oncomplete=()=>resolve(q.result);
    tx.onabort=()=>reject(tx.error||Error('本机存储中断'));
   }catch(e){reject(e)}
   finally{db.close()}
  }
 })
}
export function packName(p){return [p.title,p.points.version].filter(Boolean).join(' · ')}
export async function openPack(starter,portable){
 const context={builtin:true,portable:!!portable,warning:'',raw:starter};
 if(portable?.pack){context.raw=portable.pack;context.builtin=false}
 if(!portable)try{
  const data=await store();
  context.saved=data?.raw;
  if(data?.active&&context.saved){context.raw=context.saved;context.builtin=false}
 }catch{context.warning='本机数据包存储不可用。仍可体验内置演练。'}
 try{context.current=parsePack(context.raw,context.builtin)}
 catch(e){
  // Do not seed or migrate an imported library against a different set of cards.
  if(context.builtin||portable)throw e;
  context.warning='上次选择的数据包无法读取，已打开独立的演练库。原军表仍保留。';
  context.raw=starter;context.current=parsePack(starter,true);context.builtin=true
 }
 installRules(context.current);
 return context
}
export async function changePack(action,file,context,check){
 if(context.portable)throw Error('请在标准版管理数据包。');
 let raw=context.saved;
 if(action==='import'){
  if(!file||file.size>12*1024*1024)throw Error('数据包上限为 12 MiB');
  try{raw=JSON.parse(await file.text())}catch{throw Error('无法解析 JSON 数据包')}
 }
 const active=action!=='demo';
 if(active){
  const pack=parsePack(raw);
  try{installRules(pack);check(pack)}finally{installRules(context.current)}
  const what=context.saved&&context.saved.id===pack.id?'继续使用该包原有军表库。更新前请保留 JSON 备份。':'此数据包使用独立军表库。';
  const msg=packName(pack)+'\n'+pack.points.factions.length+' 个阵营，'+pack.cards.length+' 张卡。'+what+
   (context.saved&&context.saved.id!==pack.id?'\n会替换缓存的外部数据包，旧军表仍保留。请保留旧数据包文件。':'')+
   '\n只使用你信任且获准使用的本地文件。切换并重新载入？';
  if(!confirm(msg))return
 }else if(!confirm('切回演练库？外部数据包和军表会保留在本机。'))return;
 await store({active,raw});
 location.reload()
}
export function packBanner(ctx){
 const note=ctx.builtin?'虚构单位，仅供试算':ctx.current.cards.length+' 张数据卡';
 return `<section class="pack-strip" aria-label="当前数据包"><div><strong>${h(packName(ctx.current))}</strong><small>${h(ctx.warning||note)}</small></div>
 <div>${ctx.builtin?btn('events','赛事参考','','link'):''}${btn('packs',ctx.portable?'数据说明':'数据包','','secondary')}</div></section>`
}
export function packPanel(ctx){
 const p=ctx.current;
 const detail=`<div class="pack-current"><strong>${h(packName(p))}</strong> <span>${h(p.points.date)}</span>
 <p>${p.points.factions.length} 个阵营　·　${p.cards.length} 张数据卡　·　${p.cards.reduce((n,c)=>n+c.weapons.length,0)} 个武器档</p></div>`;
 const about=`<p>演练库使用原创数值。真实军表需要配套数据包，军表 JSON 仅恢复编组和配装。阵营技能仅计算矩阵列出的效果。</p>
 <p>开源软件由 OpenAI Codex 开发，与 Games Workshop 无关联。请仅载入你有权使用的数据。</p>
 <div class="flex">${btn('events','查看五份赛表参考','','link')}<a href="https://github.com/Harugasuki1104/roster-lab" rel="noopener noreferrer" target="_blank">项目说明 ↗</a></div>`;
 if(ctx.portable)return detail+'<p>随身版使用内嵌数据。请在标准版切换数据包。</p>'+about;
 return detail+`<div class="pack-ops">
 ${btn('choosepack','导入本地数据包','','primary')}
 ${!ctx.builtin?btn('backpack','切回演练库'):ctx.saved?btn('resumePack','返回上次数据包'):''}
 ${btn('samplepack','下载 JSON 模板')}</div>
 <p>可缓存一份外部数据包，切换时各包的军表分开保存。更新同一个包时保持 id 不变。建议保留原文件和军表备份。</p>`+about
}
export function eventPanel(){
 return `<p>2026 年 12 月规则更新后，按可查赛果及配装选取五份上位表。下方是编制摘要，点击来源可核对原表。演练库的虚构单位与下列赛事分开。</p>
 <div class="pack-events">${references.map(([f,day,event,score,points,style,code])=>`<article><div class="flex"><b>${h(f)}</b><b class="push">${score}</b></div><small>${day} · ${h(event)} · ${points} 分</small><p>${h(style)}</p><a target="_blank" rel="noopener noreferrer" href="https://listhammer.info/list/${code}">查看参赛表 ↗</a></article>`).join('')}</div>`
}
