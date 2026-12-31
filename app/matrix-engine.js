'use strict';
const units=Object.fromEntries([...army.A,...army.B].map(x=>[x.id,x]));
const leaders=Object.fromEntries(Object.values(units).map(u=>[u.id,u.leader||'角色']));
const sum=arr=>arr.reduce((t,a)=>t+a,0),bound=(x,l=2,h=6)=>Math.min(h,Math.max(l,x));
const tn=(s,t)=>s>=t*2?2:s>t?3:s===t?4:2*s<=t?6:5;
for(const x of Object.values(units)){
 x.hp=sum(x.models.map(g=>g[0]*g[1]));x.count=sum(x.models.map(g=>g[0]));x.long=x.long||x.name||x.short;
}
const coeffs=new Map(), binCache=new Map(), poolsCache=new Map();
function binomial(n,p){
 if(p===0)return [[0,1]];if(p===1)return [[n,1]];
 const key=n+';'+p;if(binCache.has(key))return binCache.get(key);
 const out=[];let c=1;
 for(let i=0;i<=n;i++){out.push([i,c*p**i*(1-p)**(n-i)]);c*= (n-i)/(i+1)}
 binCache.set(key,out);return out
}
function convolve(a,b,cap=999){
 const arr=[];
 for(const [x,p] of a)for(const [y,q] of b){const k=Math.min(x+y,cap);arr[k]=(arr[k]||0)+p*q}
 return Array.from(arr.entries()).filter(p=>p[1]>0)
}
function dice(expr,n=1,plus=0,rr=false){
 if(typeof expr==='number')return [[expr*n+plus,1]];
 const [,count,faces,fix]=expr.match(/^(\d*)D(\d+)(?:\+(\d+))?$/),f=+faces;
 let out=[[plus+(+fix||0)*n,1]];const row=Array.from({length:f},(_,i)=>[i+1,(rr?((i+1<(f+1)/2?0:1)+Math.floor(f/2)/f):1)/f]);
 for(let j=0;j<(+count||1)*n;j++)out=convolve(out,row);
 return out
}
function rolling(min,crit,ones,full,flag,mask,cmd,faces=0){
 const key=[min,crit,+!!ones,+!!full,flag,mask,cmd,faces].join('/');
 if(coeffs.has(key))return coeffs.get(key);
 const a=[];const val=i=>i>=crit?2:i>=min?1:0;
 const add=(v,m,w)=>{const k=v*8+m;a[k]=(a[k]||0)+w};
 for(let i=1;i<=6;i++){
  const v=val(i),chosen=faces===i||faces===7&&v!==2;
  const free=chosen||!v&&(full||ones&&i===1),spend=free||v?0:(mask&flag)||(cmd===flag?(mask&4):0);
  if(free||spend)for(let j=1;j<=6;j++)add(val(j),spend?mask^spend:mask,1/36);
  else add(v,mask,1/6)
 }
 const a1=[];a.forEach((q,k)=>a1.push([k>>3,k&7,q]));coeffs.set(key,a1);return a1
}
function single(w,m){
 const out=new Map();
 function step(n,mask,normal,mortal,p){
  if(!n){const k=mortal*8192+normal*8+mask;out.set(k,(out.get(k)||0)+p);return}
  for(const [v,end,q] of rolling(w.wt,w.crit,w.w1,w.tl,2,mask,w.cmd,w.wFaces)){
   const dev=v===2&&w.dev;
   step(n-1,end,normal+ +(!!v&&!dev),mortal+ +!!dev,p*q)
  }
 }
 for(const [v,end,p] of w.ht?rolling(w.ht,w.snap?7:w.critHit||6,w.h1,w.hfull,1,m,w.cmd,w.hFaces):[[1,m,1]]){
  const l=+(v===2&&!!w.lethal),n=+(v>0)+(v===2?w.sust:0)-l;
  if(v===2&&w.sustDice)for(const [extra,q] of dice(w.sustDice))step(n+extra,end,l,0,p*q);
  else step(n,end,l,0,p)
 }
 return Array.from(out.entries())
}
// Joint distribution of ordinary wounds, devastating hits, and unspent unit rerolls.
function pool(w,mask){
 const k=JSON.stringify([w.a,w.ht,w.wt,w.crit,!!w.h1,!!w.w1,!!w.tl,!!w.dev,w.sust,w.sustDice,!!w.lethal,!!w.snap,w.cmd,w.critHit,w.hfull,mask,w.hFaces,w.wFaces]);
 if(poolsCache.has(k))return poolsCache.get(k);
 const one=[0,1,2,3,4,5,6,7].map(m=>single(w,m)),counts=new Map(w.a),max=w.a.at(-1)[0];
 let v=new Map([[mask,1]]);const out=new Map();if(counts.has(0))out.set(mask,counts.get(0));if(max*(1+w.sust+(w.sustDice?dice(w.sustDice).at(-1)[0]:0))>1023)throw Error("超出单武器池上限");
 for(let i=1;i<=max;i++){
  const b=new Map();
  for(const [s,p] of v)for(const [j,q] of one[s&7]){
    const z=s-(s&7)+j;b.set(z,(b.get(z)||0)+p*q)
  }
  v=b;
  if(counts.has(i))for(const [j,q] of v)out.set(j,(out.get(j)||0)+q*counts.get(i))
 }
 const a=Array.from(out,([k,p])=>[k&7,(k>>3)&1023,Math.floor(k/8192),p]);
 if(poolsCache.size>4000)poolsCache.clear();poolsCache.set(k,a);return a
}
function defense(t,o,precise,phase){
 const layers=[];
 for(const [n,h,sv,iv,fn,mfn,pfn,dr] of t.models)for(let i=0;i<n;i++){
  const char=!!t.bodyguard&&layers.length===t.bodyguard;
  let layer={h,sv,iv:iv||7,fn,mfn,pfn,dr,char};
  hooks.layer?.(layer,t,o,phase,layers.length);
  layers.push(layer)
 }
 const ch=t.bodyguard?layers.at(-1).h:0,bg=t.hp-ch;
 const states=[],cw=precise?ch:0;
 for(let g=0;g<=t.hp-cw;g++)for(let c=0;c<=cw;c++){
  let lost=0;const i=states.length;const b=precise?g:Math.min(bg,g),l=precise?c:Math.max(0,g-bg);
  let regular,aim;
  for(const layer of layers){
   let used=layer.char?l:b-lost;
   if(used>=layer.h){if(!layer.char)lost+=layer.h;continue}
   let entry={...layer,left:layer.h-Math.max(0,used),inc:precise&&!layer.char?cw+1:1};
   if(!regular)regular=entry;if(layer.char)aim=entry;
   if(!layer.char)lost+=layer.h
  }
  const dead=layers.reduce((a,z,j)=>a+ +(z.char?l===ch:b>=sum(layers.slice(0,j+1).map(r=>r.h))),0);
  states.push({i,loss:g+c,dead,guard:b===bg,leader:!!ch&&l===ch,regular,aim:aim||regular})
 }
 return {states,layers,size:states.length,full:states.length-1,bg,ch}
}
function vec(n){return new Float64Array(n)}
function add(a,b,w=1){for(let i=0;i<a.length;i++)a[i]+=b[i]*w;return a}
function stats(arr,D,t,detail=false){
 let dmg=0,kills=0,guard=0,leader=0,mass=0;const hit=detail?vec(t.hp+1):null,dead=detail?vec(t.count+1):null;
 for(const s of D.states){let p=arr[s.i];mass+=p;dmg+=s.loss*p;kills+=s.dead*p;if(s.guard)guard+=p;if(s.leader)leader+=p;if(hit){hit[s.loss]+=p;dead[s.dead]+=p}}
 return {dmg,kills,wipe:arr[D.full],leader,guard,hit,dead,mass}
}
function transition(D,w,mode,failMax=7){
 // A normal damage packet is capped at the remaining wounds of one model.
 const mw=mode==='dev'||mode==='mw';
 let rolls=mode==='mw'?[[1,1]]:dice(w.d,1,w.bonus,w.damageReroll);
 if(mode!=='mw'&&w.addDice)rolls=convolve(rolls,dice(w.addDice));
 // Only an actual damage roll below its mean consumes the shared reroll.
 // Split at the raw roll, before damage reduction, FNP or model truncation.
 const threshold=w.damageOnce?(rolls[0][0]+rolls.at(-1)[0])/2:0;
 const lowMass=threshold?sum(rolls.filter(([raw])=>raw<threshold).map(([,p])=>p)):0;
 const steps=D.states.map(s=>{
   const v=w.precision?s.aim:s.regular;
   if(!v)return null;
   let pass=bound(Math.min(v.sv+w.ap,v.iv),2,7);
   if(mode==='high'&&pass!==failMax)return null;
   if(mode==='face'&&pass<=failMax)return null;
   let fn=Math.min(v.fn||7,mw?v.mfn||7:7,w.psychic?v.pfn||7:7);
   const p=mode==='normal'?(pass-1)/6:1;let values=[];
   if(p<1)values[s.i]=1-p;
   for(const [raw,dp] of rolls)for(const [n,j] of binomial(mode==='mw'?1:Math.max(1,raw-v.dr-w.reduction),(fn-1)/6)){
    const end=s.i+Math.min(n,v.left)*v.inc,prob=dp*j*p;
    // The upper half has an unused damage reroll. Both death states merge.
    const same=s.damageReady&&end===D.full+D.stride?D.full:end;
    if(!s.damageReady||!lowMass||raw>=threshold)values[same]=(values[same]||0)+prob;
    if(s.damageReady&&lowMass){
      const spent=end-D.stride;
      values[spent]=(values[spent]||0)+prob*lowMass
    }
   }
   const a=[];values.forEach((p,i)=>a.push(i,p));return a
 });
 return function(v){
   const b=vec(D.size);
   for(let i=0;i<D.size;i++)if(v[i]){
    const u=steps[i];if(!u){b[i]+=v[i];continue}
    for(let j=0;j<u.length;j+=2)b[u[j]]+=v[i]*u[j+1]
   }
   return b
 }
}
// Three or more distinct saves. After face f, row n describes n independent
// original dice conditioned to be <= f. Insert k occurrences of f at the end
// with binomial(n, 1/f) weights. Channels: CP spent/unavailable, CP unspent,
// and a spent CP whose replacement die is still uniformly above face f.
function mixedNormals(D,w,start,N,canRR,save){
 const size=D.size,blank=()=>Array.from({length:N+1},()=>[vec(size),vec(size),vec(size)]);
 let prev=blank();
 for(let f=1;f<=6;f++){
  const next=blank(),step=transition(D,w,'face',f);
  next[0][+canRR]=start;
  const eligible=vec(size),keep=vec(size);
  if(canRR)for(const state of D.states){
   const v=w.precision?state.aim:state.regular,pass=v?save(v):7;
   (pass<7&&pass>f?eligible:keep)[state.i]=start[state.i]
  }
  const weights=Array.from({length:N+1},(_,n)=>binomial(n,1/f));
  for(let m=0;m<=(f===1?0:N);m++){
   let spent,free,pending;
   if(!m){
    // When all dice are f, a first failure rerolls before allocation.
    // A new result <= f still fails on the original layer. A higher result
    // is inserted at a later face, after the other n-1 original dice.
    spent=canRR?step(add(vec(size),eligible,f/6)):step(start);
    free=step(keep);pending=add(vec(size),eligible,(6-f)/6)
   }else{
    const [oldSpent,oldFree,oldPending]=prev[m];
    spent=add(oldSpent.slice(),step(oldPending),1/(7-f));
    free=oldFree;pending=add(vec(size),oldPending,(6-f)/(7-f))
   }
   for(let k=m?0:1;k<=N-m;k++){
    const n=m+k,p=f===1?1:weights[n][k][1],row=next[n];
    add(row[0],spent,p);add(row[1],free,p);add(row[2],pending,p);
    if(n!==N){spent=step(spent);free=step(free);pending=step(pending)}
   }
  }
  prev=next
 }
 return prev.map(([spent,free])=>[spent,free])
}
// Resolve normal saves in ascending order. The command reroll changes one die
// before allocating any damage. Bit 8 represents an unspent defensive CP.
function sortedNormals(D,w,start,N,canRR){
 const save=v=>bound(Math.min(v.sv+w.ap,v.iv),2,7);
 const cut=[...new Set(D.layers.map(save))].sort((a,b)=>a-b);
 const low=cut[0],high=cut.at(-1),p=(low-1)/6,q=(high-low)/6,r=(7-high)/6;
 const res=Array.from({length:N+1},()=>[vec(D.size),vec(D.size)]);
 const hit=transition(D,w,'low'),middle=transition(D,w,'high',high);
 if(cut.length>2)return mixedNormals(D,w,start,N,canRR,save);
 // A uniform save profile needs no decomposition by failed face.
 if(low===high){
   const one=transition(D,w,'normal');
   if(!canRR||low===7){
    for(let j=0;j<=N;j++){res[j][+canRR]=start;start=one(start)}
   }else{
    res[0][1]=start;
    for(let n=1;n<=N;n++){
     // First ordinary failure among n trials is replaced. No failure retains the CP.
     res[n][0]=one(add(res[n-1][0].slice(),res[n-1][1],p));
     add(res[n][1],res[n-1][1],1-p);
    }
   }
   return res
 }
 const groups=new Map();
 for(const st of D.states)if(start[st.i]){
  const v=w.precision?st.aim:st.regular;
  const key=canRR&&v?save(v):7;
  if(!groups.has(key))groups.set(key,vec(D.size));
  groups.get(key)[st.i]=start[st.i]
 }
 // k failures for both armour groups; j failures for the worse save only.
 for(const [first,initial] of groups){
  const admit=canRR&&first<7;
  let L=initial;
  const basis=[];
  for(let k=0;k<=N;k++){
   basis[k]=[L];
   for(let j=1;j<=N-k;j++)basis[k].push(middle(basis[k][j-1]));
   L=hit(L)
  }
  for(let n=0;n<=N;n++)for(const [k,pk] of binomial(n,p))for(const [j,pj] of binomial(n-k,Math.min(1,q/(1-p)))){
   const mass=pk*pj;
   if(!admit||!(k>0||j>0&&first===high)){add(res[n][+canRR],basis[k][j],mass);continue}
   const a=k>0?k-1:0,b=k>0?j:j-1;
   add(res[n][0],basis[a+1][b],mass*p);
   add(res[n][0],basis[a][b+1],mass*q);
   if(r)add(res[n][0],basis[a][b],mass*r)
  }
 }
 return res
}
function multiple(enter,D,w){
 const exit=Array.from({length:16},()=>vec(D.size));
 const stepDev=w.dev?transition(D,w,'dev'):null;
 for(let m=0;m<16;m++){
  const start=enter[m].slice();exit[m][D.full]+=start[D.full];start[D.full]=0;if(!start.some(x=>x>0))continue;
  const prob=pool(w,m&7);let max=0;for(const a of prob)max=Math.max(max,a[1]);
  const normals=sortedNormals(D,w,start,max,!!(m&8)),acc=Array.from({length:16},()=>[]);
  for(const [end,n,d,p] of prob)for(let keep=0;keep<=+(!!(m&8));keep++){
    const a=acc[end+8*keep];if(!a[d])a[d]=vec(D.size);add(a[d],normals[n][keep],p)
  }
  for(let z=0;z<16;z++)if(acc[z].length){
   const a=acc[z];let v=a.at(-1);
   for(let j=a.length-2;j>=0;j--){v=stepDev(v);if(a[j])add(v,a[j])}
   add(exit[z],v)
  }
 }
 return exit
}


const defaults={dir:'A',metric:'avg',phase:'fight',dist:9,charge:true,plasma:true,atkCP:false,defCP:false,cpChoice:'wound',...army.defaults};
function availableFire(a,t,w,o,phase){
 const melee=phase==='fight';
 return w.n>0&&(!w.deck||phase==='shoot')&&(w.r===0)===melee&&(melee||(w.mapShot||w.r>=o.dist)&&(phase!=='snap'||o.dist<=24))&&
  (!w.overcharge||o.plasma)&&(!w.alternate||!o.plasma)&&(!hooks.select||hooks.select(w,a,t,o,phase))
}
function calculate(a,t,o,detail=false){
 const precise=!!(t.bodyguard&&o.precision&&a.weapons.some(w=>w.precision));
 let D=defense(t,o,precise,o.phase==='both'?'shoot':o.phase);
 const len=D.size,totals=[],cpLog=[],isC=a.side==='A',real=isC&&!a.sister;
 let current=vec(len);current[0]=1;let contact=false;
 const note=(name,before,after,kind,info='',wp=null)=>{
  contact=true;if(!detail)return;
  const b=stats(before,D,t),r=stats(after,D,t);
  totals.push({name,dmg:r.dmg-b.dmg,kills:r.kills-b.kills,wipe:r.wipe-b.wipe,kind,info,wp})
 };
 function mortal(name,masses,info,category){
  const step=transition(D,{},'mw'),out=vec(len);let pos=current,i=0;
  for(const [n,p] of masses){
    while(i<n){pos=step(pos);i++}add(out,pos,p)
  }
  note(name,current,out,category,info);current=out
 }
 function mine(type,kind){
  mortal(type,[[0,1/6],...dice('D3',(t.vehicle||t.monster)?2:1).map(([i,p])=>[i,p*5/6])],'2+ 造成 '+((t.vehicle||t.monster)?'2D3':'D3')+' 致命伤',kind)
 }
 function attack(melee,snap=false){
  const kind=melee?'近战':snap?'警戒':'射击',dist=o.dist;
  const phase=melee?'fight':snap?'snap':'shoot';
  const set=a.weapons.filter(w=>availableFire(a,t,w,o,phase));
  if(!set.length)return;
  // Keep the damage resource separate from hit/wound/CP mask bits. The
  // expanded state is shared by all weapons firing in this activation only.
  const track=!melee&&(t.vehicle||t.monster)&&set.some(w=>w.damageOnce&&typeof w.d==='string'&&!w.damageReroll);
  const active=track?{...D,size:len*2,stride:len,states:[...D.states,...D.states.map(s=>({...s,i:s.i+len,damageReady:true}))]}:D;
  const phaseInfo=hooks.phase?.(a,t,o,phase)||{};
  const cmd=snap||phaseInfo.attackBlock||!o.atkCP?0:o.cpChoice==='hit'?1:2;
  const saving=o.defCP&&!phaseInfo.defenseBlock;
  const once=((phaseInfo.free||0)&(snap?2:3))|(cmd?4:0)|(saving?8:0);
  const record={kind,attack:cmd,defense:saving,blockA:snap?'警戒已用计谋':phaseInfo.attackBlock,blockD:phaseInfo.defenseBlock,rateA:0,rateD:0};
  const groups=new Map();
  for(const st of D.states)if(current[st.i]>0&&st.i!==D.full){
    const alive=t.count-st.dead,bg=!t.bodyguard||!st.guard,lead=!st.leader;
    const T=(!bg&&t.leaderT)?t.leaderT:t.t,healthy=t.count===1?(t.hp-st.loss)*2>=t.hp:alive*2>=t.count;
    const key=[Math.floor(alive/5),bg,lead,T,healthy].join();
    if(!groups.has(key)){
     const cash=Array.from({length:16},()=>vec(active.size));
     groups.set(key,{cash,env:{melee,snap,alive,T,bg,healthy,lead}})
    }
    groups.get(key).cash[once][st.i+(track?len:0)]=current[st.i]
  }
  const done=current[D.full];
  for(const base of set){
   let after=vec(len);after[D.full]=done;
   const variants=new Map();
   for(const g of groups.values()){
    const w=(hooks.weapon||basicWeapon)(a,t,base,g.env,o);w.cmd=cmd;
    if(detail){
     const key=[w.ht,w.wt,w.a[0][0],w.ap,w.notes.join()].join();
     if(!variants.has(key))variants.set(key,{w,mass:0});
     variants.get(key).mass+=sum(g.cash.map(sum))
    }
    g.cash=multiple(g.cash,active,w);
    for(const b of g.cash){
      add(after,b);
      if(track)add(after,b.subarray(len))
    }
   }
   const vs=Array.from(variants.values()).sort((a,b)=>b.mass-a.mass);
   const wp=vs[0]?.w;
   note(base.name,current,after,kind,wp?wp.notes.join(' · ')+(vs.length>1?' · 按存活情况分支':''):'',wp);
   current=after
  }
  if(detail&&(o.atkCP||o.defCP)){
   for(const g of groups.values())g.cash.forEach((v,m)=>{if(cmd&&!(m&4))record.rateA+=sum(v);if(saving&&!(m&8))record.rateD+=sum(v)});
   cpLog.push(record)
  }
 }
 const shot=['shoot','both'].includes(o.phase),fight=['fight','both'].includes(o.phase);
 if(shot){
  hooks.before?.({a,t,o,phase:'shoot',mortal,mine});
  attack(false)
 }
 if(o.phase==='snap')attack(false,true);
 if(fight){
  if(shot)D=defense(t,o,precise,'fight');
  hooks.before?.({a,t,o,phase:'fight',mortal,mine});
  attack(true)
 }
 const res=stats(current,D,t,detail);return {...res,contact,totals,cpLog,profile:detail?D.layers:null}
}


