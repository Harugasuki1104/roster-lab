// Cross-checks for missing per-unit limits in the bundled 1.6.3 structured slots.
// Values count physical items, not attacks or profile rows. Keep these outside the
// user's roster, and do not override later community revisions or custom kits.
const verified={
 'space-marines/Sword-Brethren-Squad':[[0,'handflamer',4,2],[0,'thunderhammer',4],[0,'twinlightningclaws',4],[0,'plasmapistol',4]],
 'space-marines/Indomitor-Kill-Team':[[0,'deathwatchheavybolter',5],[2,'multimelta']],
 'space-marines/Fortis-Kill-Team':[[2,'plasmapistol']],
 'space-marines/Deathwatch-Veterans':[[1,'blackshieldblades']],
 'imperial-agents/Deathwatch-Kill-Team':[[1,'blackshieldblades']],
 'space-marines/Damned-Legionnaires':[[1,'heavyflamer']],
 'adepta-sororitas/Celestian-Insidiants':[[1,'virgeofadmonition']],
 'astra-militarum/Cadian-Recon-Squad':[[1,'autostubber']],
 'drukhari/Hand-of-the-Archon':[[1,'stingerpistol'],[1,'shardcarbine'],[1,'painsculptors'],[1,'razorflail']],
 'leagues-of-votann/Hernkyn-Yaegirs':[[1,'magnacoilrifle'],[1,'apmlauncher']],
 'necrons/Canoptek-Tomb-Crawlers':[[0,'transdimensionalisolator']],
 'orks/Breaka-Boyz':[[0,'knucklebustas'],[0,'tankhammer']],
 'orks/Kommandos':[[0,'burna'],[0,'rokkitlauncha'],[0,'breacharam']],
 'world-eaters/Goremongers':[[1,'bloodharpoon'],[1,'autopistol+autopistol']],
 'imperial-agents/Imperial-Navy-Breachers':[[[1,2,3],'navislasvolley|meltagun|plasmagun'],[[1,2,3],'demolitioncharge'],[[1,2,3],'powerweapon'],[[1,2,3],'chainfist'],[[1,2,3],'endurantshield']]
};
export function reviewedKit(c,source){
 const rows=verified[c.id];
 if(!rows||!/^40kdc-data 1\.6\.[23]$/.test(c.source)||!source.rules?.length)return source;
 const budgets=[...(source.budgets||[])];
 for(const [who,text,per,max=1]of rows){
  const roles=Array.isArray(who)?who:[who],items=text.split('|').map(s=>s.split('+'));
  if(!roles.every(k=>source.rules.some(r=>r.who===k&&r.give.some(xs=>xs.some(x=>items.some(g=>g.includes(x)))))))continue;
  if(budgets.some(b=>b.items.some(g=>items.some(xs=>xs.join()===g.join()))))continue;
  const steps=per?Array.from({length:Math.floor(c.composition.reduce((n,r)=>n+r.max,0)/per)},(_,j)=>[per*(j+1),max*(j+1)]):[[0,max]];
  budgets.push({who:roles[0],...(roles.length>1?{roles}:{}),items,steps})
 }
 return {...source,budgets}
}
export function inBudget(b,role){
 // "model: null" from a loadout limit means the allowance is shared across
 // carriers, even when this kit has no separate squad-wide equipment slot.
 return b.roles?b.roles.includes(role):b.who===-1||role===b.who
}
export function allowance(b,n){
 let cap=0,each=0;
 for(const [lower,limit,per]of b.steps)if(n>=lower){cap=limit;each=per||0}
 return {cap,each}
}
