import {abilityIndex,abilityText,cardIndex} from './ability-text.mjs';
import {additionalRules} from './card-extras.mjs';
import {abilityTitle,unitTitle} from './labels-zh.mjs';
import {h} from './html.mjs';

// Deliberately independent of the attack engine. A readable rule is not
// necessarily a passive modifier, nor should it activate automatically.
const labels={unit:'单位能力',other:'编组与部署',gear:'装备能力',core:'核心能力',army:'阵营能力'};
const itemKey=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
const keys=Object.keys(abilityIndex);
const implicitGear={'grapnel-launchers-adeptus-astartes':'grapnel-launcher','tidewall-defence-platform-tau-empire':'tidewall-defence-platform'};
const stamp163='40kdc-data 1.6.3';
function legacy(c){
 if(c.source!==stamp163||!Object.hasOwn(cardIndex,c.id))return [];
 return cardIndex[c.id].map(r=>{
  const [i,value='',gear='']=Array.isArray(r)?r:[r];
  const id=keys[i],[stamp,en,kind]=abilityIndex[id];
  return [id,stamp,value,gear,en,gear?'gear':kind]
 })
}
function info(c,[id,stamp,value,gear,en,kind]){
 const found=Object.hasOwn(abilityIndex,id)&&abilityIndex[id];
 const same=found&&found[0]===stamp&&(stamp||c.source===stamp163);
 const text=same&&abilityText[found[3]];
 const param=value?' '+value+(id==='feel-no-pain'?'+':id==='scouts'?'″':''):'';
 const missing=found&&!same?'此能力在当前数据包中有变动，中文说明待复核。':'当前版本尚无此能力的中文说明。';
 if(Object.hasOwn(implicitGear,id))gear=implicitGear[id];
 const ready=!!(text&&(!text[1].includes('{n}')||value));
 return {id,kind:gear?'gear':kind,gear,en:en+param,title:(text?.[0]||abilityTitle(en,c))+param,
  body:ready?text[1].replaceAll('{n}',()=>value):missing,ready}
}
export function cardRules(c,localize=true){
 const refs=localize&&(c.abilityRefs?.length?c.abilityRefs:legacy(c));
 if(refs?.length)return refs.map(ref=>info(c,ref));
 // User-created packs retain their own wording. Never borrow by English name.
 return Object.entries({unit:c.abilities,gear:c.wargearAbilities,core:c.core,army:c.rules}).flatMap(([kind,arr])=>
  (arr||[]).map(en=>({kind,id:'',gear:kind==='gear'?en:'',en,title:abilityTitle(en,c),
   body:typeof c.effects?.[en]==='string'?c.effects[en]:'',ready:true})))
}
function bodyText(r){
 const [paragraph,...choices]=r.body.split('|');
 return (paragraph?'<p class="'+(r.ready?'':'rule-outdated')+'">'+h(paragraph)+'</p>':'')+
 (choices.length?'<ul>'+choices.map(line=>{
  const n=line.indexOf('　');
  return '<li>'+(n>0?'<strong>'+h(line.slice(0,n))+'</strong> '+h(line.slice(n+1)):h(line))+'</li>'
 }).join('')+'</ul>':'')
}
export function gearRule(c,key,name){
 if(!c.wargearAbilities?.length&&!c.abilityRefs?.some(r=>r[3]))return '';
 const wanted=[key,name].map(itemKey).filter(Boolean);
 const row=cardRules(c).find(r=>r.kind==='gear'&&[r.gear,r.en].some(x=>wanted.includes(itemKey(x))));
 return row?.body?'<div class="rule-gear-note">'+bodyText(row)+'</div>':''
}
function attaches(r,entry,c){
 const list=r.id==='leader'||r.en==='Leader'?entry?.leads||c.leads:r.id==='support'||r.en==='Support'?entry?.supports:[];
 if(!list?.length)return '';
 return '<div class="rule-joins"><b>可加入</b>'+[...new Set(list)].map(s=>'<span title="'+h(s)+'">'+h(unitTitle(s))+'</span>').join('')+'</div>'
}
export function abilityView(db,c,entry){
 const rows=[...cardRules(c,db.localize),...(db.localize?additionalRules(c):[])];
 if(!rows.length)return '';
 const parts=Object.entries(labels).map(([kind,label])=>{
  const rules=rows.filter(r=>r.kind===kind);
  if(!rules.length)return '';
  return `<details class="rule-section rule-${kind}" open>
   <summary>${label}<span>${rules.length}</span>${kind==='gear'?'<small>装备后生效</small>':''}</summary>
   ${rules.map(r=>`<div class="rule-entry" data-rule="${h(r.id)}">
    <div class="rule-name"><b>${h(r.title)}</b>${r.title!==r.en?'<small lang="en">'+h(r.en)+'</small>':''}</div>
    ${bodyText(r)}${attaches(r,entry,c)}
   </div>`).join('')}
  </details>`
 }).join('');
 return '<div class="card-rules">'+parts+(rows.some(r=>r.id)?'<div class="rule-source">中文说明供查阅，计算时请以已启用的规则和武器拆解为准。</div>':'')+'</div>'
}
