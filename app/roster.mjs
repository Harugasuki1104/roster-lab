import {inspectRides} from './transport.mjs';
import {readDetachments,chosenTitles} from './enhancement-info.mjs';
import {recoverIndent} from './flat-import.mjs';
import {formationContext} from './formation.mjs';
import {availableUpgrades,upgradeStatus,promoted} from './upgrades.mjs';
import {fitMember} from './kit-fit.mjs';
import {repairOptions} from './kit-edit.mjs';
import {musterChecks,overDP} from './muster.mjs';
import {alignAllies,allyStatus,titans} from './allies.mjs';
import {normalizeArmy,chapterChecks,isMarine} from './chapters.mjs';
import {refreshCosts,stamp} from './snapshot.mjs';
import {parseRoster,matchMember} from './importer.mjs';
import {norm,findProfile,count,simple,number} from './catalog.mjs';
import {uuid} from './library.mjs';
export function empty(name,faction,limit=2000){return {id:uuid(),name,faction,limit,det:[],mission:'',code:'',source:'',units:[],warnings:[],modified:Date.now()}}
export function fromText(db,text){
 if(text.length>150000)throw Error('单份军表请控制在 15 万字内');
 const raw=parseRoster(text,db);
 if(!raw.units.length)throw Error('没有找到单位。请包含“单位名称(分数分)”以及配装明细。');
 const line=raw.detachment||'',mission=line.match(/[（(]([^()（）]*?)[）)]\s*[（(]\s*\d+\s*DP/i);
 const r=empty(raw.name||'未命名军表',raw.faction||'未识别',number(text.match(/(?:突击|突袭|大战|入侵|突袭战|打击部队|全面战争)\s*[（(](\d+)[）)]/)?.[1])||2000);
 r.source=text;r.code=raw.code||'';r.declared=raw.points;r.warnings=raw.warnings;
 r.det=readDetachments(db,r,simple(line.replace('内环打击部队','内环特遣队')));r.mission=mission?.[1]||'';
 r.units=raw.units.map(u=>({members:u.members.map(x=>{
  // 角色可能同时见于特勤、死亡守望支援或主军。文本附上来源，JSON 使用独立价目 ID。
  const tagged=x.name.match(/〔(帝国特勤|死亡守望支援|本阵)〕$/);
  if(tagged)x.name=x.name.slice(0,-tagged[0].length).trim();
  const matches=db.available(r.faction,r.det,true).filter(v=>[v.name,v.label,v.en,...(v.alt||[])].some(k=>norm(k)===norm(x.name)));
  const routes={'帝国特勤':'agents','死亡守望支援':'watch','本阵':'home'};
  const preferred=tagged?matches.find(v=>(v.ally?.route||'home')===routes[tagged[1]]):null;
  const hinted=preferred||db.resolve(r.faction,x.name,null,r.det,x.items);
  recoverIndent(db,r,x,hinted);
  const match=matchMember({...x,cardId:hinted?.cardId},hinted?.fid||r.faction,db.cards,db.aliases),entry=db.resolve(r.faction,x.name,match.cardId,r.det);
  const cardId=match.cardId||entry?.cardId||'',c=db.card.get(cardId);
  const models=x.items.filter(it=>it.kind==='model').map(it=>({name:it.name,count:it.count,profile:findProfile(c,it.name)}));
  if(!models.length)models.push({name:x.name,count:1,profile:0});
  const notes=[...match.warnings];
  if(tagged&&!preferred)notes.push('原编制来源'+tagged[0]+'未解锁，请核对团策或重新绑定');
  else if(!tagged&&matches.filter(v=>!v.legends).some(v=>v.ally?.route==='agents')&&matches.some(v=>!v.legends&&v.ally?.route!=='agents'))notes.push('此名称可选多个来源，请核对数据卡或重新绑定为帝国特勤');
  const gear=match.loadout.map(g=>({...g,charge:g.charge||0,carrier:g.carrier||'',unknown:!g.indices.length&&g.note!=='非攻击装备'&&!db.aliases.auxiliary.includes(g.name)}));
  return {name:x.name,role:x.role==='领袖'?'领导':x.role||'',cardId,pid:entry?.pid||'',warlord:!!x.warlord,original:x.points,override:null,models,gear,upgrades:x.upgrades.map(e=>({...e,name:e.name==='不屈荣誉'?'坚毅荣耀':e.name,points:e.points||0})),notes}
 })}));
 return stamp(db,refreshCosts(db,alignAllies(db,normalizeArmy(db,r))))
}
export function price(u,n,ordinal=1,models=[]){
 const tiers=(u?.costs||[]).filter(v=>v.from<=ordinal);
 const start=Math.max(...tiers.map(v=>v.from)),eligible=tiers.filter(v=>v.from===start).sort((a,b)=>a.n-b.n);
 if(u?.en==='Wolf Guard Headtakers'&&n===6){
  const dogs=models.some(p=>/hunting wolf|狩猎野狼/i.test(p.name));
  return eligible.find(v=>v.n===6&&/Hunting Wolves/i.test(v.labelEn)===dogs)||null
 }
 return eligible.find(v=>v.n>=n)||null
}
export function members(r){return r.units.flatMap(u=>u.members)}
export function enhancements(db,r){return availableUpgrades(db,r)}
export function inspect(db,r){
 let total=0,models=0;const seen=new Map(),fits=new Map(),cost=new Map(),issues=[],lines=[],rules=db.detachments(r.faction),selected=rules.filter(d=>r.det.includes(d.name)),enh=enhancements(db,r);
 const formation=formationContext(db,r);
 const titan=titans(db.factions(r.faction)[0]?.id);
 const dp=selected.reduce((s,d)=>s+d.dp,0);
 issues.push(...chapterChecks(db,r),...musterChecks(db,r,enh,titan,promoted));
 if(!isMarine(r.faction)&&selected.length!==r.det.length)issues.push('有团策未能对应当前阵营');
 if(!titan&&overDP(r.limit,selected))issues.push('团策合计 '+dp+' DP，超过战斗规模上限');
 if(titan&&r.mission!=='占领与坚守')issues.push('泰坦军团本阵固定使用占领与坚守');
 if(titan&&r.det.length)issues.push('泰坦军团本阵不选团策');
 const keys=selected.map(d=>d.unique).filter(Boolean);
 if(new Set(keys).size!==keys.length)issues.push('含同一唯一分类的团策，请核对');
 if(!titan&&(!r.mission||!selected.some(d=>d.missions.includes(r.mission))))issues.push('请选择已选团策支持的任务');
 if(members(r).filter(m=>m.warlord).length!==1)issues.push('军表应指定一名主将');
 for(const [i,u] of r.units.entries()){
  const joint=formation.errors(u.members),warnings=joint.slice();
  let points=0;
  for(const m of u.members){
   const entry=db.byId.get(m.pid),c=db.card.get(m.cardId),n=count(m.models),ordinal=(seen.get(m.pid)||0)+1;seen.set(m.pid,ordinal);
   const tier=price(entry,n,ordinal,m.models);
   const bonus=m.upgrades.reduce((s,e)=>s+e.points,0)+m.gear.reduce((s,g)=>s+g.count*g.charge,0);
   const calc=tier?tier.points+bonus:null,value=m.override??calc??m.original??bonus;
   cost.set(m,{value,calc,bonus,ordinal,tier});points+=value;models+=n;
   const err=s=>warnings.push(m.name+' · '+s);
   if(c?.priceWarning)err(c.priceWarning);
   if(!n)err('缺少模型');if(!tier)err('无法按当前编制自动定价，暂取手填或导入分数');
   if(tier&&tier.n!==n)err('按 '+tier.n+' 人档计价，请核对编制');
   const fit=fitMember(db,m);fits.set(m,fit);
   if(c&&entry&&!fit.ok){
    for(const failure of fit.errors)err(failure);
    const fixes=fit.loose?[]:repairOptions(db,m);
    if(fixes.length)err('可修正为「'+fixes.slice(0,3).map(x=>x.label).join('」或「')+'」')
   }
   if(m.gear.some(g=>g.carrier&&g.carrier!=='*'&&!m.models.some(p=>p.name===g.carrier)))err('部分装备仍指向已删除的模型');
   if(m.override!=null)err('已手动指定分数');
   if(m.original!=null&&m.original!==value)err('原表 '+m.original+' 分，现为 '+value+' 分');
   if(!c)err('需要绑定数据卡');
   if(c?.profiles?.length>1&&m.models.some(p=>!c.profiles[p.profile]))err('请选择模型防御档');
   if(c?.anchor!=='Tomb-Citadel-Walls'&&c?.weapons.length&&!m.gear.some(g=>g.indices.length))err('没有绑定攻击武器');
   if(m.gear.some(g=>g.unknown))err('有装备未识别');
   if(m.notes.length)err(m.notes.join('；'));
  }
  total+=points;lines.push({index:i,warnings,points,joint});
 }
 if(total>r.limit)issues.unshift('超过分数上限 '+(total-r.limit)+' 分');
 const allies=allyStatus(db,r,cost);
 const upgrades=upgradeStatus(db,r,enh,allies,total);
 for(const [i,u]of r.units.entries())for(const m of u.members)for(const note of upgrades.rows.get(m)||[]){
  const msg=m.name+' · '+note;
  if(!lines[i].warnings.includes(msg))lines[i].warnings.push(msg)
 }
 issues.push(...allies.bad,...upgrades.issues);
 const rides=inspectRides(db,r,{fits,upgrades});
 for(const v of rides.list)lines[v.i].warnings.push(...v.notes);
 for(const b of rides.byRider.values())lines[b.i].warnings.push(...b.notes);
 return {total,limit:r.limit,models,cost,fits,formation,upgrades,issues,lines,dp,allies,rides,alerts:issues.length+lines.reduce((s,l)=>s+l.warnings.length,0)}
}
export function toText(db,r){
 const summary=inspect(db,r),out=[r.name+'('+summary.total+'分)',r.code?'编码：'+r.code:'',r.faction,chosenTitles(db,r).join(',')+'('+r.mission+')('+summary.dp+'DP)','突击('+r.limit+')'];
 for(const [i,u] of r.units.entries()){
  out.push('','-------------------',u.members.length>1?'联合单位：'+(i+1):'其他单位');
  for(const m of u.members){
   const origin=summary.allies.byPid.get(m.pid)?.route;
   const peers=db.available(r.faction,r.det,true).filter(v=>[v.name,v.en,v.label,...(v.alt||[])].some(k=>norm(k)===norm(m.name)));
   const label=peers.some(v=>v.ally?.route==='agents')&&peers.some(v=>v.ally?.route!=='agents')?'〔'+(origin==='agents'?'帝国特勤':origin==='watch'?'死亡守望支援':'本阵')+'〕':'';
   out.push(m.name+label+(m.warlord?'(主将)':'')+'('+summary.cost.get(m).value+'分)');
   if(m.role)out.push('进行联合的单位：'+m.role);
   for(const e of m.upgrades)out.push('强化：'+(summary.upgrades.held.get(e)?.title||e.name)+'；分数：'+e.points);
   out.push('单位组成：');
   for(const [j,p] of m.models.entries()){
    out.push('\t· '+p.count+'x '+p.name);
    for(const g of m.gear.filter(g=>g.bin!=null?g.bin===j:g.carrier===p.name||!j&&!m.models.some(x=>x.name===g.carrier)))out.push('\t\t· '+g.count+'x '+g.name+(!g.carrier?'〔全队〕':'')+(g.charge?'('+g.charge+'分)':''))
   }
  }
 }
 return out.join('\n')
}
