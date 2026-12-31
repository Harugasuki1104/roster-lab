import {chosenTitles,detachmentTitle} from './enhancement-info.mjs';
import {memberTitle,modelTitle,profileTitle,keywordTitle,searchable} from './labels-zh.mjs';
import {eventInfo} from './tournament.mjs';
import {inAndroid} from './android.mjs';
import {traitList} from './trait-notes.mjs';
import {abilityView} from './ability-view.mjs';
import {cardCount} from './count-view.mjs';
import {editNav,cardBack} from './phone.mjs';
import {joinSelect} from './formation-view.mjs';
import {upgradeSelect} from './enhancement-view.mjs';
import {promoted} from './upgrades.mjs';
import {needsGod,deities,titans,harlequinLocked} from './allies.mjs';
import {SPACE,chapters,family,isMarine,support} from './chapters.mjs';
import {norm,count,simple,uniq} from './catalog.mjs';
import {rideLabel,rideLink} from './ride-view.mjs';
import {kitPanel} from './kit-view.mjs';
import {overDP} from './muster.mjs';
import {inspect} from './roster.mjs';
import {h,btn,options,sel,field,num,badge,title,warnings} from './html.mjs';
export {h,btn,options,sel,field,num,badge,title,warnings};
export function unitName(u){return u.members.map(memberTitle).join(' ＋ ')}
export function fact(s){return `<span class="fact" style="--fact:${({'帝皇禁军':'#96651c','火蜥蜴':'#24715b','帝国之拳':'#9d591f','黑暗天使':'#2d615f','黑色圣堂':'#44505b'})[s]||'#426584'}">${h(s)}</span>`}
export function rows(st){
 const {rs,query,filter,db}=st;
 const data=rs.map((r,i)=>{
  if(filter&&r.faction!==filter||!norm([r.name,r.faction,r.code,...r.det,...chosenTitles(db,r),...r.units.flatMap(u=>u.members.map(m=>m.name+' '+searchable(db.byId.get(m.pid)||{})))].join()).includes(norm(query)))return '';
  const a=inspect(db,r);
  return `<div class="rosterline">
   <button class="rlname" data-a="edit" data-v="${i}"><span>${fact(r.faction)}<b>${h(r.name)}</b></span>
   <small>${h(chosenTitles(db,r).join(' · ')||'尚未选择团策')}${a.alerts?'　<span class="warn">'+a.alerts+' 项待核</span>':''}</small></button>
   <span class="number ${a.total>r.limit?'warn':''}">${a.total} <small>/ ${r.limit}</small></span><span class="nunits">${r.units.length}<span class="phone"> 单位</span></span>
   <div class="actions">${['A','B'].map(k=>`<button data-a="${k}" data-v="${i}" aria-label="将${h(r.name)}设为 ${k} 方" class="${st[k]===r.id?'sel'+k:''}" aria-pressed="${st[k]===r.id}">${k}</button>`).join('')}<button data-a="more" data-v="${i}" class="ghost" aria-label="${h(r.name)}的更多操作">•••</button></div>
  </div>`
 }).join('');
 return data||`<div class="empty">${rs.length?'没有匹配的军表':'还没有军表，点击「新建军表」或「粘贴导入」。'}</div>`
}
export function pairing(st){
 const {db,rs}=st;
 return `<div class="pair panel"><div class="pairtop"><small>HEAD TO HEAD</small><h2>对局配对</h2><div class="pattern"></div></div>
 <div class="pad">${['A','B'].map((k,i)=>{
 const r=rs.find(x=>x.id===st[k]),a=r&&inspect(db,r);
 return `${i?'<div class="vs"><i></i>'+btn('switch','⇅　交换双方','','ghost')+'<i></i></div>':''}<div class="team">
 <div class="flex"><b class="token sel${k}">${k}</b><strong>${h(r?.faction||'待选军表')}</strong><span class="push">${a?a.total+' 分':''}</span></div>
 ${sel(k,[['','选择军表'],...rs.map((v,n)=>[v.id,(n+1)+' · '+v.name])],st[k],'aria-label="军表 '+k+'"')}
 <small>${r?r.units.length+' 个单位　·　'+a.models+' 个模型　·　'+a.dp+' DP':'点击军表行的 '+k+' 按钮加入'}</small>
 </div>`
 }).join('')}${btn('launch','生成攻防矩阵　→','','primary full')}</div></div>`
}
export function home(st,compare=false){
 const {rs,db}=st;
 return title(compare?'02　/　MATCHUP':'01　/　ROSTERS',compare?'攻防矩阵':'军表库 <span class="counter">'+rs.length+'</span>',btn('import','↓　粘贴导入')+btn('new','＋　新建军表','','primary'))+
 (compare?'':st.banner)+`<div class="layout"><div class="libpanel"><h2 class="phone pickheading">选择 A、B 双方</h2>
 <div class="filters">${field('query',st.query,'type="search" placeholder="搜索军表、编码、团策或单位" aria-label="搜索军表"')}${sel('filter',[['','全部阵营'],...uniq(rs.map(r=>r.faction))],st.filter,'aria-label="筛选阵营"')}</div>
 <section class="panel list"><div class="rosterline thead"><span>阵营 / 名称与团策</span><span>点数</span><span>单位</span><span>加入对局</span></div>
 <div id="rows">${rows(st)}</div></section></div>
 <aside>${pairing(st)}
 <div class="asideinfo"><span class="dot"></span><b>${h(db.packTitle)}</b><span class="push">${h(db.sourceVersion?'wh40kdc '+db.sourceVersion:db.points.date)}</span>
 <p>${inAndroid()?'军表保存在本机应用中。换机或卸载前，请从「备份与恢复」导出全部 JSON。':'军表仅保存在此浏览器。移动文件、更换浏览器或更新版本前，请先导出备份。'}</p></div></aside></div>`
}
function sectionTitle(section){
 const labels={'epic-hero':'史诗英雄','battleline':'战线','character':'人物','dedicated-transport':'专属运输载具','Every Model Has The Imperium Keyword':'帝国联军'};
 return Object.hasOwn(labels,section)?labels[section]:section
}
// The archive is read-only. Roster selection has its own draft and prices.
export function unitList(db,f,query,legends){
 const q=norm(query),items=db.units(f).filter(u=>!u.ally&&(legends||!u.legends)&&norm([searchable(u),u.section].join()).includes(q));
 return items.slice(0,180).map(u=>{
  const tags=(u.legends?badge('传奇'):'')+(u.cardId?'':badge('缺卡'));
  const sub=u.sectionEn!=='Units'?sectionTitle(u.section):'';
  return `<button class="picker" data-a="ref" data-v="${h(u.pid)}"><span><strong>${h(u.label)}　${tags}</strong><small>${h(u.en)}${sub?' · '+h(sub):''}</small></span><b>${u.costs[0]?.points??'—'} 分</b></button>`
 }).join('')+(items.length>180?'<p>请缩小搜索范围，当前仅展示前 180 项。</p>':items.length?'':'<div class="empty">没有匹配项</div>')
}
export function allyPanel(st,group=''){
 const {allies:a}=st.summary;
 const values=uniq(a.routes.map(u=>[u.ally.route,u.ally.route==='agents'?'帝国特勤':u.ally.label]),v=>v[0]);
 return `<div class="allybox"><div class="flex"><strong>联军额度</strong>${sel('allygroup',[['','全部联军'],...values],group,'class="push" aria-label="联军来源"')}</div>
 ${a.bars.map(t=>'<div>'+h(t)+'</div>').join('')}
 ${a.routes.some(u=>u.ally.route==='agents')?'<small>每名审判官可免一支审判庭特勤的随从名额，虚空旅者角色可免一支武装船兵。专属运输需合法乘员，所有单位照常计分。</small>':''}
 ${a.routes.length?'':'<p>当前主阵营和团策没有已解锁的联军。</p>'}
 ${a.routes.some(u=>u.ally.route==='pact')?'<small>恶魔契约按神祇分别检查非战线与战线的队数，先添加同神战线可避免临时超限。</small>':''}
 </div>`
}
function bilingual(name,en){
 return name!==en?'<b>'+h(name)+'</b><small class="original-term" lang="en">'+h(en)+'</small>':h(name)
}
export function cardView(db,entry,cardId=entry?.cardId){
 const c=db.card.get(cardId);
 const head=`<h2>${h(entry?.label||c?.name)}</h2><p>${h(entry?.en||c?.name)}${entry?.name&&entry.name!==entry.en&&entry.name!==entry.label?'　'+h(entry.name):''}</p>
 <div class="chips">${(entry?.costs||[]).map(t=>badge('第 '+t.from+' 队起 · '+t.n+' 模型 '+t.points+' 分')).join('')}</div>`;
 if(!c)return head+warnings(['此单位暂缺武器或属性数据。可以保存，须补齐数据卡后计算。']);
 const protection=c.invulnerableNotes?.map(s=>({'Against melee attacks only':'仅限近战','Against ranged attacks only':'仅限射击','4+ against melee attacks':'近战特保 4+'}[s]||s));
 return head+warnings([c.priceWarning,...(protection||[]).map(t=>'特保 · '+t)].filter(Boolean))+`<p class="unit-keywords">${c.keywords.map(t=>'<span>'+h(keywordTitle(t))+'</span>').join(' · ')}${db.localize?'<small lang="en">'+h(c.keywords.join(' · '))+'</small>':''}</p>
 <div class="scroll profile-table"><table><thead><tr><th>模型</th><th>M</th><th>T</th><th>Sv</th><th>特保</th><th>W</th><th>Ld</th><th>OC</th></tr></thead><tbody>${c.profiles.map(p=>`<tr><td>${bilingual(modelTitle(p.name||c.name),p.name||c.name)}</td>${[p.M,p.T,p.SV,p.inv!=null?(p.inv?p.inv+'+':'—'):c.invulnerable.join('/')||'—',p.W,p.LD,p.OC].map((v,i)=>'<td data-stat="'+['M','T','Sv','特保','W','Ld','OC'][i]+'">'+h(v)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
 <details class="card-weapons"><summary>武器档位<span>${c.weapons.length}</span><small>射程 · A · 命中 · S · AP · D</small></summary><div class="scroll weapon-table"><table><thead><tr><th>武器与关键词</th><th>射程</th><th>A</th><th>BS/WS</th><th>S</th><th>AP</th><th>D</th></tr></thead><tbody>${c.weapons.map(w=>`<tr><td>${bilingual(db.localize?profileTitle(w.name,c):db.wp.get(norm(w.name))||w.name,w.name)}${traitList(db.localize?c:null,w,'trait-label')}</td>${[w.range==='Melee'?'近战':w.range,w.A,w.BS_WS,w.S,w.AP,w.D].map((v,i)=>'<td data-stat="'+['射程','A',w.range==='Melee'?'WS':'BS','S','AP','D'][i]+'">'+h(v)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
 ${cardCount(c)}</details>
 ${abilityView(db,c,entry)}
 ${(c.options||[]).map(t=>'<p>'+h(t)+'</p>').join('')}<p>${c.url?'<a href="'+h(c.url)+'" target="_blank" rel="noopener noreferrer">查看原始卡片 ↗</a>':''}　${h(c.source)}${c.reviewSave?'　·　特保经同版资料交叉核对':''}</p>`
}
export function database(st){
 const {db,dbf,dbq,legend,ref}=st;const u=db.byId.get(ref)||db.units(dbf)[0];
 return title('03　/　ARCHIVE','资料库',btn('source','数据版本与范围'),db.points.factions.length+' 份阵营价目表　/　'+db.cards.length+' 张数据卡　/　'+db.cards.reduce((n,c)=>n+c.weapons.length,0)+' 个武器档')+
 `<div class="split archive"><section class="panel pad"><div class="flex">${armySelect(db,dbf,'dbf','dbchapter')}<label><input type="checkbox" data-field="legend" ${legend?'checked':''}> 含传奇</label></div>${field('dbq',dbq,'class="full" placeholder="中英文搜索单位" type="search"')}<div id="catalog" class="pickerlist">${unitList(db,dbf,dbq,legend)}</div></section>
 ${cardBack()}<section id="detail" class="panel pad">${cardView(db,u)}</section></div>`
}
function memberEditor(st,m,j){
 const {db,r}=st,c=db.card.get(m.cardId),entry=db.byId.get(m.pid),f=st.summary.cost.get(m);
 const ally=st.summary.allies.byPid.get(m.pid);
 const locked=!!ally||harlequinLocked(r,c)||!!c&&!c.keywords.includes('CHARACTER')&&!promoted(c,m,r.det)&&!titans(entry?.fid)||c?.keywords?.includes('OFFICIO ASSASSINORUM')||c?.anchor==='Jokaero-Weaponsmith';
 return `<article data-m="${j}" class="member ${j===st.j?'current':''}">
 <div class="flex member-head"><h2>${h(memberTitle(m))}</h2>${btn('card','数据卡',j,'link')}<b class="push">${f.value} 分</b>${btn('removeM','移除',j,'ghost danger')}</div>
 <div class="flex sub"><span>${h(c?.name||'尚未关联数据卡')}</span>${btn('rebind','重新绑定',j,'link')}<span class="push">第 ${f.ordinal} 队　基础 ${f.tier?.points??'待核'} ＋ 附加 ${f.bonus}</span></div>
 ${m.patron&&!ally&&c?.faction==='chaos-space-marines'?'<div class="allybox">恶魔印记 · '+h(m.patron)+'</div>':''}
 ${ally?'<div class="allybox">'+badge('联军 · '+ally.label)+'　'+(st.summary.allies.waived.has(m)?'此队免占随从名额，仍支付点数。':'联军不能担任主将。')+(ally.route==='pact'&&needsGod(c)?sel('patron',[['','选择神祇'],...deities],m.patron):'')+'</div>':''}
 <div class="flex space member-config"><label><input type="checkbox" data-field="warlord" ${harlequinLocked(r,c)?'title="丑角担任主将需要网道幽灵或巨蛇族群"':''} ${locked&&!m.warlord?'disabled':''} ${m.warlord?'checked':''}> 主将</label>
 ${joinSelect(st,m,j)}
 <label class="push manual-price">手填总分 ${field('override',m.override??'','type="number" min="0" max="10000" placeholder="自动"')}</label></div>
 ${upgradeSelect(st,m)}
 ${kitPanel(db,m)}
 </article>`
}
function rosterNotices(r,a,compact){
 const event=eventInfo(r)+(r.exampleChange?'<div class="allybox">演示版已调整　'+h(r.exampleChange)+'</div>':'');
 const allied=a.allies.byPid.size&&r.units.some(v=>v.members.some(m=>a.allies.byPid.has(m.pid)))?
  '<div class="allybox"><strong>联军</strong>　'+a.allies.bars.map(h).join('　 /　')+a.allies.notes.map(n=>'<div>'+h(n)+'</div>').join('')+'</div>':'';
 const notices=[...a.issues];
 for(const [i,u]of r.units.entries()){
  for(const m of u.members){
   const f=a.fits.get(m);
   if(f?.loose)notices.push('第 '+(i+1)+' 队 · '+memberTitle(m)+' · '+f.errors[0]+'（仍按当前配装计算）')
  }
  const vehicle=a.rides.byIndex.get(i);
  if(vehicle)for(const note of vehicle.notes)notices.push('第 '+(i+1)+' 队 · '+vehicle.title+' · '+note)
 }
 const info=event+warnings(notices)+allied;
 if(!compact||!info)return info;
 const labels=[notices.length?notices.length+' 项编军提示':'',allied?'联军额度':'',event?'军表来源':''].filter(Boolean);
 return `<details class="roster-notes"><summary class="${notices.length?'warn':''}">${labels.join(' · ')}</summary>${info}</details>`
}
export function editor(st,compact=false){
 const {db,r,i}=st,a=st.summary=inspect(db,r),line=a.lines[i],u=r.units[i];
 const left=r.limit-a.total,review=a.lines.filter(l=>l.warnings.length);
 return title(btn('home','←　军表库','','link')+'　/　'+h(r.faction),h(r.name),btn('settings','军表设置')+btn('raw','原文与导出')+btn('versus','加入对局 →','','primary'))+
 `<div class="summary"><div><strong class="${a.total>r.limit?'warn':''}">${a.total}</strong> / ${r.limit} 分</div><span>${r.units.length} 单位　·　${a.models} 模型</span><span>${a.dp} DP　·　${h(r.mission||'任务未选')}</span><span class="push">${h(chosenTitles(db,r).join(' / ')||'尚未选择团策')}</span>${btn('settings','调整团策','','link')}</div>
 ${rosterNotices(r,a,compact)}<div class="split editor">
 <aside class="panel pad"><div class="flex roster-head"><div><h2>单位列表</h2><small class="${left<0?'warn':''}">${left<0?'超出 '+(-left):'剩余 '+left} 分</small></div>
 ${review.length?btn('checkunit',review.length+' 队待核',review[0].index,'link warn'):''}
 ${btn('addunit','＋ 添加单位','','primary push')}</div>
 ${rideLink(a)}
 <div class="unitlist">${r.units.map((v,k)=>`<button class="picker ${i===k?'active':''}" data-a="unit" data-v="${k}"><span><strong>${h(unitName(v))}</strong><small>${a.rides.list.length?'第 '+(k+1)+' 队 · ':''}${v.members.some(m=>a.allies.byPid.has(m.pid))?'联军　':''}${v.members.some(m=>m.warlord)?'★ 主将　':''}${v.members.length>1?'联合　':''}${v.members.reduce((s,m)=>s+count(m.models),0)} 模型　${a.lines[k].warnings.length?'<span class="warn">待核对</span>':''}</small>${rideLabel(a,k)?'<small class="ride-tag">'+h(rideLabel(a,k))+'</small>':''}</span><b>${a.lines[k].points} 分</b></button>`).join('')||'<div class="start-list"><b>还没有单位</b><p>点「添加单位」可一次选多队。<br>加入后点单位名称，可调整配装和编组。</p></div>'}</div></aside>
 <div class="unitpage">${editNav(st,u)}${u?`<div class="flex unitbar"><small class="tag">单位 / ${String(i+1).padStart(2,'0')}</small><span class="push"></span>${btn('up','↑')+btn('down','↓')+btn('duplicate','复制单位')+btn('del','删除单位','','danger')}</div>
 ${rideLink(a,i)}${warnings(line.warnings)}${u.members.map((m,j)=>memberEditor(st,m,j)).join('')}`:`<div class="panel empty newunit"><h2>从第一个单位开始</h2><p>添加角色和护卫后，可使用「联合 / 拆分」将其编入同一队。</p>${btn('addunit','＋ 添加单位','','primary')}</div>`}</div></div>`
}
function armySelect(db,value,primary='faction',secondary='chapter'){
 const current=family(value);
 return `<label class="choose">阵营 ${sel(primary,uniq([...(db.families.includes(current)?[]:[current]),...db.families]),current,'aria-label="阵营"')}</label>${current===SPACE?`<label class="choose">战团 ${sel(secondary,[[SPACE,'通用（未指定）'],...chapters.filter(n=>db.allNames.includes(n))],value,'aria-label="战团"')}</label>`:''}`
}
export function setup(st){
 const {db,r}=st,dets=db.detachments(r.faction),selected=dets.filter(d=>r.det.includes(d.name));
 const dp=selected.reduce((sum,d)=>sum+d.dp,0);
 const ms=uniq([...selected.flatMap(d=>d.missions),r.mission].filter(Boolean));
 const invalid=r.det.filter(n=>!dets.some(d=>d.name===n));
 const common=new Set(db.detachments(SPACE).map(d=>d.name));
 const own=isMarine(r.faction)?dets.filter(d=>!common.has(d.name)):[];
 function check(d){
  const checked=r.det.includes(d.name),conflict=!checked&&d.unique&&selected.some(v=>v.unique===d.unique);
  const reason=conflict?'与已选团策同属「'+d.unique+'」':!checked&&overDP(r.limit,[...selected,d])?'剩余 DP 不足':'';
  return `<label class="det ${reason?'locked':''}" title="${h(reason||d.en)}"><input type="checkbox" data-field="det" value="${h(d.name)}" ${checked?'checked':''} ${reason?'disabled':''}><span>${h(detachmentTitle(d))}　<b>${d.dp} DP</b><small>${h(d.missions.join('、'))}　${h(d.unique)}</small>${reason?'<small class="phone why-locked">'+h(reason)+'</small>':''}</span></label>`
 }
 const titan=titans(db.factions(r.faction)[0]?.id);
 const heading=r.faction===SPACE?'星际战士通用团策':isMarine(r.faction)?'可用通用团策':'可选团策';
 return `<div class="flex space setupname">${field('name',r.name,'class="grow" maxlength="100" aria-label="军表名称"')}<label>上限 ${num('limit',r.limit,99999)}</label></div>
 <div class="flex space setupfaction">${armySelect(db,r.faction)}</div>
 <div id="detachments">${r.legacyFaction?warnings(['原记录「猩红之拳」没有独立编军选项。保存后将按当前所选战团校验。']):''}
 ${invalid.length?'<div class="notice">以下原团策与当前编军选项冲突，请移除或更换战团<div class="flex">'+invalid.map(d=>btn('unselect',h(d)+' ×',d,'danger')).join('')+'</div></div>':''}
 ${titan?'<div class="allybox"><strong>任务　占领与坚守</strong><br>泰坦军团本阵无需选择团策。请从本阵泰坦中指定主将。</div>':`<div class="flex space"><strong>任务与团策　·　${dp}${r.limit<=1000?(dp===3&&selected.length===1?' / 3（单团策）':' / 2'):r.limit<=2000?' / 3':''} DP</strong>${sel('mission',[['','选择任务'],...ms],r.mission,'aria-label="任务"')}</div>
 ${r.faction===SPACE?'<p>未指定战团时只显示通用单位和团策。如需伏尔甘或铸造之父的探寻者，请在上方选择火蜥蜴。</p>':''}
 ${own.length?'<h3>'+h(r.faction)+'专属团策</h3><div class="dets preferred">'+own.map(check).join('')+'</div>':''}
 <h3>${heading}</h3><div class="dets">${dets.filter(d=>!own.includes(d)).map(check).join('')}</div>`}
 ${r.det.includes('死亡守望支援')?'<p>支援上限为一支死亡守望杀戮小队和一名死亡守望角色。默认不能担任主将，且只可携带该团策强化。</p>':''}
 <p>变更阵营或战团会保留已有单位和仍适用的团策。请核对编组、强化和联军限制。</p></div>`
}
