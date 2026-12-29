import {extraProfiles as common} from './registry.mjs';
import {gearTitle} from './labels-zh.mjs';
// A token can grant a weapon or alter its own bearer's defence. It is never a model.
export function supportTurret(c){
 if(c?.faction!=='tau-empire'||!c.abilities?.includes('DS8 Support Turret'))return;
 return c.weapons.find(w=>w.name.toLowerCase()==='support turret')
}
export function grantProfile(c,k){
 if(c?.faction!=='tau-empire')return;
 if(['gundrone','missiledrone'].includes(k))return common[k];
 const find=k==='mv15gundrone'?'twin pulse blaster':k==='recondrone'?'drone burst cannon':'';
 if(find)return c.weapons.find(w=>w.name.toLowerCase()===find)
}
export function equipmentNote(c,k){
 if(c?.faction==='tau-empire'){
  if(k==='supportturret'&&supportTurret(c))return '仅在保持静止后生效';
  if(k==='guardiandrone')return '遭受远程攻击时，敌方造伤 −1';
  if(k==='shielddrone')return '携带者 W +1';
 }
 if(c?.anchor==='Vanguard-Veteran-Squad-With-Jump-Packs'&&k==='combatshield')return '携带者 5+ 特保';
 return ''
}
const effectKeys=new Map(['combatshield','shielddrone','gundrone','missiledrone','guardiandrone','recondrone','mv15gundrone']
 .map(k=>[gearTitle(k).toLowerCase().replace(/\s/g,''),k]));
export function equipmentKey(name){
 const k=String(name??'').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
 return effectKeys.get(k)||(k==='守护无人机'?'guardiandrone':k)
}
export function effectsOnModel(c,plan,bin,n){
 if(!plan||!(c.faction==='tau-empire'||c.anchor==='Vanguard-Veteran-Squad-With-Jump-Packs'))return;
 const byModel=plan.vs.filter((v,j)=>plan.owners[j]===bin);
 if(byModel.length!==n)return;
 return byModel.map(v=>[c.faction==='tau-empire'?v.owned.shielddrone||0:0,
  c.anchor==='Vanguard-Veteran-Squad-With-Jump-Packs'&&v.owned.combatshield?5:0])
}
