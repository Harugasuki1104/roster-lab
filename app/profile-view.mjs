import {displayMode,traitTitle,dual} from './labels-zh.mjs';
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
export function profileRows(c,indices,pick=-1){
 const chosen=c?.weapons[pick];
 return indices.filter(i=>c?.weapons[i]).map(i=>{
  const w=c.weapons[i],mode=displayMode(w.name),on=pick===i,off=chosen&&!on&&ranged(chosen)===ranged(w);
  return `<div class="weapon-stat ${off?'unpicked':''} ${on?'picked':''}" title="${h(w.name)}">
  <span class="reach ${ranged(w)?'ranged':'melee'}">${range(w)}${mode?' · '+h(mode):''}</span>
  <span class="stat-pack">${rows(w).map(([k,v])=>'<span><small>'+k+'</small> <b>'+h(v)+'</b></span>').join('')}</span>
  ${w.traits?.length?'<span class="traits">'+h(w.traits.map(t=>dual(traitTitle(t),t)).join(' · '))+'</span>':''}</div>`
 }).join('')
}
