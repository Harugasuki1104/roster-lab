function cpTitle(s){return (s.atkCP?' · 攻方重掷'+(s.cpChoice==='hit'?'命中':'造伤'):'')+(s.defCP?' · 守方重掷豁免':'')}
function cpPanel(x,o){
 if(!o.atkCP&&!o.defCP||!x.cpLog.length)return '';
 const row=(s,block,p)=>'<span>'+s+'　'+(block?'<em>停用 · '+block+'</em>':'使用概率 <b>'+percent(p)+'</b>')+'</span>';
 return '<div class="cpReport">'+x.cpLog.map(c=>'<div><strong>'+c.kind+'</strong>'+(o.atkCP?row('攻方重掷'+(o.cpChoice==='hit'?'命中':'造伤'),c.blockA,c.rateA):'')+(o.defCP?row('守方重掷豁免',c.blockD,c.rateD):'')+'</div>').join('')+'</div>'
}
for(const k of ['atkCP','defCP'])$(k).onclick=()=>{state[k]=!state[k];stale='';redraw()};
$('cpChoice').onchange=()=>{state.cpChoice=$('cpChoice').value;state.atkCP=true;stale='';redraw()};
function highlight(i,j){
 for(const x of $('matrix').querySelectorAll('.line'))x.classList.remove('line');
 for(const x of $('matrix').querySelectorAll('[data-row="'+i+'"],[data-col="'+j+'"]'))x.classList.add('line')
}
// Menus contain only ordinary melee profiles of a single model. The
// ranged entries and all additional attacks stay in place on a switch.
function primaryControls(a,o){
 if(!a.primary?.length||!['fight','both'].includes(o.phase))return;
 const container=document.createElement(a.primary.length>3?'details':'section');
 container.className='primary-controls';
 const caption=document.createElement(a.primary.length>3?'summary':'b');
 caption.textContent='近战主武器'+(a.primary.length>1?' · '+a.primary.length+' 个模型可选':'');
 container.append(caption);
 const tip=document.createElement('p');
 tip.textContent='每个模型选一把，额外攻击自动加入。切换会重算本单位对全部目标的结果，不改写原军表。';
 container.append(tip);
 for(const [i,row] of a.primary.entries()){
  const line=document.createElement('label'),name=document.createElement('span'),sel=document.createElement('select');
  name.textContent=row.model;line.append(name,sel);
  sel.setAttribute('aria-label',row.model+'的近战主武器');
  sel.dataset.primary=i;
  const stat=document.createElement('small');
  row.choices.forEach(([w],j)=>{
   const opt=document.createElement('option');opt.value=j;opt.textContent=w.name+(w.grantedBy?' · 强化':'');sel.append(opt);
   if(j===row.index)stat.textContent='A '+w.a+'　WS '+w.bs+'+　S '+w.s+'　AP '+(w.ap?'−'+w.ap:0)+'　D '+w.d
  });
  sel.value=row.index;
  sel.onchange=()=>{
   const chosen=+sel.value,weapons=row.choices[chosen],idx=a.weapons.findIndex(w=>w.primarySlot===i);
   if(idx<0||!weapons?.length)return;
   a.weapons=a.weapons.filter(w=>w.primarySlot!==i);
   a.weapons.splice(idx,0,...weapons);row.index=chosen;
   const open=container.open;
   stale='';redraw();
   const active=$('inspector').querySelector('.primary-controls');
   if(active&&open)active.open=true;
   active?.querySelector('[data-primary="'+i+'"]')?.focus({preventScroll:true})
  };
  line.append(stat);container.append(line)
 }
 $('inspector').querySelector('.metricbar').after(container)
}
function updateSelection(){
 const [i,j]=pick,cell=$('m'+i+'-'+j);
 for(const x of $('matrix').querySelectorAll('.picked,.selected')){x.classList.remove('picked','selected');x.removeAttribute('aria-current')}
 cell.classList.add('picked');cell.setAttribute('aria-current','true');
 for(const x of $('matrix').querySelectorAll('[data-row="'+i+'"],[data-col="'+j+'"]'))x.classList.add('selected');
 const [a,t]=state.dir==='A'?[arr[i],cols[j]]:[cols[j],arr[i]];
 const o=live(),x=calculate(a,t,o,true),p=pinned?.grid[i][j];
 $('readout').innerHTML='<div class="rowtitle">'+icon('target')+a.short+icon('arrow')+t.short+'</div>'+(x.contact?'<span>扣血 <strong>'+fmt(x.dmg)+'</strong> / '+t.hp+'</span><span>击杀 <strong>'+fmt(x.kills)+'</strong> / '+t.count+'</span><span>灭队 <strong>'+percent(x.wipe)+'</strong></span>':'<span>无可用攻击，试试调整射距或阶段。</span>')+'<button id="breakdown">武器拆解 '+icon('down')+'</button>';
 const name=a.short+'　→　'+t.short;
 const datum=(title,k,ratio='',isp=false)=>'<div><span>'+title+'</span><strong>'+(isp?percent(x[k]):fmt(x[k]))+'</strong><small>'+ratio+'</small>'+(p?'<em>变化 '+signed((x[k]-p[k])*(isp?100:1))+(isp?' 个百分点':'')+'</em>':'')+'</div>';
 
 const liveEffects=[];
 if(a.cus&&!a.sister&&a.det?.includes('帝皇亲选')&&o.chosen)liveEffects.push('帝皇亲选');
 if(a.sm&&a.vehicle&&!a.walker&&o.phase!=='fight'&&a.det?.includes('钢铁风暴矛头')&&o.iron)liveEffects.push('钢铁风暴');
 const pack=x.profile.map((m,i)=>{
  const nm=m.char?leaders[t.id]:t.bodyguard?'护卫':t.vehicle?'载具':'队员';
  return nm+' '+m.h+'W · '+m.sv+'+'+(m.iv<7?' / '+m.iv+'++':'')+(m.fn?' · '+m.fn+'+++':'')+(m.mfn&&(!m.fn||m.fn>m.mfn)?' · 致命伤 '+m.mfn+'+++':'')+(m.pfn?' · 灵能 '+m.pfn+'+++':'')+(m.dr?' · D−'+m.dr:'')
 });
 const def=Array.from(new Set(pack),k=>pack.filter(y=>k===y).length+' × '+k).join('<br>');
 const total=x.totals.map((e,k)=>{
  const w=e.wp,rng=w?w.a.length>1?w.a[0][0]+'–'+w.a.at(-1)[0]:w.a[0][0]:'';
  const stats=w?'<td>'+rng+'</td><td>'+(w.ht?w.ht+'+':'自动')+'</td><td>'+w.s+'</td><td>'+w.wt+'+</td><td>'+(w.ap?'−'+w.ap:'0')+'</td><td>'+w.d+(w.bonus?'+'+w.bonus:'')+'</td>':'<td colspan="6">独立致命伤</td>';
  return '<tr class="'+(e.info?'modrow':'')+'"><td><span class="tag">'+e.kind+'</span>'+e.name+'</td>'+stats+'<td><b>'+fmt(e.dmg)+'</b></td><td>'+fmt(e.kills)+'</td></tr>'+(e.info?'<tr><td class="mod" colspan="9">'+e.info+'</td></tr>':'')
 }).join('');
 const high=Math.max(...x.hit);
 const hist=Array.from(x.hit,(v,d)=>'<div data-bin="'+d+'" title="'+d+' 点伤害 · '+percent(v)+'"><i style="height:'+(v===0?0:Math.max(.65,97*v/high))+'%"></i></div>').join('');
 const ttip='防御按分配顺序排列。'+(hooks.tip?.(t,o)||'');
 $('inspector').innerHTML='<h2>'+name+'　·　'+mask[o.phase]+(o.phase!=='fight'?' '+o.dist+'″':'')+'</h2><p class="match">'+a.long+'（'+a.points+' 分）　→　'+t.long+'（'+t.points+' 分）</p>'+
  (a.deck||t.deck?'<div class="deck-note">'+(a.deck?
   (['shoot','both'].includes(o.phase)?'射击孔 '+a.deck.used+' / '+a.deck.slots+'，先结算借用武器，再结算车载武器。'+(liveEffects.includes('钢铁风暴')?'钢铁风暴共用 1 次命中重投和 1 次造伤重投。':'')+'乘员自身技能不随枪转移。':'射击孔仅在己方射击阶段可用。本阶段只计载具自身。'):'')+
   (t.deck?'目标只计算载具的防御和血量，未模拟毁车后乘员下车。':'')+' 组合与单独结果供对比，请勿相加。</div>':'')+
  '<div class="metricbar">'+datum('实际扣血','dmg',' / '+t.hp+' W')+datum('平均击杀模型','kills',' / '+t.count)+datum('满血灭队','wipe','',true)+(t.bodyguard?datum('清光护卫','guard','',true)+datum('击杀'+leaders[t.id],'leader','',true):'')+'</div>'+
  cpPanel(x,o)+'<div class="split"><div class="colwide"><h3>按结算顺序拆解</h3>'+(x.contact?'<table><thead><tr><th>武器 / 技能</th><th>总 A</th><th>命中</th><th>S</th><th>造伤</th><th>AP</th><th>D</th><th>扣血</th><th>击杀</th></tr></thead><tbody>'+total+'</tbody></table><p>命中与造伤已含修正，D 列含热熔、未减伤。扣血和击杀已按目标剩余血量与防御结算。若有多种存活状态，展示概率最高分支的武器档位，期望包含全部分支。'+(liveEffects.length?'本格按'+liveEffects.join('、')+'跨武器共享重掷。':'')+'</p>':'<p>本距离没有可用武器或独立技能。</p>')+'</div>'+
  '<div><div class="hlabel"><h3>实际扣血分布</h3><b id="barHover"></b></div><div class="hist" id="hist">'+hist+'</div><div class="axis"><span>0 W</span><span>'+Math.floor(t.hp/2)+' W</span><span>'+t.hp+' W · 灭队</span></div>'+
  '<p>移动或点按柱子查看概率。金色柱为清空全队。</p><h3 style="margin-top:16px">目标防御　T'+t.t+'</h3><div class="statline">'+def+'</div><p>'+ttip+'</p></div></div>';
 primaryControls(a,o);
 const box=document.createElement('details');box.className='audit';
 const sm=document.createElement('summary');sm.textContent='核对双方配装、规则覆盖与数据卡';box.append(sm);
 for(const u of [a,t]){
  const p=document.createElement('p');p.textContent=u.loadout||u.long;p.style.whiteSpace='pre-line';box.append(p);
  if(u.coverage){
   const c=document.createElement('p');c.style.whiteSpace='pre-line';c.textContent=u.coverage;box.append(c)
  }
  u.links?.forEach((url,i)=>{const b=document.createElement('a');b.textContent=(new URL(url).hash.slice(1)||'数据卡 '+(i+1))+' ↗';b.href=url;b.target='_blank';b.rel='noreferrer';box.append(b)})
 }
 $('inspector').append(box);
 const detail=d=>{
  $('barHover').innerHTML=d+' 点 · '+percent(x.hit[d]);
  $('hist').querySelector('.selected')?.classList.remove('selected');
  $('hist').children[d]?.classList.add('selected');
  if($('binSlider'))$('binSlider').value=d
 };
 if(phoneMode.matches)touchBreakdown(detail,x.hit.length);
 detail(x.hit.indexOf(high));
 for(const e of ['pointerover','click'])$('hist').addEventListener(e,ev=>{const u=ev.target.closest('[data-bin]');if(u)detail(+u.dataset.bin)});
 $('breakdown').onclick=()=>phoneMode.matches?openResult():$('inspector').scrollIntoView({behavior:'smooth',block:'start'});
}
function positionPick(){
 const box=$('scroll'),[i,j]=pick,el=$('m'+i+'-'+j),b=box.getBoundingClientRect(),r=el.getBoundingClientRect(),th=$('matrix').querySelector('th');
 if(phoneMode.matches){
  const right=b.left+box.clientWidth,bottom=b.top+box.clientHeight;
  if(r.left<b.left+th.offsetWidth)box.scrollLeft+=r.left-(b.left+th.offsetWidth)-1;
  else if(r.right>right)box.scrollLeft+=r.right-right+1;
  if(r.top<b.top+th.offsetHeight)box.scrollTop+=r.top-(b.top+th.offsetHeight)-1;
  else if(r.bottom>bottom&&box.clientHeight>=th.offsetHeight+r.height)box.scrollTop+=r.bottom-bottom+1;
  return
 }
 if(r.left<b.left+th.offsetWidth)box.scrollLeft-=b.left+th.offsetWidth-r.left+5;
 if(r.right>b.right)box.scrollLeft+=r.right-b.right+5;
 if(r.top<b.top+th.offsetHeight)box.scrollTop-=b.top+th.offsetHeight-r.top+5;
 if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom+5
}
function redraw(recalc=true){drawOptions();renderMatrix(recalc);positionPick()}
function setKey(k){
 const changed=[];state[k]=!state[k];
 if(state[k]){
  for(const pair of [['hurt','weak'],['light','night'],['lance','fury'],['crash','brute'],(state.phase==='both'?['burn','grenade']:['burn','crucible','grenade'])]){
   if(pair.includes(k))for(const key of pair)if(key!==k&&state[key]){
    if(lookup[key])changed.push(lookup[key].title);
    state[key]=false
   }
  }
 }
 stale=changed.length?'已替换 '+changed.join('、'):'';
 const focus=document.activeElement,place=focus?.closest('#extra')?'extra':'quick';
 redraw();$(place).querySelector('[data-key="'+k+'"]')?.focus({preventScroll:true})
}
$('distance').innerHTML=Array.from({length:Math.max(48,...Object.values(units).flatMap(u=>u.weapons.map(w=>w.r)))},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'″</option>').join('');
$('distance').onchange=()=>{state.dist=+$('distance').value;stale='';redraw()};
$('matrix').onclick=ev=>{
 const el=ev.target.closest('.cell');if(!el)return;
 pick=[+el.dataset.i,+el.dataset.j];updateSelection();positionPick();
 if(!phoneMode.matches&&$('gridbox').getBoundingClientRect().height>window.innerHeight-8)$('readout').scrollIntoView({block:'nearest',behavior:'instant'})
};
$('matrix').onkeydown=ev=>{
 const el=ev.target.closest('.cell');if(!el)return;
 const nav={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[ev.key];if(!nav)return;
 ev.preventDefault();pick=[bound(+el.dataset.i+nav[0],0,arr.length-1),bound(+el.dataset.j+nav[1],0,cols.length-1)];
 updateSelection();$('m'+pick[0]+'-'+pick[1]).focus({preventScroll:true});positionPick()
};
$('matrix').onpointerover=ev=>{const u=ev.target.closest('.cell');if(u)highlight(u.dataset.i,u.dataset.j)};
$('matrix').onpointerleave=()=>highlight(-1,-1);
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 const d=b.dataset;stale='';
 if(d.unitAxis){openRank(d.unitAxis,+d.index);return}
 if(d.axis){openRank(d.axis);return}
 if(d.matchRow!==undefined){chooseRank(+d.matchRow);return}
 if(d.key){setKey(d.key);return}
 if(d.phase){state.phase=d.phase;if(state.phase==='shoot'&&state.dir==='B'&&(state.burn||state.grenade)&&state.crucible){state.crucible=false;stale='已关闭同单位冲突的战斗熔炉'}redraw();return}
 if(d.metric){state.metric=d.metric;redraw(false);return}
 if(d.action){
  if(d.action==='fold'){if($('adjust').open)$('adjust').close();expanded=false;drawOptions();return}
  const base={dir:state.dir,phase:state.phase,dist:state.dist,metric:state.metric};
  state=d.action==='off'?{...base,plasma:false}:{...defaults,...base};redraw();return
 }
 if(d.close!==undefined)b.closest('dialog').close();
 if(d.scene!==undefined){const [,__,o,i,j]=presets[+d.scene];pinned=null;pick=[i,j];state={...defaults,metric:state.metric,...o};expanded=false;$('scenes').close();if($('adjust').open)$('adjust').close();redraw();return}
 switch(b.id){
 case 'direction':state.dir=state.dir==='A'?'B':'A';pinned=null;redraw();break;
 case 'options':if(phoneMode.matches){openAdjust();break}expanded=!expanded;drawOptions();break;
 case 'rankBtn':openRank(state.dir);break;
 case 'resetAll':if($('adjust').open)$('adjust').close();state={...defaults};pinned=null;pick=[0,0];expanded=false;redraw();break;
 case 'pinBtn':
  pinned=pinned?null:{grid,caption:mask[state.phase]+(state.phase==='fight'?'':' '+state.dist+'″')+'　'+visible.filter(z=>state[z.k]).map(z=>z.title).join('、')+cpTitle(state)};
  renderMatrix(false);break;
 case 'help':$('guide').showModal();break;
 case 'preset':$('scenes').showModal();break;
 case 'up':window.scrollTo({top:0,behavior:'smooth'});break;
 }
});
for(const dlg of document.querySelectorAll('dialog'))dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
$('sceneList').innerHTML=presets.map(([name,details],i)=>'<button data-scene="'+i+'"><b>'+name+'</b><span>'+details+'</span></button>').join('');
setupPhoneMatrix();
redraw();
