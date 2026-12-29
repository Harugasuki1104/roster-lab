import {h} from './html.mjs';
import {distributionStats} from './duel-probability.mjs';
const modes=[
 ['damage','伤害分布','点','实际失去的伤口，计入减伤、不怕疼、逐模型溢出和整队血量上限。'],
 ['kills','击杀模型分布','个','完全阵亡的模型数，打伤而未击杀的模型不计入。最后一档为全队阵亡。'],
 ['hits','命中分布','次','包含自动命中、致命一击和连击产生的额外命中。'],
 ['wounds','造伤分布','次','包含致命一击自动造伤与毁灭伤害。不含地雷、冲撞等直接致命伤。'],
 ['saves','保护成功分布','次','只数成功的护甲或特殊豁免。毁灭伤害、致命伤及后续不怕疼不作为保护成功。']
];
function pct(n){
 if(n<1e-14)return n>0?'＜0.01%':'0%';
 if(n>1-1e-12)return '100%';
 if(n<.0001)return '＜0.01%';
 return n>.9999?'＞99.99%':(100*n).toFixed(2).replace(/\.?0+$/,'')+'%'
}
const round=n=>Math.max(0,n).toFixed(2);
function metrics(result){
 const {exact:q}=result;
 return `<div class="pk-metrics">
 <div><small>期望伤害</small><strong>${round(q.dmg)}</strong><span>/ ${result.hp} 血</span></div>
 <div><small>期望击杀</small><strong>${round(q.kills)}</strong><span>/ ${result.models} 模型</span></div>
 <div><small>一轮清队</small><strong>${pct(q.wipe)}</strong></div></div>`
}
function audit({exact:q,layers}){
 const rolls=layers.slice();
 const rows=q.totals.map(row=>{
  const wp=row.wp,layer=wp?rolls.shift():null;
  const profile=wp?`${wp.ht?wp.ht+'+ 命中':'自动命中'} · ${wp.wt}+ 造伤 · ${layer?.pass<7?layer.pass+'+ 初始豁免':'无初始豁免'}`:'';
  return `<div><span><b>${h(row.kind)} · ${h(row.name)}</b><small>${h([profile,row.info].filter(Boolean).join(' · '))}</small></span><span>${round(row.dmg)} 血<small>击杀 ${round(row.kills)}</small></span></div>`
 }).join('');
 return `<details class="pk-audit"><summary>逐项伤害与重掷　·　${q.totals.length} 项</summary>${rows}
 ${q.cpLog.map(c=>`<p class="pk-sub">${h(c.kind)}　进攻重掷 ${c.blockA?h(c.blockA)+' 占用':c.attack?pct(c.rateA):'关闭'}　防守重掷 ${c.blockD?h(c.blockD)+' 占用':c.defense?pct(c.rateD):'关闭'}</p>`).join('')}
 <p class="pk-sub">逐项显示该步新增的有效伤害和击杀。射击后有多种存活情况时，列出最常见分支的命中与造伤门槛。</p></details>`
}
export function chartTabs(mode,disabled=false){
 return `<div class="pk-tabs" aria-label="切换概率分布">${modes.map(([k,title])=>
  `<button data-pk="chart" data-v="${k}" aria-pressed="${k===mode}" ${disabled?'disabled':''}>${title}</button>`).join('')}</div>`
}
export function chartBody(result,mode,n){
 const values=result.hist[mode],end=values.length-1;
 const [,,unit,info]=modes.find(x=>x[0]===mode);
 n=Number.isInteger(n)?Math.max(0,Math.min(end,n)):distributionStats(values,0).peak;
 const {mean,eq,lte,gte,peak,lo,hi}=distributionStats(values,n);
 // Keep individual values selectable even if a large dice pool needs scrolling.
 const max=values[peak]||1,ticks=Math.max(1,Math.ceil(values.length/9));
 const minWidth=values.length*6;
 const bars=values.map((p,i)=>{
  const tick=i===end||i===0||i%ticks===0&&end-i>=Math.max(1,ticks*.8);
  return `<button data-pk="bar" data-v="${i}" title="${i}${unit} · ${pct(p)}" aria-label="${i}${unit}，概率 ${pct(p)}" aria-pressed="${n===i}"><span style="height:${p?Math.max(.7,p/max*100):0}%"></span><small>${tick?i:''}</small></button>`
 }).join('');
 const readout=`<div class="pk-percent" aria-live="polite">${[['至多',lte],['恰好',eq],['至少',gte]].map(([label,v])=>
  `<span><small>${label} ${n} ${unit}</small><b>${pct(v)}</b></span>`).join('')}</div>`;
 const under=mode==='damage'||mode==='kills'?'':' 三项过程分布按目标满编时的整轮攻击池独立统计，不因提前清队中止。组合阶段均按各阶段起始满编条件，豁免取初始承伤者，精准优先时取角色。';
 return `<div class="pk-graph-head"><b>均值 ${round(mean)} ${unit}</b><span>最可能 ${peak} ${unit}　·　P10–P90　${lo}–${hi}</span></div>
 <div class="pk-plot"><div class="pk-scale"><small>${pct(max)}</small><small>${pct(max/2)}</small><small>0%</small></div>
 <div class="pk-pan"><div class="pk-bars" style="min-width:${minWidth}px">${bars}</div></div></div>
 <div class="pk-range"><button data-pk="step" data-v="-1" aria-label="减小阈值" ${!n?'disabled':''}>−</button><input type="range" aria-label="查询分布阈值" min="0" max="${end}" value="${n}" ${end?'':'disabled'}><button data-pk="step" data-v="1" aria-label="增大阈值" ${n===end?'disabled':''}>＋</button></div>
 ${readout}<p class="pk-sub">${info+under}</p>`
}
export function resultPane(result,mode,canRun){
 if(!result)return `<div class="pk-result-title"><h2>概率分布</h2><small>单轮交战</small></div>
 ${chartTabs(mode,true)}<div class="pk-invite"><svg viewBox="0 0 88 62" aria-hidden="true"><path d="M6 55h76M15 45v-6m14 6V24m15 21V8m15 37V19m14 26V34"/></svg>
 <b>${canRun?'配置已就绪':'选择进攻方和防守方'}</b><p>${canRun?'点击「开始 PK」计算五种概率分布。':'可以直接浏览数据卡，或复制一支已保存的编组。'}</p></div>`;
 return `<div class="pk-result-title"><h2>本轮结果</h2><small>离散概率计算</small></div>
 ${metrics(result)}
 ${result.exact.profile.some(p=>p.char)?`<p class="pk-guard">护卫层清空 <b>${pct(result.exact.guard)}</b>　末位角色阵亡 <b>${pct(result.exact.leader)}</b></p>`:''}
 ${chartTabs(mode)}<div id="pk-chart">${chartBody(result,mode)}</div>${audit(result)}`
}
export function chartFocus(root){
 const bar=root.querySelector('.pk-bars [aria-pressed=true]'),pan=root.querySelector('.pk-pan');
 if(bar&&pan&&pan.scrollWidth>pan.clientWidth){
  const delta=bar.getBoundingClientRect().left-pan.getBoundingClientRect().left;
  if(delta<0||delta+bar.offsetWidth>pan.clientWidth)pan.scrollLeft+=delta-pan.clientWidth/2
 }
}
