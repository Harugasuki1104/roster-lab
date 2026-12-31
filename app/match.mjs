import {effectsOnModel} from './equipment-effects.mjs';
import {gainsBattleline} from './muster.mjs';
import {describeLine} from './weapon-count.mjs';
import {coverage} from './coverage.mjs';
import {memberTitle,showWeapon} from './labels-zh.mjs';
import {chapterChecks} from './chapters.mjs';
import {number,norm,count,uniq} from './catalog.mjs';
import {inspect} from './roster.mjs';
import {armament} from './armament.mjs';
import {h} from './views.mjs';
const clean=s=>String(s).replace(/[<>"'&]/g,x=>({'<':'＜','>':'＞','"':'＂',"'":'’','&':'＆'})[x]);
function shortName(s){return s.replace(/^(?:装备.*?的|身穿.*?的)/,'').replace('图拉真·瓦洛瑞斯','图拉真').replace('特拉蒙重型无畏机甲','特拉蒙').replace('伽拉图斯蔑视者无畏机甲','伽拉图斯').replace('歼灭者型神鸟反重力坦克','神鸟歼灭者').replace('禁军卫士兄弟会','禁军卫士').replace('阿拉琉斯终结者','阿拉琉斯').replace(/小队$/,'').slice(0,12)}
const rank=m=>m.role==='护卫'?0:m.role==='领导'?3:m.role==='辅助'?2:1;
const hasGear=(m,re)=>m.gear.some(g=>re.test(g.name));
// A Firing Deck scenario is a second activation of the carrier for
// comparison, never a joint wound pool or an additional roster entry.
function deckScenario(v,original,side){
 const carrier=original.get(v.i);
 if(!carrier||!v.used)return;
 const riders=v.riders.filter(b=>b.used),u=structuredClone(carrier),loan=[],inventory=[];
 const label=x=>x.axisTitle||x.short,brief=s=>s.replace('冲击者突击艇','冲击者');
 const names=riders.map(b=>brief(label(original.get(b.i)||{short:clean(b.title)})));
 const group=[v.i+1,...riders.map(b=>b.i+1)].join('＋');
 u.id=carrier.id+'D';
 u.deck={source:carrier.id,riders:riders.map(b=>side+(b.i+1)),slots:v.deck,used:v.used};
 u.short='射击孔 '+group+' · '+brief(label(carrier))+'＋'+names.join('＋');
 u.long=carrier.long+'（第 '+(v.i+1)+' 队） ＋ '+riders.map(b=>clean(b.title)+'（第 '+(b.i+1)+' 队）').join(' ＋ ')+' · 射击孔';
 u.points=carrier.points+riders.reduce((s,b)=>s+(original.get(b.i)?.points||0),0);
 // Resolve the chosen guns first, with the transport's single common
 // reroll state. No Eradicator ability, attached leader or passenger tag.
 for(const b of riders){
  for(const g of b.guns)if(g.n){
   inventory.push('第 '+(b.i+1)+' 队 · '+clean(g.member)+'　'+g.n+'×'+clean(g.label));
   const prepare=w=>({...w,n:g.n,deck:true,carrier:carrier.id,anchor:carrier.anchors[0],
    name:'射击孔 · '+clean(showWeapon(w.name))});
   for(const w of g.weapons){
    const obj=prepare(w);
    if(w.hunter)obj.hunter=prepare(w.hunter);
    loan.push(obj)
   }
  }
 }
 u.weapons=[...loan,...u.weapons];
 u.loadout+='\n射击孔 '+v.used+' / '+v.deck+' · 先结算乘员武器\n'+inventory.join('\n');
 if(v.notes.length)u.loadout+='\n搭乘待核对 · '+clean(v.notes.join('。'));
 return u
}
export function compileSide(db,r,side){
 const q=inspect(db,r),errors=[],messages=[],units=[],seen=new Map();
 const say=(arr,s)=>arr.push(side+' · '+s);
 for(const issue of [...chapterChecks(db,r),...q.allies.bad,...q.upgrades.blocking])say(errors,issue);
 for(const issue of q.upgrades.equipmentAdvice)say(messages,issue+' · 仍按实际配装计算');
 if(!r.units.length)say(errors,'军表为空');
 for(const [i,group] of r.units.entries()){
  const ms=group.members.slice().sort((a,b)=>rank(a)-rank(b)),cs=ms.map(m=>db.card.get(m.cardId)),long=ms.map(memberTitle).join(' ＋ '),title=ms.map(m=>shortName(memberTitle(m))).join('＋');
  const id=side+(i+1),sn=(seen.get(title)||0)+1;seen.set(title,sn);
  const err=s=>say(errors,long+' · '+s),warn=s=>say(messages,long+' · '+s);
  if(cs.some(c=>!c)){err('缺少数据卡，在编辑器中重新绑定');continue}
  q.lines[i].joint.forEach(err);
  if(cs.some(c=>c.priceWarning))warn('该单位分数需对照正式价目表复核');
  const guard=cs[0],last=cs.at(-1),leader=ms.length>1&&count(ms.at(-1).models)===1;
  const upTitles=m=>m.upgrades.map(e=>q.upgrades.held.get(e)?.title||e.name);
  const u={id,side,primary:[],included:[],upgradeNames:group.members.map(upTitles),short:clean(title+(sn>1?' '+sn:'')),long:clean(long),points:q.lines[i].points,models:[],weapons:[],links:cs.map(c=>c.url).filter(Boolean),anchors:cs.map(c=>c.anchor),det:r.det,upgrade:ms.flatMap(upTitles),tags:uniq(cs.flatMap(c=>c.abilities)),t:0,leaderT:0,
   loadout:ms.map((m,k)=>memberTitle(m)+(m.patron?' · '+m.patron:'')+'　'+m.gear.map(g=>describeLine(cs[k],g)).join('、')+(m.upgrades.length?'　强化 '+upTitles(m).join('、'):'')).join('\n')};
  if(q.rides.byIndex.get(i)?.used||q.rides.byRider.get(i)?.used){
   u.axisTitle=clean(title);u.short=(i+1)+' · '+u.axisTitle.replace('冲击者突击艇','冲击者艇')
  }
  const keywords=new Set(cs.flatMap(c=>[...c.keywords,...c.factionKeywords]).map(norm));
  for(const k of ['vehicle','infantry','monster','psyker','character','fly','walker','titanic','chaos','daemon','epicHero','terminator','tacticus','explosives','mounted','battleline','transport','imperium','swarm'])u[k]=keywords.has(norm(k));
  if(gainsBattleline(guard,r.det))u.battleline=true;
  u.banner=ms.some(m=>hasGear(m,/马库拉格战旗|Banner of Macragge/i));
  u.darkWatcher=ms.some(m=>hasGear(m,/黑暗守望者|Watcher in the Dark/i))||u.anchors.includes('Azrael');
  u.trusted=keywords.has('trustedsentinel');u.dread=keywords.has('dreadnought');
  u.cus=guard.faction==='adeptus-custodes';u.sm=guard.faction==='space-marines';u.sister=guard.rules.includes('Daughters of the Abyss');u.martial=cs.some(c=>c.rules.some(s=>s.startsWith('Martial Ka')));
  u.aegis=guard.rules.includes('Aegis of the Emperor');
  u.stealth=cs.some(c=>c.core.includes('Stealth'))||u.anchors.includes('Inner-Circle-Companions');
  if(u.anchors.includes('Telemon-Heavy-Dreadnought'))u.rangeDR=1;
  if(u.anchors.includes('Deathwing-Knights'))u.meleeDR=u.rangeDR=1;
  const route=q.allies.byPid.get(ms[0].pid);
  if(route&&route.route!=='watch'){
   u.cus=false;u.sm=false;u.martial=false;u.aegis=false;u.det=[];
   u.loadout='联军 · '+route.label+'　不自动获得来源阵营技能\n'+u.loadout
  }
  if(u.anchors.includes('Inquisitor-Draxus')){
   u.xenosHunter=ms.some((m,k)=>m.role==='领导'&&cs[k].anchor==='Inquisitor-Draxus');
   warn('德拉克瑟斯的灵能帷幕若生效，18″ 以外不能选为射击目标。表格按可选目标计算')
  }
  if(u.anchors.some(k=>/Canis-Rex/.test(k)))warn('狼王号仅计算机体被摧毁，未模拟驾驶员离车');
  const labels=[];
  for(const [j,m] of ms.entries()){
   const c=cs[j],built=armament(db,q,m),key=c.anchor;
   const base=u.primary.length,upgrades=new Set(upTitles(m));
   for(const [slot,row] of built.menus.entries())u.primary.push({member:group.members.indexOf(m),slot,model:clean(row.model),index:row.index,choices:row.choices.map(v=>v.weapons)});
   if(built.enhancement)u.included.push(built.enhancement.title);
   if(built.ancient)u.included.push('远古神兵');
   const fit=q.fits.get(m),plan=fit?.plan||fit?.loose;
   if(c.faction==='tau-empire'&&plan?.vs.some(v=>v.owned.guardiandrone))u.guardianDrone=true;
   if(fit?.loose)u.loadout+='\n配装待核对 · '+clean(memberTitle(m))+'按所列数量计算。'+clean(fit.errors.join('。'));
   else fit?.errors.forEach(s=>err(m.name+' · '+s));
   built.warnings.forEach(warn);built.errors.forEach(err);
   if(m.gear.some(g=>g.unknown))err(m.name+' 存在未绑定装备，请在配装页核对');
   if(m.notes.length)warn(m.notes.join('；'));
   if(m.models.some(p=>!p.count)||!m.models.length)err('模型数量必须大于零');
   // Apply the same bearer modifiers to the active profile and all candidates
   // exposed by the standalone matrix. Avoid mutating the selected object twice.
   const possible=built.menus.flatMap(row=>row.choices.flatMap(option=>option.weapons));
   for(const w of new Set([...built.weapons,...possible])){
    if(w.primarySlot!=null)w.primarySlot+=base;
    w.name=clean(showWeapon(w.name,c));
    if(!w.r&&upgrades.has('军械库中的藏品'))w.dev=true;
    if(c.keywords.includes('CHARACTER'))w.hero=true;
    if(['Gladiator-Lancer','Caladius-Annihilator-Grav-Tank'].includes(key)&&w.r&&typeof w.d==='string')w.damageOnce=true;
    if(key.startsWith('Eradicator-Squad')&&w.r){w.damageReroll=true;if(w.hunter)w.hunter.damageReroll=true}
    if(key.startsWith('Repulsor-Executioner')&&w.r){w.hitHealthy=1;if(w.hunter)w.hunter.hitHealthy=1}
    if(upgrades.has('亡者纪念')&&!w.r){w.s+=1;if(typeof w.a==='number')w.a++;else w.bonusA=1;if(typeof w.d==='number')w.d++;else w.bonusD=1}
    if(c.core.some(x=>/lance/i.test(x))||u.anchors.includes('Chaplain-In-Terminator-Armour'))w.lance=true;
   }
   u.weapons.push(...built.weapons)
   if(upgrades.has('精金斗篷')&&count(m.models)>1)warn('精金斗篷默认分配给编组首个模型，结算时优先承伤');
   let mantle=upgrades.has('精金斗篷');
   const fn=number(c.core.join(',').match(/Feel No Pain (\d)\+/i)?.[1]);
   const dr=+(key==='Captain-In-Gravis-Armour'||key==='Shield-Captain'&&hasGear(m,/卫戍盾|Praesidium Shield/i));
   let iv=number(c.invulnerable[0]),shields=m.gear.filter(g=>/风暴盾|Storm Shield/i.test(g.name)).reduce((a,g)=>a+g.count,0);
   if(c.invulnerableNotes?.length){
    const desc=String(c.invulnerableNotes);
    if(/ranged/i.test(desc)&&!desc.match(/melee/i))(u.rangedIv??=[]).push(key);
    else if(/melee attacks only/i.test(desc)&&!desc.match(/improved/i))(u.meleeIv??=[]).push(key);
    else if(/4\+ against melee attacks/i.test(desc))(u.betterMeleeIv??=[]).push(key);
    else warn('特保的适用条件需复核 '+desc.slice(0,100))
   }
   if(c.invulnerable.length>1&&!c.profiles.every(p=>p.inv!=null))warn('多个特保档，默认使用第一档');
   const layered=c.profiles.every(p=>p.inv!=null)&&new Set(c.profiles.map(p=>p.inv)).size>1;
   if(upgrades.has('不屈机魂'))iv=Math.min(iv||7,5);
   if(hasGear(m,/Shield Dome|护盾穹顶/i))iv=5;
   if(u.anchors.includes('Azrael'))iv=Math.min(iv||7,4);
   for(const [bin,p] of m.models.entries()){
    const def=c.profiles[p.profile];
    if(!def||!number(def.W)||!number(def.T)||!number(def.SV)){err('缺少完整防御属性 '+p.name);continue}
    if(layered)iv=number(def.inv);
    const t=number(def.T);
    if(!u.t)u.t=t;
    if(!j&&u.t!==t)warn('混合韧性按第一种护卫模型结算');
    if(leader&&j===ms.length-1){u.leaderT=t;u.leader=clean(memberTitle(m))}
    const mf=u.aegis?5:u.anchors.includes('Chaplain-In-Terminator-Armour')?4:0;
    const pf=u.sister?3:cs.some(z=>z.abilities.some(a=>a.startsWith('Psychic Hood')))?4:0;
    function layer(n,extra=0){
     if(n&&mantle){
      u.models.push([1,number(def.W)+extra,number(def.SV),iv,fn,mf,pf,dr+1]);labels.push(key);n--;mantle=false
     }
     if(n){u.models.push([n,number(def.W)+extra,number(def.SV),iv,fn,mf,pf,dr]);labels.push(key)}
    }
    const effects=effectsOnModel(c,plan,bin,p.count);
    if(effects?.some(([hp,save])=>hp||save)){
     const normal=iv;
     for(const [hp,save] of effects){iv=save?Math.min(normal||7,save):normal;layer(1,hp)}
     iv=normal;continue
    }
    const bonus=key==='Terminator-Assault-Squad'?Math.min(shields,p.count):0;
    layer(p.count-bonus);layer(bonus,1);shields-=bonus
   }
  }
  u.modelKeys=u.models.flatMap((g,i)=>Array(g[0]).fill(labels[i]));
  if(leader)u.bodyguard=u.modelKeys.length-1;
  if(ms.length>2||ms.length>1&&!leader)warn('按护卫、辅助、领导顺序分配，精准仅可指定末位单模型角色');
  if(u.models.length&&u.models.reduce((n,g)=>n+g[0]*g[1],0)>300)err('单队伤口总数超出本版计算范围');
  if(new Set(u.models.map(g=>g[2]+'-'+g[3])).size>2)warn('混合豁免按模型次序结算，请核对分配顺序');
  u.coverage=coverage(cs,u);
  units.push(u)
 }
 const original=new Map(units.map(u=>[Number(u.id.slice(1))-1,u]));
 for(const v of q.rides.list){
  const extra=deckScenario(v,original,side);
  if(extra)units.push(extra)
 }
 return {units,messages:uniq(messages),errors:uniq(errors)}
}
export function compilePair(db,pair){
 const meta={},army={meta,defaults:{charge:true,plasma:false,ownAura:true,uplink:true}},messages=[],errors=[];
 for(const [i,side] of ['A','B'].entries()){
  const r=pair[i],compiled=compileSide(db,r,side);
  meta[side]={name:clean(r.name),short:side+' · '+clean(r.faction).slice(0,8),points:inspect(db,r).total};
  army[side]=compiled.units;messages.push(...compiled.messages);errors.push(...compiled.errors)
 }
 const embarked=[...army.A,...army.B].filter(u=>u.deck);
 if(embarked.length){
  army.defaults.phase='shoot';
  if(embarked.some(u=>u.sm&&u.vehicle&&!u.walker&&u.det.includes('钢铁风暴矛头')))army.defaults.iron=true
 }
 return {army,messages,errors}
}
export function renderMatch(db,pair,template){
 const {army,messages,errors}=compilePair(db,pair),{meta}=army;
 const notes='<p>阵营、技能和强化仅结算界面列出的选项及下列被动。数据卡收录范围大于已实现规则范围。未模拟移动、视线、反击、过热自损、复活和整场资源消耗。每格按同一目标、所选射距与武器档结算。</p><p>按护卫、辅助、领导顺序分伤。可处理常用武器关键词、不怕疼、掩体和单次重投。单次武器按可用处理。数据卡上的技能名不代表整套规则均已计入。请展开单元格明细下方的配装和规则说明。</p>'+messages.map(m=>'<p>'+h(m)+'</p>').join('');
 const dict={AA:h(pair[0].name),BB:h(pair[1].name),PA:meta.A.points,PB:meta.B.points,stamp:h(db.packTitle||db.points.version)+' / '+h(db.points.date),notes,sources:'<a target="_blank" rel="noopener noreferrer" href="https://github.com/Harugasuki1104/roster-lab">Roster Lab ↗</a>'+(db.communityData?'　<a target="_blank" rel="noopener noreferrer" href="https://40kdc.alpacasoft.dev/">Powered by 40kdc-data</a> · © 2026 Alpaca Software 与 40kdc 社区贡献者 · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 本机筛选、转换、修正，原作权利保留。':''),army:JSON.stringify(army).replace(/</g,'\\u003c')};
 return {army,messages,errors,html:errors.length?'':template.replace(/@@(\w+)@@/g,(_,k)=>dict[k]??'')}
}
