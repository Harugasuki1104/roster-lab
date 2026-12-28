const $=id=>document.getElementById(id),icon=id=>'<svg class="ico" aria-hidden="true"><use href="#'+id+'"/></svg>',arr=army.A,cols=army.B;
const meta=army.meta,Aname=meta.A.short,Bname=meta.B.short;
let state={...defaults},pick=[0,0],pinned=null,expanded=false,grid=[],visible=[],shortcut=[],lookup={},stale='';
const mask={fight:'近战',shoot:'射击',both:'射击＋近战',snap:'警戒'};
const presets=hooks.presets||[
 ['近战 · 冲锋','双方满编，已冲锋。',{phase:'fight',charge:true},0,0],
 ['远程 · 9″','无掩体，按军表选用武器。',{phase:'shoot',dist:9},0,0],
 ['指挥重掷 · 双方','近战各一次，攻击重掷造伤，防守重掷豁免。',{atkCP:true,defCP:true},0,0]
];
const groups=['攻击条件','进攻 · 团策与武艺','进攻 · 技能与计谋','防守 · 保护与减伤'];
function options(){
 const C=state.dir==='A',o=state,me=['fight','both'].includes(o.phase),sh=['shoot','both'].includes(o.phase),snap=o.phase==='snap',range=sh||snap;
 visible=[];shortcut=[];lookup={};
 function opt(g,k,title,txt,active=true,quick=false){
  if(!active)return;
  const b={g,k,title,txt};visible.push(b);lookup[k]=b;if(quick)shortcut.push(k)
 }
 hooks.options({opt,C,me,sh,range,snap,o});

}
function live(){
 const s={dir:state.dir,phase:state.phase,dist:state.dist,metric:state.metric,atkCP:!!state.atkCP,defCP:!!state.defCP,cpChoice:state.cpChoice||"wound"};
 for(const r of visible)s[r.k]=!!state[r.k];return s
}
const toggleIcon='<span class="check">'+icon('check')+'</span>';
function button(b,wide=false){
 return '<button class="'+(wide?'optrow':'chip')+(state[b.k]?' on':'')+'" data-key="'+b.k+'" aria-pressed="'+!!state[b.k]+'" title="'+b.txt+'">'+toggleIcon+(wide?'<span><b>'+b.title+'</b><small>'+b.txt+'</small></span>':b.title)+'</button>'
}
function drawOptions(){
 options();
 const C=state.dir==='A',s=live();document.body.classList.toggle('flip',!C);
 $('direction').innerHTML=phoneMode.matches?phoneDirection(C):'<b>'+((C?Aname:Bname)+'攻')+'</b>'+icon('arrow')+'<span>'+((C?Bname:Aname)+'守')+'</span>'+icon('reverse');
 $('direction').title=(C?Aname:Bname)+'攻，'+(C?Bname:Aname)+'守'+'。点击反向，行列保持不变';
 $('direction').setAttribute('aria-label',$('direction').title);
 for(const attr of ['phase','metric'])for(const b of document.querySelectorAll('[data-'+attr+']')){
  const f=b.dataset[attr]===state[attr];b.classList.toggle('active',f);b.setAttribute('aria-pressed',f)
 }
 for(const k of ['atkCP','defCP']){
  const btn=$(k);btn.classList.toggle('on',!!s[k]);btn.setAttribute('aria-pressed',!!s[k]);
  btn.innerHTML=toggleIcon+(k==='atkCP'?'进攻 · 1CP':'防守 · 1CP');
 }
 $('cpChoice').value=s.cpChoice;
 $('cpHint').textContent=s.phase==='snap'?'警戒方已用计谋，仅允许防守方重掷。':s.phase==='both'?'射击、近战每方每阶段各限一次。冲突按单格判断。':'每方本阶段各限一次。冲突按单格判断。';
 $('range').hidden=state.phase==='fight';$('distance').value=state.dist;
 $('quick').innerHTML=shortcut.map(k=>button(lookup[k])).join('');
 $('options').setAttribute('aria-expanded',expanded);$('extra').hidden=!expanded;
 const active=visible.filter(z=>s[z.k]);$('num').textContent=active.length;
 $('extra').innerHTML='<div class="optGrid">'+groups.map((g,i)=>!visible.some(b=>b.g===i)?'':'<section class="optgroup"><h3>'+g+'</h3>'+visible.filter(b=>b.g===i).map(b=>button(b,true)).join('')+'</section>').join('')+'</div><div class="actions"><span>每格独立判断，仅对符合条件的武器和目标生效。</span><button data-action="off">关闭可选修正</button><button data-action="default">按军表恢复</button><button data-action="fold">收起 ↑</button></div>';
 const more=active.filter(b=>!shortcut.includes(b.k)),warns=[];
 if(s.crucible&&s.phase==='both'&&(s.burn||s.grenade))warns.push('选用其他射击计谋的步兵，仅近战开战斗熔炉');
 if(s.auramite&&s.vigil)warns.push('终结者只减伤，其他禁军仅减 AP');
 if(s.salvus&&(s.dac||s.rend))warns.push('跨阶段使用武艺，假设已重置战备');
 if(s.phase==='both')warns.push('假设近战可达，未计冲锋成功率');
 if(s.phase==='snap'&&s.dist>24)warns.push('超过 24″，无法警戒');
 if(s.forge&&s.dist>12)warns.push('射距超过 12″，铸造之父不加力量');
 if(s.grenade&&s.dist>8)warns.push('炸药超出 8″');
 if(s.haywire&&s.dist>6)warns.push('入侵者地雷超出 6″');
 if(s.crucible&&s.dist>6&&s.phase!=='fight')warns.push('战斗熔炉不作用于 6″ 外射击');
 if(stale)warns.push(stale);
 if(phoneMode.matches)phoneOptions(s,active,warns);
 $('active').innerHTML=(more.length&&!expanded?'另已开启 '+more.map(b=>'<button title="'+b.txt+'" data-key="'+b.k+'">'+b.title+icon('x')+'</button>').join(''):'')+warns.map(w=>'<span class="warn">· '+w+'</span>').join('');
}

