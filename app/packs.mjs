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
export function packName(p){return p.id==='starter'?p.title:[p.title,p.points.version].filter(Boolean).join(' · ')}
export function eventPanel(){
 return `<p>2026 年 12 月规则更新后，按可查赛果及配装选取五份上位表。下方是编制摘要，点击来源可核对原表。演练库的虚构单位与下列赛事分开。</p>
 <div class="pack-events">${references.map(([f,day,event,score,points,style,code])=>`<article><div class="flex"><b>${h(f)}</b><b class="push">${score}</b></div><small>${day} · ${h(event)} · ${points} 分</small><p>${h(style)}</p><a target="_blank" rel="noopener noreferrer" href="https://listhammer.info/list/${code}">查看参赛表 ↗</a></article>`).join('')}</div>`
}

import {downloadSource,decodeSource,release} from './online-source.mjs';
import {convertSource,sourceId} from './source-convert.mjs';
import {commitSelection,readSelection,readOnline} from './pack-store.mjs';
import {sourceCredit,sourceAction,sourcePanel} from './source-panel.mjs';

export async function openPack(starter,portable){
 const context={builtin:true,portable:!!portable,warning:'',raw:starter};
 if(portable?.pack){
  context.raw=portable.pack;context.builtin=false;
  context.online=context.raw.id===sourceId&&context.raw.sourceVersion===release.version
 }
 if(!portable)try{
  const data=await readSelection();
  context.revision=data.revision||0;
  context.cached=data.available===release.version;
  context.saved=data.raw;
  if(data.online){
   try{
    if(!context.cached)throw Error('未找到匹配版本');
    context.raw=await readOnline();
    context.builtin=false;context.online=true
   }catch{
    context.cached=false;context.warning='未能读取上次的实战数据。请重新获取，原军表仍保留。'
   }
  }else if(data.active&&context.saved){context.raw=context.saved;context.builtin=false}
 }catch{context.warning='本机数据包存储不可用。仍可体验内置演练。'}
 try{context.current=parsePack(context.raw,context.builtin)}
 catch(e){
  if(context.builtin||portable)throw e;
  context.warning='上次选择的数据包无法读取，已打开独立的演练库。原军表仍保留。';
  if(context.online)context.cached=false;
  context.raw=starter;context.current=parsePack(starter,true);context.builtin=true;context.online=false
 }
 installRules(context.current);
 return context
}
export async function changePack(action,file,context,check,meta={}){
 if(context.portable)throw Error('请在标准版管理数据包。');
 const {signal,report=()=>{}}=meta;
 const advance=async(label,pct)=>{
  report(label,pct);await new Promise(ok=>setTimeout(ok,20));
  if(signal?.aborted)throw new DOMException('已取消','AbortError')
 };
 let raw=context.saved;
 if(action==='import'){
  if(!file||file.size>12*1024*1024)throw Error('数据包上限为 12 MiB');
  try{raw=JSON.parse(await file.text())}catch{throw Error('无法解析 JSON 数据包')}
 }else if(action==='online'||action==='archive'){
  if(action==='archive'&&file?.size!==release.bytes)throw Error('请选择原始的 '+release.name+' 文件。');
  const bytes=action==='online'?await downloadSource(signal,report):new Uint8Array(await file.arrayBuffer());
  const bundle=await decodeSource(bytes,signal,report);
  await advance('正在整理单位、武器与团策',85);
  raw=convertSource(bundle)
 }else if(action==='cached'){
  await advance('正在读取本机实战数据',56);
  raw=await readOnline()
 }else if(action!=='resume'&&action!=='demo')throw Error('未知数据包操作');
 if(action!=='demo'){
  if(signal)await advance('正在检查编制和示例军表',92);
  const pack=parsePack(raw);
  try{installRules(pack);check(pack)}finally{installRules(context.current)}
  if(action==='import'||action==='resume'){
   const what=context.saved&&context.saved.id===pack.id?'继续使用该包原有军表库。更新前请保留 JSON 备份。':'此数据包使用独立军表库。';
   const msg=packName(pack)+'\n'+pack.points.factions.length+' 个阵营，'+pack.cards.length+' 张卡。'+what+
    (context.saved&&context.saved.id!==pack.id?'\n会替换缓存的手动数据包，旧军表仍保留。请保留旧数据包文件。':'')+
    '\n只使用你信任且获准使用的本地文件。切换并重新载入？';
   if(!confirm(msg))return
  }
 }else if(!confirm('切回演练库？其他数据包和军表会保留在本机。'))return;
 if(signal)await advance('正在保存离线数据',97);
 await commitSelection(context,action,raw,signal);
 report('已保存，正在打开军表库',100);
 location.reload()
}
export function packBanner(ctx){
 const note=ctx.builtin?'虚构单位，仅供试算':ctx.current.cards.length+' 张数据卡';
 const meta=ctx.online?(ctx.portable?'随身版':'已离线保存')+' · '+sourceCredit():ctx.builtin&&!ctx.cached&&!ctx.portable?'按需下载 2.36 MB':'';
 return `<section class="pack-strip${ctx.online?' src-ready':''}" aria-label="当前数据包"><div><strong>${h(packName(ctx.current))}</strong><small>${h(ctx.warning||note)}${meta?'　'+meta:''}</small></div>
 <div>${sourceAction(ctx)}${btn('events','赛事参考','','link')}${btn('packs',ctx.portable?'数据说明':'数据包','','secondary')}</div></section>`
}
export function packPanel(ctx){
 const p=ctx.current;
 const detail=`<div class="pack-current"><strong>${h(packName(p))}</strong>${p.points.version.includes(p.points.date)?'':' <span>'+h(p.points.date)+'</span>'}
 <p>${p.points.factions.length} 个阵营　·　${p.cards.length} 张数据卡　·　${p.cards.reduce((n,c)=>n+c.weapons.length,0)} 个武器档</p></div>`;
 const about=`<p>阵营技能仅计算矩阵列出的效果。开源软件由 OpenAI Codex 开发，与 Games Workshop 无关联。请仅载入你有权使用的数据。</p>
 <div class="flex">${btn('events','查看五份赛表参考','','link')}<a href="https://github.com/Harugasuki1104/roster-lab" rel="noopener noreferrer" target="_blank">项目说明 ↗</a></div>`;
 if(ctx.portable)return detail+sourcePanel(ctx)+'<p>随身版使用内嵌数据。请在标准版切换数据包。</p>'+about;
 return detail+sourcePanel(ctx)+`<h3>本地与演练</h3><div class="pack-ops">
 ${btn('choosepack','导入本地数据包')}
 ${!ctx.builtin?btn('backpack','切回演练库'):''}${(ctx.builtin||ctx.online)&&ctx.saved?btn('resumePack','返回上次数据包'):''}
 ${btn('samplepack','下载 JSON 模板')}</div>
 <p>实战、演练和手动导入的军表分开保存，可缓存一份手动导入的包。更新自制包时保持 id 不变。请保留原文件和军表备份。</p>`+about
}
