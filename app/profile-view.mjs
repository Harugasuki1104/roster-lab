import {h} from './html.mjs';
const ranged=w=>w.range!=='Melee';
function rows(w){
 return [['A',w.A],[ranged(w)?'BS':'WS',w.BS_WS],['S',w.S],['AP',w.AP],['D',w.D]]
}
function range(w){return ranged(w)?w.range.replace(/"/g,'″'):'近战'}
export function profileText(w){
 return [range(w),...rows(w).map(([k,v])=>k+' '+v)].join('  ')
}
export function profileChoice(c,indices){
 return indices.map(i=>c?.weapons[i]).filter(Boolean).map(profileText).join(' / ')
}
const cn={strike:'重击',sweep:'横扫',standard:'标准',supercharge:'过载',supercharged:'过载',focused:'聚焦',frag:'破片',krak:'穿甲',hunter:'猎手','focused witchfire':'聚焦灵火',ranged:'远射',aimed:'瞄准',overcharge:'过载'};
function mode(w){
 const tag=w.name.split(/\s+[-–—]\s+/).slice(1).join(' ');
 return cn[tag.toLowerCase()]||tag
}
export function profileRows(c,indices,pick=-1){
 const chosen=c?.weapons[pick];
 return indices.filter(i=>c?.weapons[i]).map(i=>{
  const w=c.weapons[i],on=pick===i,off=chosen&&!on&&ranged(chosen)===ranged(w);
  return `<div class="weapon-stat ${off?'unpicked':''} ${on?'picked':''}" title="${h(w.name)}">
  <span class="reach ${ranged(w)?'ranged':'melee'}">${range(w)}${mode(w)?' · '+h(mode(w)):''}</span>
  <span class="stat-pack">${rows(w).map(([k,v])=>'<span><small>'+k+'</small> <b>'+h(v)+'</b></span>').join('')}</span>
  ${w.traits?.length?'<span class="traits">'+h(w.traits.join(' · '))+'</span>':''}</div>`
 }).join('')
}
