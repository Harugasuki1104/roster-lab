// Marginals for a full declared volley. Unlike wounds lost, these process
// counters do not stop at a wipe. Use the visible initial save layer per phase.
// Bits 1,2,4,8 are the same once-per-activation resources as the matrix.
function push(map,k,p){
 if(p)map.set(k,(map.get(k)||0)+p)
}
function marginal(bag){
 const a=[];
 for(const [k,p] of bag){
  const n=Math.floor(k/16);a[n]=(a[n]||0)+p
 }
 return Array.from({length:a.length},(_,i)=>a[i]||0)
}
function join(bag,step){
 const next=new Map(),cache=new Map();
 for(const [key,p]of bag){
  const mask=key%16;
  if(!cache.has(mask))cache.set(mask,step(mask));
  for(const [k,q]of cache.get(mask))push(next,key-mask+k,p*q)
 }
 return next
}
function hitPool(engine,w,mask){
 const {rolling,dice}=engine,counts=new Map(w.a),max=w.a.at(-1)[0];
 const one=new Map(),out=new Map();
 let prior=new Map([[mask,1]]);
 if(counts.has(0))push(out,mask,counts.get(0));
 for(let i=1;i<=max;i++){
  prior=join(prior,m=>{
   if(one.has(m))return one.get(m);
   const a=new Map();
   const hits=w.ht?rolling(w.ht,w.snap?7:w.critHit||6,w.h1,w.hfull,1,m,w.cmd,w.hFaces):[[1,m,1]];
   for(const [hit,end,p]of hits){
    const n=+(hit>0)+(hit===2?w.sust:0);
    if(hit===2&&w.sustDice)for(const [extra,q]of dice(w.sustDice))push(a,(n+extra)*16+end,p*q);
    else push(a,n*16+end,p)
   }
   one.set(m,a);return a
  });
  if(counts.has(i))for(const [k,q]of prior)push(out,k,q*counts.get(i))
 }
 return out
}
function woundPool(engine,w,m){
 const out=new Map();
 for(const [end,n,d,p] of engine.pool(w,m))push(out,16*(n+d)+end,p);
 return out
}
function savePool(engine,w,pass,m){
 const eligible=!!(m&8)&&pass<7,chance=(7-pass)/6;
 const normals=new Map(),out=new Map();
 for(const [end,n,,p]of engine.pool(w,m&7))push(normals,n*16+end,p);
 for(const [key,p]of normals){
  const n=Math.floor(key/16),end=key%16;
  for(const [x,q]of engine.binomial(n,chance)){
   const k=16*x+end;
   if(!eligible||x===n)push(out,k+(m&8),p*q);
   else{push(out,k,p*q*(1-chance));push(out,k+16,p*q*chance)}
  }
 }
 return out
}
function combine(engine,a,b){
 const pairs=v=>v.map((p,n)=>[n,p]).filter(x=>x[1]);
 const result=engine.convolve(pairs(a),pairs(b),Number.MAX_SAFE_INTEGER);
 const out=Array(result.at(-1)[0]+1).fill(0);
 for(const [n,p]of result)out[n]=p;
 return out
}
export function processDistributions(engine,a,t,o){
 const result={hits:[1],wounds:[1],saves:[1]},layers=[];
 for(const phase of o.phase==='both'?['shoot','fight']:[o.phase]){
  const melee=phase==='fight',snap=phase==='snap';
  const info=engine.hooks.phase(a,t,o,phase);
  const cmd=snap||info.attackBlock||!o.atkCP?0:o.cpChoice==='hit'?1:2;
  const once=(info.free&(snap?2:3))|(cmd?4:0);
  const saveCP=o.defCP&&!info.defenseBlock;
  let H=new Map([[once&5,1]]),W=new Map([[once,1]]),S=new Map([[once+(saveCP?8:0),1]]);
  const D=engine.defense(t,o,!!(o.precision&&t.bodyguard),phase);
  const env={melee,snap,alive:t.count,T:t.t,bg:true,healthy:true,lead:true};
  for(const base of a.weapons){
   if(!fires(engine,a,t,base,o,phase))continue;
   const w=engine.hooks.weapon(a,t,base,env,o);
   w.cmd=cmd;
   const v=w.precision?D.states[0].aim:D.states[0].regular;
   const pass=engine.bound(Math.min(v.sv+w.ap,v.iv),2,7);
   layers.push({phase,name:base.name,pass,leader:w.precision});
   H=join(H,m=>hitPool(engine,w,m));
   W=join(W,m=>woundPool(engine,w,m));
   S=join(S,m=>savePool(engine,w,pass,m))
  }
  for(const [name,bag]of [['hits',H],['wounds',W],['saves',S]])
   result[name]=combine(engine,result[name],marginal(bag))
 }
 return {...result,layers}
}
export function fires(engine,a,t,w,o,phase){
 return engine.availableFire(a,t,w,o,phase)
}
export function distributionStats(values,at){
 const n=Number(at);
 let mass=0,mean=0,below=0,above=0,peak=0,lo=null,hi=0;
 for(const [i,p]of values.entries()){
  if(!Number.isFinite(p)||p< -1e-9)throw Error('概率值超出范围，已停止展示');
  mass+=p;mean+=i*p;if(i<n)below+=p;if(i>n)above+=p;
  if(p>values[peak])peak=i;
  if(lo===null&&mass>=.1)lo=i;
  if(mass<.9)hi=i+1
 }
 if(Math.abs(mass-1)>1e-6)throw Error('分布总概率未通过检查，请减少攻击数量或简化修正');
 const eq=values[n]||0;
 return {mean,eq,lte:below+eq,gte:above+eq,peak,lo,hi}
}
