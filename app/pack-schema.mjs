// Data-only JSON. The compact format is intended for hand-authored cards.
// The expanded format keeps separate points, multiple model profiles and exchange rules.
import {norm} from './catalog.mjs';
import {decode} from './library.mjs';
const str=(x,max=500)=>typeof x==='string'&&x.length>0&&x.length<=max;
const id=x=>str(x,64)&&!forbidden.has(x)&&/^[a-z][a-z0-9-]*$/.test(x);
const arr=(x,cap=200)=>Array.isArray(x)&&x.length<=cap;
const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
const words=x=>arr(x)&&x.every(t=>str(t,5000));
const nat=(x,max=100,min=0)=>Number.isInteger(x)&&x>=min&&x<=max;
const forbidden=new Set(['prototype','__proto__','constructor',...Object.getOwnPropertyNames(Object.prototype)]);
function ok(v,part){if(!v)throw Error('数据包格式有误 · '+part)}
function bounded(root){
 let n=0;
 function walk(x,d){
  ok(++n<=1200000&&d<32,'内容太多或嵌套过深');
  if(typeof x==='string')ok(x.length<=150000&&!/[<>\0]/.test(x),'文本含尖括号、空字符或长度超限');
  else if(typeof x==='number')ok(Number.isFinite(x)&&Math.abs(x)<1e16,'数值越界');
  else if(x&&typeof x==='object')for(const k of Object.keys(x)){
   ok(!forbidden.has(k)&&!/[<>\0]/.test(k)&&k.length<=500,'保留字段');
   walk(x[k],d+1)
  }
 }
 walk(root,0)
}
function compact(source){
 const points={version:source.version,date:source.date,factions:[]};
 const cards=[],kits={},links={},aliases={units:{},factions:{},weapons:{},auxiliary:[],combined:{}},presets=[];
 ok(arr(source.factions,100)&&source.factions.length,'factions');
 for(const f of source.factions){
  ok(id(f.id)&&str(f.name)&&arr(f.units,500)&&f.units.length,'阵营或单位为空');
  const mission='占领与坚守',d={id:f.id+'/det-practice',name:'基础编队',en:'Practice',dp:1,missions:[mission],unique:'',enhancements:[]};
  const fac={id:f.id,name:f.name,en:f.name,units:[],detachments:[d]};
  points.factions.push(fac);aliases.factions[f.name]=f.id;
  for(const u of f.units){
   ok(id(u.id)&&str(u.name,60)&&arr(u.weapons,40)&&u.weapons.length,'单位名称或武器');
   const key=f.id+'/'+u.id,n=u.count??1,high=u.max??n;
   ok(nat(n,50,1)&&nat(high,50,n)&&nat(u.points,99999)&&nat(u.extraCost??0,9999),'单位规模与费用');
   const costs=Array.from({length:high-n+1},(_,i)=>({from:1,n:n+i,points:u.points+i*(u.extraCost??0)}));
   const entry={id:key,name:u.name,en:u.name,section:'单位',sectionEn:'Units',costs,gear:[],leads:u.leads||[],supports:u.supports||[],legends:false};
   fac.units.push(entry);links[key]=key;
   const c={id:key,faction:f.id,anchor:u.id,name:u.name,source:source.title,url:'',legendary:false,
    profiles:[{name:u.name,M:(u.move??6)+'"',T:String(u.t),SV:u.sv+'+',W:String(u.w),LD:(u.ld??7)+'+',OC:String(u.oc??1)}],
    invulnerable:u.inv?[u.inv+'+']:[],invulnerableNotes:[],weapons:[],keywords:u.keywords||['INFANTRY'],factionKeywords:[f.name],
    core:u.core||[],rules:[],abilities:[],composition:[{name:u.name,min:n,max:high,profile:0}],compositionOptions:[],
    equipment:[],leads:entry.leads,options:[],wargearAbilities:[]};
   const rules=[];
   for(const w of u.weapons){
    ok(str(w.name,75)&&norm(w.name)&&nat(w.quantity??1,10,1)&&nat(w.cost??0,9999),'武器名或数量');
    const traits=w.traits||[];
    ok(words(traits),'traits');
    c.weapons.push({name:w.name,range:w.range?w.range+'"':'Melee',A:String(w.a),BS_WS:w.skill===0?'-':w.skill+'+',S:String(w.s),AP:String(w.ap??0),D:String(w.d),traits,name_traits:[w.name,...traits].join(' ')});
    if(w.replaces){
     const from=norm(w.replaces);
     ok(c.equipment.some(e=>norm(e.name)===from)&&nat(w.per??1,50,1),'换装须引用之前列出的基础武器');
     rules.push({i:rules.length,take:[from],give:[Array(w.quantity??1).fill(norm(w.name))],per:w.per??1,max:1});
     c.options.push('每 '+(w.per??1)+' 人可将一把'+w.replaces+'换成'+w.name+'。')
    }else c.equipment.push({name:w.name,carrier:'*',n:w.quantity??1});
    if(w.cost)entry.gear.push({name:w.name,en:w.name,points:w.cost})
   }
   ok(new Set(c.weapons.map(w=>norm(w.name))).size===c.weapons.length,'简明格式的武器名须唯一');
   if(rules.length){ok(rules.length<=5,'简明格式最多五项换装');kits[key]={rules}}
   cards.push(c)
  }
  if(f.sample){
   ok(str(f.sample.name)&&arr(f.sample.units,50)&&f.sample.units.length&&f.sample.units.every(t=>id(t)&&f.units.some(u=>u.id===t)),'样表引用了不存在的单位');
   presets.push({name:f.sample.name,faction:f.name,ids:f.sample.units.map(t=>f.id+':'+f.id+'/'+t),det:d.name,mission})
  }
 }
 return {id:source.id,title:source.title,points,cards,links,aliases,kits,presets}
}
const roller=/^(?:[1-9]|[12]\d|3[0-2]|[1-6]?D[36](?:\+(?:[1-9]|1\d))?)$/;
export function checkProfile(w,name){
 ok(str(w.name)&&words(w.traits)&&/^(?:[1-9]\d{0,2}"|Melee|N\/A)$/.test(w.range)&&roller.test(w.A)&&roller.test(w.D)
  &&/^(?:[2-7]\+|-|N\/A)$/.test(w.BS_WS)&&/^[1-9]\d?$/.test(w.S)&&/^(?:-|0|-[1-9])$/.test(w.AP),'武器档位 '+name+' / '+w.name)
}
function validate(p){
 const {points,cards,aliases}=p;
 ok(str(points?.version)&&str(points.date)&&arr(points.factions,100)&&points.factions.length,'版本或日期');
 ok(dict(aliases?.units)&&dict(aliases.factions)&&dict(aliases.weapons)&&arr(aliases.auxiliary,10000)&&dict(aliases.combined)&&dict(p.links),'别名与索引');
 ok(Object.values(aliases.weapons).every(x=>words(x)),'武器别名');
 const seen=new Set(),units=new Set(),factions=new Set(),names=new Set();
 for(const f of points.factions){
  ok(id(f.id)&&str(f.name)&&str(f.en)&&!factions.has(f.id)&&!names.has(f.name)&&arr(f.units,2500)&&arr(f.detachments,200),'阵营 '+f.id);
  factions.add(f.id);names.add(f.name);
  for(const u of f.units){
   ok(str(u.id)&&!units.has(f.id+':'+u.id)&&str(u.en)&&str(u.name)&&arr(u.costs)&&u.costs.length&&u.costs.every(v=>nat(v.from,100,1)&&nat(v.n,200,1)&&nat(v.points,99999))&&arr(u.gear)&&words(u.leads)&&words(u.supports),'点数与编组 '+u.id);
   for(const e of u.gear)ok(str(e.name)&&str(e.en)&&nat(e.points,99999),'装备费用 '+u.id);
   units.add(f.id+':'+u.id)
  }
  for(const d of f.detachments){
   ok(str(d.id)&&str(d.name)&&words(d.missions)&&nat(d.dp,20)&&arr(d.enhancements)&&d.enhancements.every(e=>str(e.en)&&str(e.name)&&nat(e.points,9999)),'团策 '+d.id);
   for(const e of d.enhancements){
    ok((e.ruleStamp==null||typeof e.ruleStamp==='string')&&(e.upgradeTag==null||typeof e.upgradeTag==='boolean')&&
     (e.brokenGrant==null||typeof e.brokenGrant==='boolean')&&(e.granted==null||arr(e.granted,16)&&e.granted.length&&!e.brokenGrant),'强化 '+e.name);
    for(const profile of e.granted||[])checkProfile(profile,e.name)
   }
  }
 }
 ok(arr(cards,5000)&&cards.length&&units.size&&units.size<=6000,'数据卡数量');
 for(const c of cards){
  ok(str(c.id)&&!seen.has(c.id)&&str(c.anchor)&&str(c.name)&&str(c.faction),'数据卡编号重复或为空 '+c.id);
  seen.add(c.id);
  if(c.wing!=null)ok(['','Ravenwing','Deathwing'].includes(c.wing),'战团关键词');
  if(c.url){
   const url=new URL(c.url);
   ok(url.protocol==='https:'&&!url.username&&!url.password,'资料链接只允许 HTTPS')
  }
  for(const key of ['keywords','factionKeywords','core','rules','abilities','wargearAbilities','leads','options','invulnerable','invulnerableNotes','compositionOptions'])ok(arr(c[key])&&(!['keywords','factionKeywords','core','rules','abilities','wargearAbilities','invulnerable','leads','options'].includes(key)||words(c[key])),c.id+' / '+key);
  if(c.abilityRefs!=null)ok(arr(c.abilityRefs,200)&&c.abilityRefs.every(r=>arr(r,6)&&r.length===6&&r.every(x=>typeof x==='string'&&x.length<=500)&&str(r[0])&&r[1].length<=16&&r[2].length<=40&&str(r[4])&&['unit','army','gear','core'].includes(r[5])),'能力引用 '+c.id);
  ok(arr(c.profiles,40)&&c.profiles.length&&arr(c.composition,24)&&c.composition.length&&arr(c.weapons,100)&&arr(c.equipment,100),'必需的卡片字段 '+c.id);
  for(const v of c.profiles)ok(nat(+v.T,100,1)&&nat(+v.W,200,1)&&nat(v.inv??0,6)&&/^[2-7]\+$/.test(v.SV),'防御属性 '+c.id);
  ok(c.invulnerable.every(v=>/^[2-6]\+$/.test(v)),'特殊保护 '+c.id);
  for(const w of c.weapons)checkProfile(w,c.id);
  let product=1;
  for(const a of c.composition){
   ok(str(a.name)&&nat(a.min,100)&&nat(a.max,100,a.min)&&nat(a.profile??0,c.profiles.length-1),'模型人数 '+c.id);
   product*=a.max-a.min+1
  }
  ok(product<=5000,'模型组合过多 '+c.id);
  for(const e of c.equipment)ok(str(e.name)&&str(e.carrier)&&nat(e.n,30,1),'默认装备 '+c.id)
 }
 for(const k of Object.values(p.kits||{})){
  ok(arr(k.rules||[],20),'换装规则过多');
  if(k.sizes)ok(arr(k.sizes,5000)&&k.sizes.length&&k.sizes.every(s=>arr(s,24)&&s.length&&s.every(n=>nat(n))&&s.reduce((a,b)=>a+b,0)<=200),'编制人数');
  if(k.budgets)ok(arr(k.budgets,100)&&k.budgets.every(x=>Number.isInteger(x.who)&&x.who>=-1&&x.who<24&&arr(x.items,80)&&x.items.every(words)&&arr(x.steps,100)&&x.steps.every(z=>arr(z,3)&&z.length>=2&&z.every(n=>nat(n,200)))),'小队装备限制');
  for(const r of k.rules||[])ok(arr(r.give,r.multiSlot?320:60)&&(!r.roles||arr(r.roles,24)&&r.roles.every(i=>nat(i,23)))&&(!r.uniform||arr(r.uniform,60)&&r.uniform.every(words))&&r.give.every(v=>words(v))&&words(r.take||[])&&nat(r.repeat??1,8,1)&&nat(r.max??1,100)&&nat(r.per??1,100,1),'换装选项')
 }
 for(const w of Object.values(p.extraProfiles||{}))checkProfile(w,'附属武器');
 if(p.presets)ok(arr(p.presets,100)&&p.presets.every(x=>str(x.faction)&&str(x.name)&&str(x.det)&&str(x.mission)&&arr(x.ids,100)&&x.ids.length&&x.ids.every(id=>units.has(id))),'示例军表');
 if(p.events){
  const presets=decode(JSON.stringify(p.events));
  ok(presets.length<=50&&presets.every(r=>r.units.length<=150&&r.units.every(u=>u.members.every(m=>seen.has(m.cardId)&&units.has(m.pid)))),'随包军表须绑定数据卡')
 }
 return p
}
export function parsePack(raw,starter=false){
 bounded(raw);
 ok(dict(raw)&&id(raw.id)&&str(raw.title,80),'标识与标题');
 ok(starter?raw.id==='starter':raw.id!=='starter','starter 为内置示例保留，请给自制包换个 id');
 ok(['rosterlab:kit:1','rosterlab:pack:1'].includes(raw.format),'请提供数据包，军表 JSON 请用备份与恢复导入');
 return validate(raw.format==='rosterlab:kit:1'?compact(raw):raw)
}
