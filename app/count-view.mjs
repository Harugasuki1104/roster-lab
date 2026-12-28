import {krakstormGroup} from './weapon-count.mjs';
import {h} from './html.mjs';

const proof='https://github.com/wn-mitch/40kdc-data/blob/3020ada1eab676da822502293880cc0828835bc8/data/core/adeptus-astartes/';
export function pairNote(){
 return `<details class="attack-count paired-count">
 <summary><b>2 具合为 1 组</b>　整组 A2，共 2 发<span>数量依据</span></summary>
 <p>黑图书馆按 2 具列出，十一版数据卡将两具写在同一组。18″ 内整组掷 2 颗攻击骰，连击产生的额外命中另计。</p>
 <p><a href="https://wahapedia.ru/wh40k11ed/factions/space-marines/Storm-Speeder-Hammerstrike" target="_blank" rel="noreferrer">十一版数据卡 ↗</a>　<a href="${proof}unit-compositions.json#L15349-L15350" target="_blank" rel="noreferrer">配装数量 ↗</a>　<a href="${proof}weapons.json#L8182-L8198" target="_blank" rel="noreferrer">武器档 ↗</a></p>
 </details>`
}
export function cardCount(c){
 return c.weapons.some((w,i)=>krakstormGroup(c,[i])) ?
  '<h3>穿甲风暴雷 × 2</h3>'+pairNote() : ''
}
// Simple, single-profile vehicle guns only. Avoid selectable modes, sidearms,
// mixed infantry and effects that depend on distance or target size.
export function salvo(c,idx,n){
 if(n<=1||idx.length!==1||!c.keywords?.includes('VEHICLE'))return '';
 const w=c.weapons[idx[0]];
 if(!w||w.range==='Melee'||!/^\d+$/.test(w.A))return '';
 return `<div class="attack-count">${n} 件 × A${h(w.A)}　<b>基础共 ${n*Number(w.A)} 发</b></div>`
}
