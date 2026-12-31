import {memberTitle} from './labels-zh.mjs';
import {h,options,warnings} from './html.mjs';
import {count} from './catalog.mjs';
import {sourceCredit} from './source-panel.mjs';
import {resultPane} from './duel-chart.mjs';

const btn=(key,label,v='',cls='',extra='')=>`<button data-pk="${key}" data-v="${h(v)}" class="${cls}" ${extra}>${h(label)}</button>`;
const segment=(op,rows,val,cls='')=>`<div class="pk-seg ${cls}">${rows.map(([k,title])=>btn(op,title,k,'','aria-pressed="'+(String(k)===String(val))+'"')).join('')}</div>`;
const stage=[['both','远程＋近战'],['shoot','远程'],['fight','近战'],['snap','警戒']];
function team(side,u,i){
 const {r,origin}=side,name=i?'防守方':'进攻方',tag=i?'B':'A',ms=r?.units[0].members;
 return `<section class="pk-team pk-team-${tag}" aria-label="${name}">
 <div class="pk-team-title"><b><span>${tag}</span>${name}</b>${r?btn('pick','更换',i,'link','aria-label="更换'+name+'"'):'<small>待选择</small>'}</div>
 ${!r?`<button class="pk-pick" data-pk="pick" data-v="${i}" aria-label="选择${name}单位"><span>＋</span>选择单位</button>`:
 `<div class="pk-members">${ms.map((m,j)=>`<div>
 <button data-pk="kit" data-v="${i}:${j}" title="修改${h(memberTitle(m))}人数与配装"><b>${h(memberTitle(m))} × ${count(m.models)}</b><small>${h([m.role,...(u?.upgradeNames?.[j]||m.upgrades.map(x=>x.name))].filter(Boolean).join(' · '))}</small></button>
 ${btn('remove','×',i+':'+j,'pk-x','aria-label="移除'+h(memberTitle(m))+'"')}</div>`).join('')}</div>
 <small class="pk-origin">${h([r.faction,(u?.points??'—')+' 分',origin].filter(Boolean).join(' · '))}</small>
 <div class="pk-team-ops">${btn('kit','人数与配装',i)}${btn('dets','团策与强化',i)}</div>`}
 ${btn('join','＋ 新增联合单位',i,'pk-join',(r&&ms.length<4?'':'disabled ')+'aria-label="'+name+'新增联合单位"')}</section>`
}
function toggle(group,key,label,on,tip=''){
 return `<label class="pk-toggle" title="${h(tip)}"><input type="checkbox" data-pk-field="${group}:${key}" ${on?'checked':''}><span>${h(label)}${tip?'<small>'+h(tip)+'</small>':''}</span></label>`
}
function choice(group,key,title,values,value,text=false){
 return `<label class="pk-selector"><span>${h(title)}</span><select data-pk-field="${group}:${key}" ${text?'data-word':''} aria-label="${h(title)}">${options(values,value)}</select></label>`
}
const plus=n=>Array.from({length:n},(_,j)=>j+1);
const threshold=n=>plus(n-1).map(x=>[x+1,(x+1)+'+']);
function manual(o,def,section){
 const group=def?'defend':'attack',m=o[group];
 const select=(key,title,values,label='默认',text=false)=>choice(group,key,title,[[text?'':0,label],...values],m[key]??(text?'':0),text);
 const check=(key,label)=>toggle(group,key,label,!!m[key]);
 const rr=[['once','每阶段首个失败'],['failed','全部失败'],...plus(6).map(i=>[String(i),'所有 '+i+' 点']),['7','所有非暴击']];
 const crit=threshold(6),delta=[[-1,'−1'],[0,'无'],[1,'＋1']];
 const selector=(key,title)=>choice(group,key,title,delta,m[key]||0);
 const entries=def?
  select('toughness','韧性 T',plus(20),'原卡')+select('save','护甲 SV',[...threshold(6),[7,'7+']],'原卡')+
  select('inv','特殊豁免',[...crit,[7,'无特保']],'原卡')+select('fnp','不怕疼',[...crit,[7,'无通用不怕疼']],'原卡')+
  select('reduce','额外减伤',plus(3),'无')+select('soften','削弱 AP',plus(3),'无')+check('hitPenalty','来袭命中 −1')+check('woundPenalty','来袭造伤 −1'):
  section==='hit'?select('hitRR','命中重掷',rr,'无额外重掷',true)+selector('hit','命中修正')+select('hitCrit','暴击命中',crit)+
   choice('attack','indirect','间接射击',[[0,'按可见'],[4,'1–3 失败'],[6,'1–5 失败']],m.indirect||0)+check('torrent','自动命中')+check('ignoreCover','无视掩体'):
  section==='wound'?select('woundRR','造伤重掷',rr,'无额外重掷',true)+selector('wound','造伤修正')+select('woundCrit','暴击造伤',crit)+
   select('strength','力量修正',[[-2,'−2'],[-1,'−1'],[1,'＋1'],[2,'＋2'],[3,'＋3']],'无')+
   select('anti','针对目标',[['vehicle','载具'],['monster','凶兽'],['infantry','步兵'],['fly','飞行'],['psyker','灵能者'],['character','角色'],['mounted','骑乘'],['daemon','恶魔'],['titanic','泰坦尼克'],['walker','步行机甲']],'无',true)+select('antiAt','针对性暴击',crit,'未选')+check('lance','骑枪'):
   select('attacks','每件额外 A',[1,2,3,'D3'],'无')+select('damage','每次额外 D',[1,2,3,4,5,6,'D3','D6'],'无')+
   select('sustain','指定连击',[1,2,3,'D3'],'原卡')+select('blast','远程爆炸',plus(3),'原卡')+select('pierce','增强 AP',plus(3),'无')+
   check('lethal','致命一击')+check('dev','毁灭伤害')+check('ignoreInv','无视特保');
 const size=Object.values(m).filter(Boolean).length;
 return `${!def?segment('manual',[['hit','命中技能'],['wound','造伤技能'],['weapon','武器技能']],section,'pk-third'):''}
 <div class="pk-fields">${entries}</div>
 <p class="pk-sub">${def?'指定防御属性会覆盖全队同项数值，额外减伤与原有减伤叠加。':'作用于所有参战武器。重掷同一枚骰至多一次。指定连击会取代原值，针对性需要同时选择目标和暴击门槛。'}</p>
 ${size?btn('clearManual','清除本方 '+size+' 项手动修正',group,'link'):''}`
}
function rules(engine,def){
 const {rules,o}=engine;
 const rows=[['通用条件',0],['阵营与团策',1],['单位技能与计谋',2],['防御条件',3]];
 return rows.filter(([,g])=>def===(g===3)).map(([title,g])=>{
  const list=rules.filter(t=>t.g===g);
  if(!list.length)return '';
  return `<h3>${title}</h3><div class="pk-fields pk-rules">${list.map(({k,title,txt})=>toggle('rule',k,title,o[k],txt)).join('')}</div>`
 }).join('')+
 `<h3>指挥重掷</h3><div class="pk-fields">${def?toggle('rule','defCP','防守 · 1 CP',o.defCP,'每阶段首个可重掷的失败豁免。'):
 o.phase==='snap'?'<small>警戒已使用计谋。</small>':toggle('rule','atkCP','进攻 · 1 CP',o.atkCP,'每阶段一次，优先消耗免费重掷。')+
 choice('rule','cpChoice','重掷对象',[['wound','失败造伤'],['hit','失败命中']],o.cpChoice,true)}</div>`
}
function weapons(engine,open){
 const {a,o,active}=engine;
 const rows=a.weapons.filter(w=>!(w.overcharge&&!o.plasma||w.alternate&&o.plasma)&&
  (o.phase==='both'||(o.phase==='fight')===!w.r)).sort((x,y)=>Number(!x.r)-Number(!y.r));
 if(!rows.length)return '<p class="pk-sub">此阶段没有武器，可改换阶段或配置。</p>';
 const on=rows.filter(active);
 return `<details class="pk-weapons" ${open?'open':''}><summary>进攻武器 <b>${on.length} / ${rows.length} 组</b>
 <small>${h(on.map(w=>w.n+'×'+w.name).join('　')||'没有可用武器')}</small></summary>
 <p class="pk-sub">调整本轮攻击件数和同阶段结算顺序。换装和档位请点上方「人数与配装」。</p>
 ${rows.map((w,i)=>{
  const idx=w.idx,p=w.hunter&&(engine.t.monster||engine.t.vehicle)?w.hunter:w;
  const menu=a.primary?.[w.primarySlot];
  const cause=!w.n?'不参战':active(w)?'':w.r>0&&!w.mapShot&&w.r<o.dist?'超出射距':'条件未满足';
  const control=(op,name,aria,off)=>btn(op,name,idx,'',(off?'disabled ':'')+'aria-label="'+h(w.name+' '+aria)+'"');
  return `<div class="pk-gun${cause?' off':''}"><div>
   ${menu?`<label class="pk-hand">${h(menu.model)} · 近战主武器<select data-pk-field="mainhand:${w.primarySlot}" aria-label="${h(menu.model)}的近战主武器">${options(menu.choices.map(([z],k)=>[k,z.name+(z.grantedBy?' · 强化':'')]),menu.index)}</select></label>`:''}
   <b>${h(w.name)}${w.extraAttack?' · 额外攻击':''} ${cause?'<small>'+cause+'</small>':''}</b>
   ${w.en&&w.en!==w.name?'<small class="pk-weapon-en" lang="en">'+h(w.en)+'</small>':''}
   <small>${h(w.r?w.mapShot?'全场':w.r+'″':'近战')}　A ${h(p.a)}　${p.torrent?'自动':(w.r?'BS ':'WS ')+p.bs+'+'}　S ${p.s}　AP ${-p.ap}　D ${h(p.d)}</small></div>
   <div class="pk-counter">${control('up','↑','上移',!i||!rows[i-1].r!==!w.r)}${control('down','↓','下移',i===rows.length-1||!rows[i+1].r!==!w.r)}
   ${control('less','−','减少',!w.n)}<b>${w.n}</b>${control('more','＋','增加',w.n>=w.limit)}</div></div>`
 }).join('')}${btn('restoreGuns','恢复全部件数与顺序','','link')}</details>`
}
function defense(t){
 return `<div class="pk-defense"><b>韧性 T${t.t} · ${t.count} 个模型 · ${t.hp} 血</b>
 ${t.models.map(([n,hp,sv,iv,fn,mf,pf,dr])=>`<small>${n} × ${hp} 血　SV ${sv}+　${iv?iv+'++':'无特保'}　${fn?fn+'+++':''} ${mf?'致命伤 '+mf+'+++':''} ${pf?'灵能 '+pf+'+++':''} ${dr?'减伤 '+dr:''}</small>`).join('')}
 <small>以上为本队基础防护，按护卫、辅助、领导依次分配。手动和阶段修正另计。</small></div>`
}

function scope(plan){
 return `<details class="pk-scope"><summary>计算范围与未覆盖的规则</summary>
 <p class="pk-sub">双方以满编参战，假定目标可见且近战均已接敌。射击先于近战。不模拟移动、反击、危险自损、复活或后续补员。额外计谋可能占用同阶段的指挥重掷。多个效果的适用条件需按当轮局面确认。</p>
 ${plan.pair.map(u=>u?' <b>'+h(u.long)+'</b><p class="pk-sub">'+h(u.coverage||'按档位和已支持的关键词计算。').replaceAll('\n','<br>')+'</p>':'').join('')}
 ${warnings(plan.messages)}</details>`
}
export function duelView(db,vm){
 const {sides,plan,result,mode,tab,section,sub,gunOpen}=vm,{engine}=plan;
 const def=tab===1,o=engine?.o||vm.state,flags=engine?engine.rules.filter(k=>o[k.k]).length+(+o.atkCP)+(+o.defCP):0;
 const extras=[o.attack,o.defend].reduce((s,x)=>s+Object.values(x).filter(Boolean).length,0);
 const err=plan.errors.map(e=>e.replace(/^A · /,'进攻方 · ').replace(/^B · /,'防守方 · '));
 const run=btn('run','开始 PK','','primary pk-start',engine?'':'disabled');
 const content=engine?`${segment('side',[[0,'进攻方设置'],[1,'防守方设置']],tab,'pk-sides')}
 ${def?defense(engine.t):weapons(engine,gunOpen)}
 ${segment('section',[['rules','规则修正'+(flags?' · '+flags:'')],['manual','手动修正'+(extras?' · '+extras:'')]],section)}
 ${section==='rules'?rules(engine,def):manual(o,def,sub)}
 ${scope(plan)}`:err.length?warnings(err):'<p class="pk-sub">选好双方后，可调整进攻武器、技能和防御属性。</p>';
 return `<div id="duel">
 <div class="pk-head"><div><h1>单位 PK</h1><p>直接选两支单位，或从军表库复制编组。此处调整不改动原军表。</p></div>
 <div>${vm.previous?btn('undo','撤销重置','','link'):sides.some(s=>s.r)?btn('clear','重置','','link'):''}${engine?run:''}</div></div>
 <div class="pk-pair">${team(sides[0],plan.pair[0],0)}
 <button class="pk-swap" data-pk="swap" title="交换攻守" aria-label="交换攻守" ${sides.some(s=>s.r)?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16l-4-4M20 17H4l4 4"/></svg></button>
 ${team(sides[1],plan.pair[1],1)}</div>
 <div class="pk-body"><section class="pk-box pk-settings">
 <div class="pk-stage">${segment('phase',stage,o.phase)}
 ${o.phase==='fight'?'':`<label>射距 <input type="number" inputmode="decimal" aria-label="射距（英寸）" min="0" step="0.5" max="999" data-pk-field="rule:dist" value="${o.dist}">″</label>`}</div>
 ${content}
 <div class="pk-actions">${btn('clearMods','重置修正','','link',engine?'':'disabled')}${run}</div>
 </section>
 <section class="pk-box pk-results" id="pk-results" aria-label="本轮结果">${resultPane(result,mode,!!engine)}</section></div>
 <div class="pk-foot">${h(db.packTitle||db.points.version)}${db.communityData?'　'+sourceCredit()+' · © 2026 Alpaca Software 与 40kdc 社区贡献者 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 本机转换与修正':''}</div>
 </div>`
}
