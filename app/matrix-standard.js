// Default rule hooks. Add special interactions in matrix-rules.js.
function closeGun(w){return !!(w.close||w.slot==='pistol'||/手枪|\bpistol\b/i.test(w.en||w.name))}
function mixedGuns(a,w){
 return w.r>0&&!a.vehicle&&!a.monster&&a.weapons.some(x=>x.r>0&&(x.carrier||'')===(w.carrier||'')&&closeGun(x)!==closeGun(w))
}
const hooks={
 select(w,a,t,o){if(w.stationaryOnly&&!o.station)return false;if(w.mapShot)return o.station&&o.marked&&o.phase!=='snap';return !mixedGuns(a,w)||closeGun(w)===!!o.usePistol},
 options({opt,C,me,sh,range,snap,o}){
  const attackers=army[o.dir],has=cond=>attackers.some(a=>a.weapons.some(w=>cond(w,a)));
  if(hooks.select===defaultSelect)opt(0,'usePistol','改用近距离武器','同一携带组的手枪等近距离武器和其他枪互斥，默认使用其他枪。',range&&has((w,a)=>mixedGuns(a,w)),true);
  opt(0,'charge','已冲锋','触发武器的骑枪及冲锋限定技能。',me,true);
  opt(0,'cover','目标有掩体','普通射击 BS 恶化 1。',sh,true);
  opt(0,'station','保持静止','触发重型和静止条件武器。',sh&&has(w=>w.heavy||w.mapShot||w.stationaryOnly));
  opt(0,'plasma','使用过载档','关闭则选标准档。',has(w=>(w.overcharge||w.alternate)&&(w.r?range:me)));
  opt(0,'precision','精准优先角色','精准攻击优先分给可见角色。',has(w=>w.precision&&(w.r?range:me))&&army[C?'B':'A'].some(t=>t.bodyguard),true);
 },
 phase(a,t,o,phase){return {free:a.free||0}},
 layer(m,t,o,phase,index){},
 before({a,t,o,phase,mortal,mine}){},
 modify(z,a,t,base,env,o){}
};
const defaultSelect=hooks.select;
function basicWeapon(a,t,base,env,o){
 const {melee,snap,alive,T,bg,healthy,lead}=env,val=!!(t.vehicle||t.monster);
 const profile=val&&base.hunter?{...base.hunter,n:base.n,carrier:base.carrier}:base;
 const w={...profile,...(val?profile.vsHeavy:profile.vsLight),...(t.psyker?profile.vsPsyker:{}),...(t.infantry?profile.vsInfantry:{})};
 w.damageOnce=!!(base.damageOnce&&val&&!melee&&typeof w.d==='string'&&!w.damageReroll);
 const z={hit:0,wound:0,skill:(val&&w.vsVehicleBS)||w.bs,s:val&&w.vsVehicleS||w.s,ap:w.ap,extra:0,
  dBonus:0,dr:melee?t.meleeDR||0:t.rangeDR||0,ignores:w.ignoreCover||w.psychic,ignoreHit:w.psychic,
  hitOnes:!!w.h1,woundOnes:!!w.w1,hfull:!!w.hfull,wfull:w.tl||w.wfull,critHit:w.critHit||6,crit:w.crit||6,lethal:w.lethal||val&&w.lethalVehicle,
  dev:w.dev||!val&&w.devNonVehicle,sust:(w.sust||0)+(!val?w.sustNonVehicle||0:0)+(val&&o.charge&&melee?w.sustChargeVehicle||0:0),notes:[]};
 if(w.deck)z.notes.push('火力平台 · 载具射击');
 if(w.grantedBy)z.notes.push('强化武器');
 if(w.extraAttack)z.notes.push('额外攻击');
 if(w.ancient)z.notes.push('远古神兵');
 if(val&&base.hunter)z.notes.push('猎手档');
 if(w.damageOnce)z.notes.push('本次射击共享一次低伤害重掷');
 if(w.lance&&o.charge&&melee){z.wound++;z.notes.push('骑枪')}
 if(w.heavy&&o.station&&!melee)z.hit++;
 if(val)z.wound+=w.vehicleWound||0;
 if(w.hitHealthy&&healthy)z.hit+=w.hitHealthy;
 hooks.modify?.(z,a,t,base,env,o);
 const cv=!melee&&o.cover&&!z.ignores;
 let mod=bound(z.hit,-1,1);if(z.ignoreHit)mod=Math.max(0,mod);
 w.ht=w.torrent?0:snap?6:bound(z.skill+ +!!cv-mod);
 w.crit=Math.min(z.crit,...Object.entries(w.anti||{}).filter(([k])=>t[k]).map(x=>x[1]));
 w.wt=Math.min(w.crit,bound(tn(z.s,T)-bound(z.wound,-1,1)));
 Object.assign(w,{snap,h1:!snap&&z.hitOnes,hfull:!snap&&z.hfull,w1:z.woundOnes,tl:z.wfull,dev:!!z.dev,lethal:!!z.lethal,critHit:z.critHit,
  precision:!!(w.precision&&o.precision&&lead&&t.bodyguard),sust:z.sust,ap:Math.max(0,z.ap),s:z.s,reduction:z.dr,
  bonus:z.dBonus+(!melee&&w.melta&&o.dist<=w.r/2?w.melta:0)});
 const bonus=(melee?w.cleave||0:w.blast||0)*Math.floor(alive/5)+(!melee&&o.dist<=w.r/2?w.rf||0:0);
 w.a=dice(w.a,w.n,bonus*w.n+z.extra);
 if(!melee&&w.rfDice&&o.dist<=w.r/2)w.a=convolve(w.a,dice(w.rfDice,w.n));
 if(w.sustDice&&!snap)z.notes.push('连击 '+w.sustDice);
 w.notes=[...z.notes,w.ht&&cv&&!snap&&'掩体',w.h1&&'重掷命中 1',w.w1&&'重掷造伤 1',w.tl&&'重掷造伤',w.hfull&&'重掷命中',w.dev&&'毁灭伤害',w.lethal&&!snap&&'致命一击',w.sust&&!snap&&'连击 '+w.sust,w.precision&&'优先角色',w.reduction&&'减伤 '+w.reduction].filter(Boolean);
 return w
}



