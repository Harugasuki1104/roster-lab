import {gearKeys,roleLabel} from './kit-fit.mjs';
import {compileWeapons} from './weapon.mjs';
import {setMeleeChoice} from './melee.mjs';

export function armament(db,q,m){
 const card=db.card.get(m.cardId),fit=q.fits.get(m),plan=fit?.plan||fit?.loose;
 const held=m.upgrades.map(x=>q.upgrades.held.get(x)).filter(Boolean);
 const enhancement=held.find(e=>e.granted.length);
 const ancient=held.some(e=>e.current&&e.ruleId==='wrath-of-the-rock|ancientweapons');
 if(!plan||!card)return {...compileWeapons(card,m),menus:[]};
 const names=plan.kit.roles.map((_,i)=>roleLabel(plan.kit,i));
 // Only the Champion is a CHARACTER on the Ravenwing Command Squad.
 const role=card.anchor==='Ravenwing-Command-Squad'?plan.kit.roles.findIndex(t=>/champion/i.test(t.name)):0;
 const bearer=Math.max(0,plan.slots.findIndex(s=>s.role===role));
 const ctx={plan,keys:gearKeys(db,m,plan.kit),names,bearer,enhancement,ancient};
 const built=compileWeapons(card,m,ctx);
 // The sheet and the calculator must see the same native extra attacks.
 if(ancient&&plan.owners.filter(i=>i>=0).length===1){
  for(const w of built.weapons)if(!w.r&&w.extraAttack){w.s+=2;w.ap++;w.ancient=true}
 }
 return {...built,enhancement,ancient,bearer:names[plan.slots[bearer]?.role]}
}
export function chooseMelee(db,q,m,slot,option,all=false){
 const {menus}=armament(db,q,m);
 setMeleeChoice(m,menus,slot,option,all)
}
