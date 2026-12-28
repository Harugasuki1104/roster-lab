'use strict';
const {readFileSync}=require('fs'),path=require('path'),assert=require('node:assert/strict');
const read=name=>readFileSync(path.join(__dirname,'app','matrix-'+name+'.js'),'utf8');
const model=(n,h,s)=>[n,h,s,0,0,0,0,0];
const weapon={name:'test',n:1,r:0,a:1,bs:4,s:4,ap:0,d:1};
const army={A:[{id:'a',t:4,models:[model(1,4,4)],weapons:[weapon]}],B:[{id:'b',t:4,models:[model(1,8,4)],weapons:[]}]};
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-9,a+' != '+b);
eval(read('standard')+'\n'+read('engine')+'\n('+tests.toString()+')()');
function tests(){
 const run=(o={},w=[weapon],t=units.b,a=units.a)=>calculate({...a,weapons:w},t,{...defaults,...o},true);
 const att={atkCP:true},def={defCP:true},both={...att,...def};
 close(run().dmg,1/8);close(run(att).dmg,3/16);close(run({...att,cpChoice:'hit'}).dmg,3/16);
 close(run(def).dmg,1/16);close(run(both).dmg,3/32);
 close(run(def).cpLog[0].rateD,1/8);
 close(run({...att,cpChoice:'hit'}).cpLog[0].rateA,.5);
 close(run(att,[{...weapon,tl:true}]).cpLog[0].rateA,0);
 close(run(att,[{...weapon,tl:true}]).dmg,3/16);
 close(run(def,[{...weapon,ap:4}]).cpLog[0].rateD,0);
 close(run(def,[{...weapon,dev:true,crit:4}]).dmg,1/4);
 const two=[weapon,weapon];
 close(run(def,two).dmg,.25-.5*(1-(1-1/8)**2));
 close(run(att,two).dmg,.25+.25*(1-(1-1/4)**2));
 close(run(att,two,units.b,{...units.a,free:2}).dmg,.25+.25*.5);
 close(run(att,two,units.b,{...units.a,free:2}).cpLog[0].rateA,1/16);
 for(const o of [{},att,def,both])close(run(o,[{...weapon,a:2}]).dmg,run(o,two).dmg);
 close(run({...both,phase:'both'},[weapon,{...weapon,r:12}]).dmg,2*3/32);
 const w={...weapon,r:24};close(run({...att,phase:'snap'},[w]).dmg,1/24);
 hooks.phase=()=>({attackBlock:'off',defenseBlock:'off'});close(run(both).dmg,1/8);
 hooks.phase=()=>({});
 // Compare sorted mixed saves against a separate exhaustive enumeration of two dice and a new face.
 for(const [s1,s2] of [[3,5],[5,3],[3,7],[7,3],[4,4]])for(const cp of [false,true]){
  const t={models:[model(1,1,s1),model(1,1,s2)],bodyguard:1,hp:2,count:2,t:4};
  const D=defense(t,{},false,'fight'),start=vec(3);start[0]=1;
  const actual=sortedNormals(D,{ap:0,d:1,bonus:0,reduction:0},start,2,cp)[2];
  const expected=[vec(3),vec(3)];
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=6;c++){
   const rolls=[a,b].sort();const reroll=cp&&s1<=6&&rolls[0]<s1;
   if(reroll){rolls[0]=c;rolls.sort()}
   let loss=0;
   for(const face of rolls)if(face<(loss?s2:s1))loss++;
   expected[+(cp&&!reroll)][loss]+=1/216
  }
  actual.forEach((v,k)=>v.forEach((x,i)=>close(x,expected[k][i])))
 }
 console.log('PASS: hit, wound, save, mixed armour, CP eligibility, free rerolls, shared budgets and phase reset');
}


