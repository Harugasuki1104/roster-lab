import {copyLimit} from './muster.mjs';
// Foreign units are sourced only from explicit paths. The catalogue is the authority
// for versions, keywords, point IDs and chapter-specific roster sections.
const IMP='imperial-agents',IK='imperial-knights',CK='chaos-knights',IT='titan-legions',CT='chaos-titan-legions',CSM='chaos-space-marines',DAE='chaos-daemons';
const marinePages=['space-marines','black-templars','dark-angels','blood-angels','space-wolves','deathwatch'];
const imperial=new Set(['adepta-sororitas','adeptus-custodes','adeptus-mechanicus','astra-militarum','grey-knights',IMP,IK,IT,...marinePages]);
const chaos=new Set([DAE,CK,CSM,CT,'death-guard','emperors-children','world-eaters','thousand-sons']);
const dedicated={
 'death-guard':['Plague Legions','记账队召唤师'],
 'emperors-children':['Legions Of Excess','豪恣狂欢'],
 'world-eaters':['Blood Legions','恐虐魔族'],
 'thousand-sons':['Scintillating Legions','欺诈诡变大军']
};
const mortalCult={
 'world-eaters':'Khorne Berzerkers','thousand-sons':'Rubric Marines','death-guard':'Plague Marines','emperors-children':'Noise Marines'
};
const shadowNames=['chaos lord','chaos lord in terminator armour','chaos lord with jump pack','chaos terminator squad','chosen','dark apostle','havocs','legionaries','master of possession','possessed','raptors','sorcerer','sorcerer in terminator armour','warp talons'];
const exclusion=['AIRCRAFT','COMMISSAR','EPIC HERO','MILITARUM TEMPESTUS','OGRYN','RATLING','RATLINGS','TECH-PRIEST ENGINSEER','MINISTORUM PRIEST'];
function has(c,k){return !!(c?.keywords.includes(k)||c?.factionKeywords.includes(k))}
function any(c,list){return list.some(k=>has(c,k))}
export function agentAlly(u){return u?.fid===IMP&&u.sectionEn==='Every Model Has The Imperium Keyword'}
export function scale(r){return r.limit<=1000?1:r.limit<=2000?2:3}
export function titans(id){return [IT,CT].includes(id)}
export function nativeSection(id,u,dets,c){
 if(agentAlly(u))return false;
 if(dedicated[id]?.[0]===u.sectionEn)return false;
 if(id==='aeldari'&&u.sectionEn==='Ynnari')return dets.includes('伊纳德信徒');
 if(id===DAE&&dets.includes('暗影军团')&&(any(c,['EPIC HERO','DAEMON PRINCE','DAEMON PRINCE WITH WINGS'])||/daemon prince/i.test(u.en)))return /be.?lakor/i.test(u.en);
 return true
}
export function allyPool(db,name,dets=[]){
 const id=db.factions(name)[0]?.id,ds=s=>dets.includes(s),out=[];
 if(!id)return out;
 for(const u of db.all){
  const f=u.fid,c=db.card.get(u.cardId);
  if(!c)continue;
  const put=(route,label,extra={})=>out.push({...u,ally:{route,label,...extra}});
  if(id===f){
   if(dedicated[id]?.[0]===u.sectionEn&&ds(dedicated[id][1]))put('cultDemons',dedicated[id][1],{limit:500,allow:dedicated[id][1]});
   continue
  }
  if(imperial.has(id)&&has(c,'IMPERIUM')){
   if(f===IMP&&(agentAlly(u)||u.legends)){
    const which=[['CHARACTER','角色'],['RETINUE','随从'],['REQUISITIONED','征调'],['DEDICATED TRANSPORT','专属运输']].find(([k])=>has(c,k));
    if(which)put('agents','帝国特勤 · '+which[1],{slot:which[1],side:'IMPERIUM'})
   }
   if(f===IK&&any(c,['TITANIC','ARMIGER']))put('knights','自由之刃',{slot:has(c,'TITANIC')?'大型骑士':'侍从',side:'IMPERIUM'});
   if(f===IT)put('titan','泰坦支援',{side:'IMPERIUM'});
   if(f==='deathwatch'&&marinePages.includes(id)&&ds('死亡守望支援')&&has(c,'DEATHWATCH')&&any(c,['KILL TEAM','CHARACTER']))put('watch','死亡守望支援',{allow:'死亡守望支援',slot:has(c,'CHARACTER')?'角色':'杀戮小队'});
   if(id===IK&&f==='adeptus-mechanicus'&&ds('封臣铸造联盟')&&['Tech-Priest Dominus','Tech-Priest Manipulus','Skitarii Marshal','Skitarii Rangers','Skitarii Vanguard'].includes(u.en))put('forge','封臣铸造联盟',{fixed:500,allow:'封臣铸造联盟'})
  }
  if(chaos.has(id)&&has(c,'CHAOS')){
   if(f===CK&&any(c,['TITANIC','WAR DOG']))put('knights','混沌骑士 · 恐惧之刃',{slot:has(c,'TITANIC')?'大型骑士':'战犬',side:'CHAOS'});
   if(f===CT)put('titan','混沌泰坦支援',{side:'CHAOS'});
   if([CSM,CK].includes(id)&&f===DAE)put('pact','恶魔契约',{limit:250});
   if(id===CSM&&!ds('变节者战队')&&u.en.toLowerCase()===mortalCult[f]?.toLowerCase())put('cults','四神教派兵',{limit:250});
   if(id===CK&&ds('叛道封地')&&f===CSM&&has(c,'DAMNED'))put('damned','叛道封地',{fixed:500});
   if(id===DAE&&ds('暗影军团')&&f===CSM&&(has(c,'DAMNED')||shadowNames.includes(u.en.toLowerCase()))&&!has(c,'EPIC HERO'))put('shadow','暗影军团',{limit:500,allow:'暗影军团'})
  }
  if(id==='drukhari'&&f==='aeldari'){
   if(ds('死神的赌注')){if(has(c,'HARLEQUINS'))put('wager','死神的赌注 · 丑角',{limit:500,allow:'死神的赌注'})}
   else if(any(c,['HARLEQUINS','ANHRATHE']))put('corsair','丑角与海盗',{limit:250})
  }
  if(id==='genestealer-cults'){
   if(ds('族裔兄弟辅助军')&&f==='astra-militarum'&&!any(c,exclusion))put('brood','族裔兄弟辅助军',{limit:500});
   if(ds('最终之日')&&f==='tyranids'&&has(c,'VANGUARD INVADER')&&!any(c,['AIRCRAFT','BROODLORD','GENESTEALERS']))put('last','最终之日',{limit:500,allow:'最终之日'})
  }
 }
 return out
}
export function slotLimit(route,slot,s){
 if(route==='agents')return slot==='征调'?(s===3?2:1):slot==='专属运输'?Infinity:s;
 if(route==='watch'||route==='titan')return 1;
 if(route==='knights')return slot==='大型骑士'?1:3;
 return Infinity
}
export function harlequinLocked(r,c){
 return r.faction==='艾达灵族'&&c?.factionKeywords.includes('HARLEQUINS')&&!r.det.some(d=>['网道幽灵','巨蛇族群'].includes(d))
}
export function allyStatus(db,r,cost=new Map()){
 const id=db.factions(r.faction)[0]?.id,s=scale(r),routes=db.allies(r.faction,r.det),byPid=new Map(routes.map(u=>[u.pid,u.ally]));
 const home=new Set(db.units(r.faction,r.det).map(u=>u.pid)),total={},used={},bad=[],notes=[],god={},seen=new Map();
 const all=r.units.flatMap(u=>u.members),counts=new Map();
 for(const m of all){
  const name=db.byId.get(m.pid)?.en;
  counts.set(name,(counts.get(name)||0)+1)
 }
 const reached=new Set(),equipped=new Set(),sum=n=>n.models.reduce((v,p)=>v+p.count,0);
 const eligible=all.filter(m=>byPid.get(m.pid)?.route==='agents').map(m=>db.card.get(m.cardId));
 const vouchers={'INQUISITORIAL AGENTS':eligible.filter(c=>has(c,'INQUISITOR')).length,'VOIDSMEN-AT-ARMS':eligible.filter(c=>has(c,'VOIDFARERS')&&has(c,'CHARACTER')).length};
 const waived=new Set();
 const pairs=eligible.filter(c=>has(c,'INQUISITORIAL AGENTS')).length;
 function additional(slot,extra){
  const kind=slot==='角色'?'JOKAERO WEAPONSMITH':slot==='随从'?'DAEMONHOST':'';
  if(!kind)return 0;
  return Math.min(pairs+Number(has(extra,'INQUISITORIAL AGENTS')),eligible.filter(c=>has(c,kind)).length+Number(has(extra,kind)))
 }
 const allowance=(route,slot,extra)=>slotLimit(route,slot,s)+(route==='agents'?additional(slot,extra):0);
 function voucher(c){return Object.keys(vouchers).find(k=>has(c,k)&&vouchers[k]>0)}
 const tally=(table,k,a)=>table[k]=(table[k]||0)+a;
 for(const m of all){
  const link=byPid.get(m.pid),entry=db.byId.get(m.pid),c=db.card.get(m.cardId);
  if(!c||!entry)continue;
  if(m.warlord&&harlequinLocked(r,c))bad.push(m.name+' · 丑角担任主将需要网道幽灵或巨蛇族群');
  if(c.id!==entry.cardId){bad.push(m.name+' · 价目与数据卡不匹配');continue}
  const seq=(seen.get(m.cardId)||0)+1;seen.set(m.cardId,seq);
  if(link){
   if(link.route==='agents'&&c.core.some(x=>/^Support/.test(x))&&m.role!=='辅助')bad.push(m.name+' · 辅助须加入护卫队');
   reached.add(link.route);
   if(link.side)equipped.add(link.side);
   if(m.warlord&&link.route!=='watch')bad.push(m.name+' · 联军不能担任本阵主将');
   if(m.upgrades.length&&link.route!=='watch'){
    const ds=db.detachments(r.faction).find(d=>d.name===link.allow);
    if(!ds||m.upgrades.some(e=>!ds.enhancements.some(a=>a.name.split(/[（(]/)[0]===e.name)||!allyUpgrade(link,c,{...e,det:ds.name})))bad.push(m.name+' · 联军不能使用此强化')
   }
   const key=link.route+(link.slot||''),amount=['knights','titan'].includes(link.route)?sum(m):1;
   const free=link.slot==='随从'&&voucher(c);
   if(free){vouchers[free]--;waived.add(m)}
   const n=tally(used,key,free?0:amount),cap=allowance(link.route,link.slot);
   if(n>cap&&link.route!=='watch')bad.push(link.label+' · '+(link.route==='knights'?link.slot:'')+'已用 '+n+'，上限 '+cap);
   const pts=tally(total,link.route,cost.get(m)?.value??m.original??0),max=link.fixed||link.limit*s;
   if(max&&pts>max)bad.push(link.label+' · 已用 '+pts+' 分，超过 '+max+' 分上限');
   if(link.route==='agents'&&link.slot==='专属运输')notes.push(m.name+' · 开局须搭载合法乘员，未安排乘员会视为被摧毁');
   if(link.route==='pact'){
    if(needsGod(c)&&!deities.includes(m.patron))bad.push(m.name+' · 请指定供奉的混沌神');
    for(const [k,label] of [['KHORNE','恐虐'],['TZEENTCH','奸奇'],['NURGLE','纳垢'],['SLAANESH','色孽']])if(has(c,k)||needsGod(c)&&m.patron===label)tally(god,label,has(c,'BATTLELINE')?1:-1)
   }
   if((link.route==='knights'||link.route==='titan')&&sum(m)!==1)bad.push(m.name+' · 此数据卡每队只能有一个模型');
   const maxCopies=copyLimit(r.limit,c);
   if(counts.get(entry.en)>maxCopies)bad.push(m.name+(maxCopies===1?' · 史诗英雄不可重复':' · 超过同名单位数量限制 '+maxCopies))
  }else if(!home.has(m.pid)){
   const hint=id===IMP&&agentAlly(entry)?'使用了帝国特勤联军价格':entry.fid===id?'当前团策未解锁此单位或该单位受到限制':'当前军表没有对应的联军权限';
   bad.push(m.name+' · '+hint)
  }
 }
 if(used.knights大型骑士&&(used.knights侍从||used.knights战犬))bad.push('联军大型骑士与侍从或战犬不能混编');
 for(const k of equipped)if(all.some(m=>db.card.has(m.cardId)&&!has(db.card.get(m.cardId),k)))bad.push('联军要求每个模型均有 '+k+' 关键词');
 if(reached.has('pact')&&all.some(m=>{const a=byPid.get(m.pid);return a&&!['pact','cults','damned','knights'].includes(a.route)}))bad.push('恶魔契约要求其余军队具有混沌骑士或异端阿斯塔特关键词，请核对泰坦');
 for(const [name,n] of Object.entries(god))if(n<0)bad.push('恶魔契约 · '+name+'非战线单位多于战线单位，还需 '+(-n)+' 支同神战线');
 if(id==='aeldari'&&r.det.includes('伊纳德信徒')&&!all.some(m=>m.warlord&&['Yvraine','The Yncarne'].includes(db.byId.get(m.pid)?.en)))bad.push('伊纳德信徒必须由伊芙蕾妮或死神化身担任主将');
 for(const u of r.units){
  const guard=u.members.find(m=>m.role==='护卫');
  if(!guard)continue;
  const gc=db.card.get(guard.cardId);
  for(const m of u.members){
   if(m===guard||!byPid.has(m.pid)&&!byPid.has(guard.pid))continue;
   const entry=db.byId.get(m.pid),targets=(m.role==='辅助'?entry?.supports:entry?.leads)||[];
   const ok=targets.some(t=>t.toLowerCase()===gc?.name?.toLowerCase()||t==='Battleline Imperium Infantry'&&['BATTLELINE','IMPERIUM','INFANTRY'].every(k=>has(gc,k)));
   if(!ok)bad.push(m.name+' · 联军不能按当前领导或辅助名单加入 '+guard.name)
  }
 }
 const bars=[];
 for(const route of new Set(routes.map(u=>u.ally.route))){
  const link=routes.find(t=>t.ally.route===route).ally;
  if(route==='agents')bars.push('帝国特勤　'+['随从','角色','征调'].map(k=>k+' '+(used[route+k]||0)+'/'+allowance(route,k)).join('　')+'　专属运输 '+(used.agents专属运输||0)+(waived.size?'　另有 '+waived.size+' 队免占名额':''));
  else if(route==='knights'){const small=link.side==='CHAOS'?'战犬':'侍从';bars.push(link.label+'　大型 '+(used.knights大型骑士||0)+'/1　或　'+small+' '+(used[route+small]||0)+'/3')}
  else if(route==='watch')bars.push('死亡守望支援　杀戮小队 '+(used.watch杀戮小队||0)+'/1　角色 '+(used.watch角色||0)+'/1');
  else if(route==='titan')bars.push(link.label+'　'+(used.titan||0)+'/1');
  else bars.push(link.label+'　'+(total[route]||0)+' / '+(link.fixed||link.limit*s)+' 分')
 }
 function reason(u,points){
  const l=u.ally;if(!l)return '';
  if(l.route==='knights'&&(l.slot==='大型骑士'?used.knights侍从||used.knights战犬:used.knights大型骑士))return '大小骑士互斥';
  if(l.route==='pact'&&used.titan||l.route==='titan'&&reached.has('pact'))return '与恶魔契约冲突';
  if((used[l.route+(l.slot||'')]||0)>=allowance(l.route,l.slot,db.card.get(u.cardId))&&!(l.slot==='随从'&&voucher(db.card.get(u.cardId))))return '名额已满';
  if(l.side&&all.some(m=>db.card.has(m.cardId)&&!has(db.card.get(m.cardId),l.side)))return '全军关键词不符';
  const card=db.card.get(u.cardId),maxCopies=copyLimit(r.limit,card);
  if(counts.get(u.en)>=maxCopies)return maxCopies===1?'史诗英雄已选':'同名上限';
  if((total[l.route]||0)+points>(l.fixed||l.limit*s||Infinity))return '超联军额度';
  return ''
 }
 return {routes,byPid,bars,waived,bad:[...new Set(bad)],notes,reason,used,total,seen}
}
export function alignAllies(db,r){
 const options=[...db.units(r.faction,r.det),...db.allies(r.faction,r.det)];
 for(const m of r.units.flatMap(u=>u.members)){
  const u=options.find(o=>o.cardId===m.cardId);
  if(u&&u.pid!==m.pid&&db.byId.get(m.pid)?.cardId===u.cardId){
   m.previousPid=m.pid;m.pid=u.pid
  }
 }
 return r
}

export const deities=['恐虐','奸奇','纳垢','色孽'];
export function needsGod(card){return /^(?:Daemon Prince of Chaos(?: with Wings)?|Soul Grinder)$/i.test(card?.name||'')}
export function allyUpgrade(link,c,e){
 if(!link)return true;
 if(!link.allow||e.det!==link.allow||!has(c,'CHARACTER')||has(c,'EPIC HERO'))return false;
 if(link.route==='forge')return e.name==='巡游贤者'&&has(c,'TECH-PRIEST');
 if(link.route==='wager')return e.name!=='痛苦指挥家';
 if(link.route==='last')return e.name==='突触抽取'||e.name==='先锋暴君'&&/Winged Hive Tyrant/i.test(c.name);
 if(link.route==='cultDemons')return ({'亚空间行者':'Keeper of Secrets','衰败丧钟':'Great Unclean One','奸诈诅咒':'Lord of Change','尖啸意志吞噬者':'Lord of Change'})[e.name]?.toLowerCase()===c.name.toLowerCase();
 return true
}
