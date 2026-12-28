// 11e Codex: Space Marines, v1.7 pricing pages. Only six chapters share the base page.
// Keep chapter selection separate from the 30 published point lists.
export const SPACE='星际战士';
export const compliant=['极限战士','帝国之拳','火蜥蜴','暗鸦守卫','钢铁之手','白疤'];
export const supplements=['黑色圣堂','黑暗天使','圣血天使','太空野狼','死亡守望'];
export const chapters=[...compliant,...supplements];
export const exclusive={
 'space-marines/det-blade-of-ultramar':'极限战士',
 'space-marines/det-ceramite-sentinels':'帝国之拳',
 'space-marines/det-forgefathers-seekers':'火蜥蜴',
 'space-marines/det-shadowmark-talon':'暗鸦守卫',
 'space-marines/det-medusas-wrath':'钢铁之手',
 'space-marines/det-spearpoint-task-force':'白疤'
};
const aliases={'白色疤痕':'白疤','黑鸦守卫':'暗鸦守卫','鲜血天使':'圣血天使','禁军':'帝皇禁军','猩红之拳':'星际战士'};
export function canonical(name){return Object.hasOwn(aliases,name)?aliases[name]:name}
export function isMarine(name){return canonical(name)===SPACE||chapters.includes(canonical(name))}
export function family(name){return isMarine(name)?SPACE:canonical(name)}
export function detOwner(d){return exclusive[d.id]||''}
export function chapterUnit(entry){return entry.fid==='space-marines'&&compliant.includes(entry.section)?entry.section:''}
export function support(db,r,m){
 const c=db.card.get(m.cardId);
 return isMarine(r.faction)&&r.faction!=='死亡守望'&&r.det.includes('死亡守望支援')&&c?.factionKeywords.includes('DEATHWATCH')&&(c.keywords.includes('KILL TEAM')||c.keywords.includes('CHARACTER'))
}
export function normalizeArmy(db,r){
 if(r.faction==='猩红之拳'){
  r.legacyFaction=r.faction;r.faction=SPACE
 }else r.faction=canonical(r.faction);
 if(r.faction===SPACE&&!r.legacyFaction){
  const choices=new Set((db.factions(SPACE)[0]?.detachments||[]).filter(d=>r.det.includes(d.name)&&detOwner(d)).map(detOwner));
  const ms=r.units.flatMap(u=>u.members);
  for(const m of ms){
   const entry=db.byId.get(m.pid);
   const branch=entry&&chapterUnit(entry);
   if(branch)choices.add(branch)
  }
  if(choices.size===1)r.faction=[...choices][0]
 }
 return r
}
export function chapterChecks(db,r){
 if(!isMarine(r.faction))return [];
 const issues=[],who=canonical(r.faction),allowed=new Set(db.units(who,r.det).map(u=>u.cardId));
 if(r.legacyFaction||r.faction==='猩红之拳')issues.push('原记录为猩红之拳，当前没有独立战团选项。请在军表设置中确认采用的编军规则。');
 const dets=new Set(db.detachments(who).map(d=>d.name));
 for(const name of r.det)if(!dets.has(name)){
  const d=(db.factions(SPACE)[0]?.detachments||[]).find(d=>d.name===name);
  const owner=d&&detOwner(d);
  issues.push(name+' · '+(owner?owner+'专属，':'')+'当前'+who+'不可选，请调整团策')
 }
 let teams=0,heroes=0;
 const allyUpgrades=db.detachments(who).find(d=>d.name==='死亡守望支援')?.enhancements||[];
 for(const m of r.units.flatMap(u=>u.members)){
  const c=db.card.get(m.cardId);
  if(!c||c.faction!=='space-marines')continue;
  if(!allowed.has(c.id))issues.push(m.name+' · 不属于'+who+'可用单位，请核对战团或支援条件');
  if(support(db,r,m)){
   if(c.keywords.includes('CHARACTER'))heroes++;else teams++;
   if(m.warlord)issues.push(m.name+' · 死亡守望支援角色通常不能担任主将');
   if(m.upgrades.some(e=>!allyUpgrades.some(a=>a.name.split(/[（(]/)[0]===e.name)))issues.push(m.name+' · 支援单位只能选死亡守望支援的强化')
  }
 }
 if(teams>1||heroes>1)issues.push('死亡守望支援最多加入一支杀戮小队及一名死亡守望角色');
 return issues
}
