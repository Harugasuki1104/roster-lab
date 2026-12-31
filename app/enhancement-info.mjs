import {detachmentText,enhancementText,legacyGrants,legacyWings} from './enhancement-text.mjs';
import {keywordTitle,abilityTitle,gearTitle} from './labels-zh.mjs';

// A few names occur in multiple detachments with different target restrictions.
// Use the parent detachment even when a compatible chapter borrows it.
const key=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const base=s=>String(s??'').split(/[(（]/)[0].trim();
const compare=s=>base(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
// Labels are display-only: existing saves use the original detachment name.
export function detachmentTitle(d){
 const id=d.id.split('/').at(-1).replace(/^det-/,'');
 return /[\u3400-\u9fff]/.test(d.name)?d.name:Object.hasOwn(detachmentText,id)?detachmentText[id]:d.name
}
export function chosenTitles(db,r){
 const current=new Map(db.detachments(r.faction).map(d=>[d.name,detachmentTitle(d)]));
 return r.det.map(name=>current.get(name)||name)
}
export function readDetachments(db,r,line){
 const lookup=new Map();
 // Some Inquisition names contain a comma. Preserve it inside a single choice.
 for(const d of db.detachments(r.faction)){
  for(const name of [d.name,d.en,detachmentTitle(d)]){
   if(name)lookup.set(compare(name),d.name);
   if(/[,，]/.test(name))line=line.replace(name,name.replace(/[,，]/g,' · '));
   if(name?.includes(' · '))line=line.replace(name.replace(' · ','，'),name)
  }
 }
 return line.split(/[,，、]/).map(x=>x.trim()).filter(Boolean).map(s=>lookup.get(compare(s))||s)
}
// The December faction-pack errata changed two titles. The pinned archive
// retains the previous titles, even though the points use the new identifiers.
// Limit aliases to these detachments. Periapt remains valid in Spectacle of Spite.
const amendedTitles={
 'crusher-stampede|nullnodules':['Enhanced Senses (Upgrade)','虚无结节'],
 'exhibition-of-slaughter|periaptoftorments':['Prelude Performer','苦痛护符'],
 'veiled-blade-elimination-force|introneuralbiotech':['Intraneural Biotech','神经内植生物技术']
};
const aliases=new Map();
for(const [from,[to,old]] of Object.entries(amendedTitles)){
 const [slug,name]=from.split('|');
 aliases.set(slug+'|'+key(to),[name,old])
}
function lookup(d,v){
 const slug=d.id.split('/').at(-1).replace(/^det-/,'');
 return (slug==='deathwatch-support'?'black-spear-task-force':slug)+'|'+key(v.en)
}
export function enhancementInfo(d,v){
 const rawId=lookup(d,v);
 const corrected=amendedTitles[rawId];
 const id=corrected?lookup(d,{en:corrected[0]}):rawId;
 const entry=enhancementText[id],legacy=!Object.hasOwn(v,'ruleStamp');
 const revised=corrected?{name:base(corrected[0]),displayEn:corrected[0]}:{};
 const oldNames=aliases.get(id)||[];
 const current=!!entry&&(legacy||v.ruleStamp===entry[2]);
 // Before 0.2.6, saves and offline caches held only names and prices. Never
 // silently re-add a removed weapon to a newer, explicitly resolved record.
 const granted=v.granted||(legacy&&legacyGrants[id]?[legacyGrants[id]]:[]);
 const upgrade=v.upgradeTag??(!!entry?.[3]||/\(Upgrade\)/i.test(revised.displayEn||v.en));
 const zh=entry?.[0]||v.name;
 const description=v.brokenGrant?'本版数据缺少可用的强化武器档，无法结算。':
  current&&entry[1]?entry[1]:granted.length?'持有者获得下列武器。':
  entry&&!current?'当前数据的效果已变更，请核对新版规则。':'暂缺效果摘要，请对照当前团策规则。';
 return {...revised,oldNames,zh,title:base(zh),detTitle:detachmentTitle(d),ruleId:id,current,description,upgrade,granted}
}
export function sameEnhancement(e,item){
 if(item.detId&&item.detId!==e.detId)return false;
 const value=compare(item.name);
 return !!value&&[e.name,e.en,e.zh,...(e.oldNames||[])].some(x=>compare(x)===value)
}
export function wingFor(c,m,e){
 if(!e.detId?.startsWith('dark-angels/')||c.faction!=='space-marines')return '';
 return c.wing??legacyWings[m?.pid?.split('/').at(-1)]??''
}
const terms={
 'adepta sororitas':'修女会','adeptus mechanicus':'机械修会','harlequins':'丑角','asuryani':'方舟世界灵族',
 'agents of the imperium':'帝国特勤','astra militarum':'星界军','legiones daemonica':'混沌恶魔','shadow legion':'暗影军团',
 'chaos knights':'混沌骑士','heretic astartes':'混沌星际战士','death guard':'死亡守卫','contagion engines':'瘟疫引擎',
 'drukhari':'黑暗灵族','emperor’s children':'帝皇之子',"emperor's children":'帝皇之子','genestealer cults':'基因窃取者教派',
 'grey knights':'灰骑士','imperial knights':'帝国骑士','leagues of votann':'沃坦联盟','necrons':'太空死灵','tyranids':'泰伦虫族',
 'battle leader wolf guard':'狼卫战斗领袖','wolf guard battle leader':'狼卫战斗领袖','t’au empire':'钛帝国',"t'au empire":'钛帝国',
 'thousand sons':'千子','world eaters':'吞世者','blood legions':'鲜血军团','adeptus astartes':'星际战士','adeptus custodes':'帝皇禁军','tacticus':'战术型装甲','ravenwing':'鸦翼','deathwing':'死翼','deep strike':'深度打击',
 'watch master':'守望大师','tech-priest':'技术神甫','astartes':'阿斯塔特','epic hero':'史诗英雄','anathema psykana':'寂静修女','character':'角色','mounted':'骑乘','monster':'巨兽','vehicle':'载具','walker':'步行机','infantry':'步兵','terminator':'终结者','psyker':'灵能者','battleline':'兵线','aeldari':'艾达灵族','ork':'兽人','orks':'欧克蛮人','titanic':'泰坦级','captain':'连长','warboss':'战争头目'};
function translated(s){
 const k=s.toLowerCase();
 if(Object.hasOwn(terms,k))return terms[k];
 const v=keywordTitle(s);
 return v===s?'':v
}
function targetText(s){
 const words=s.split(' '),out=[];
 while(words.length){
  let n=words.length;
  while(n>0&&!translated(words.slice(0,n).join(' ')))n--;
  const token=words.splice(0,n||1).join(' ');
  out.push(translated(token)||token)
 }
 return out.join(' ')
}
export function conditionText(e){
 const x=e.spec;
 if(!x)return '缺少授予条件';
 return [...new Set(x.any.map(targetText))].join(' 或 ')+(x.not?'，排除 '+x.not.map(targetText).join(' / '):'')+
  (x.ability?'，须有 '+(translated(x.ability)||abilityTitle(x.ability)):'')+(x.weapon?'，须装备 '+gearTitle(x.weapon):'')
}
