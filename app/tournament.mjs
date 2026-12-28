import {h} from './html.mjs';
import {decode} from './library.mjs';
export function competitionSeed(source){
 return source.events?decode(JSON.stringify(source.events)):[]
}
export function addMissing(rosters,samples){
 const added=samples.filter(x=>!rosters.some(y=>y.id===x.id||
  (x.event?.code?x.event.code===y.event?.code&&y.sample:x.source&&y.source===x.source)));
 rosters.push(...added);
 return added.length
}
export function eventInfo(r){
 const v=r.event;
 if(!v||typeof v.name!=='string'||!/^[a-f0-9]{18}$/.test(v.code)||typeof v.code!=='string')return '';
 const stamp=[v.date,v.name,v.field+' 人',v.won+' 胜 '+v.lost+' 负'].map(h).join(' · ');
 return '<div class="allybox"><strong>赛事原型</strong>　'+stamp+
  '　<a target="_blank" rel="noopener noreferrer" href="https://listhammer.info/list/'+v.code+'">查看参赛表 ↗</a>'+
  '<div>按公开配装重建，赛果对应原表。你可以编辑或复制这份军表。</div></div>'
}
