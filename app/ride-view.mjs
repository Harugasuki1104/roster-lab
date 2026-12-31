import {h,btn,sel,warnings} from './html.mjs';
import {inspect} from './roster.mjs';
import {assignRide,boardingCandidates,rideCost,changeGun} from './transport.mjs';

const label=i=>'第 '+(i+1)+' 队';
const numberOf=b=>b.guns.filter(g=>g.n).map(g=>g.label+' × '+g.n).join('、');
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 13V7h9l2 2h4l3 4v3H3zM7 7V4h4v3M11 5h8M6 19h12"/><circle cx="5" cy="17.5" r="1.5"/><circle cx="19" cy="17.5" r="1.5"/></svg>';
export function rideLabel(q,i){
 const v=q.rides.byIndex.get(i),b=q.rides.byRider.get(i);
 if(v){
  const assigned=v.riders.map(x=>x.i+1).join('、');
  return (assigned?'搭载第 '+assigned+' 队':'')+(v.deck?(assigned?' · ':'')+'射击孔 '+v.used+' / '+v.deck:'')
 }
 return b?'搭乘第 '+(b.vehicle.i+1)+' 队'+(b.fire?' · 射击孔 '+b.used+' 把':''):''
}
export function rideLink(q,i=-1){
 const {list,byRider}=q.rides;
 if(!list.length)return '';
 const n=list.filter(v=>v.used).length,v=q.rides.byIndex.get(i),b=byRider.get(i);
 const text=i<0?(byRider.size?byRider.size+' 队搭乘'+(n?' · '+n+' 个组合':''):list.length+' 辆可选'):
  v?rideLabel(q,i)||'选择乘员':b?label(b.vehicle.i)+' · '+b.vehicle.title+(b.fire?' · '+b.used+' 把':''):'选择载具';
 return `<button class="ride-link" data-a="embark" data-v="${i}">${icon}<span>搭乘与射击孔</span><small>${h(text)}</small><b aria-hidden="true">›</b></button>`
}
function meter(value,limit,desc){
 return `<div class="ride-meter${limit&&value>limit?' over':''}"><div><span>${desc}</span><strong>${value}${limit?' / '+limit:''}</strong></div>${limit?'<i><b style="width:'+Math.min(100,value/limit*100)+'%"></b></i>':''}</div>`
}
function weapons(b){
 if(!b.fire||!b.guns.length)return '';
 const n=b.i,detail=numberOf(b)||'未选枪';
 return `<details class="ride-guns" data-rider="${n}">
 <summary><strong>${b.manual?'手选':'自动'}</strong><span>${h(detail)}</span><b>选枪</b></summary>
 <div class="ride-gun-content"><p>每名模型限一把。换枪时先减再加。自动优先选常规远程武器，再按力量和穿甲排序。</p>
 ${b.guns.map((g,k)=>{
  const value=n+':'+k,w=g.weapons[0];
  const stats=p=>'A'+p.a+'　'+(p.bs?p.bs+'+':'自动')+'　S'+p.s+'　AP'+(p.ap?'−'+p.ap:0)+'　D'+p.d;
  return `<div class="ride-gun" data-line="gun${value}"><span>${h(g.label)}<small>${b.u.members.length>1?h(g.member)+' · ':''}${w.r}″　${h(stats(w))}${w.hunter?'</small><small>对载具或巨兽 · 猎手档<br>'+h(stats(w.hunter)):''}</small></span>
   <div><button data-a="ridegun" data-v="${value}:-1" aria-label="减少${h(g.label)}" ${!g.n?'disabled':''}>−</button><output>${g.n}</output><button data-a="ridegun" data-v="${value}:1" aria-label="增加${h(g.label)}" ${!g.more?'disabled':''}>＋</button></div></div>`
 }).join('')}
 ${b.manual?btn('rideauto','恢复自动选枪',n,'link'):''}</div></details>`
}
function candidate(db,v,q,x){
 const {i,u,title,models}=x,b=q.rides.byRider.get(i),active=b?.vehicle===v;
 const {size,notes}=active?b:rideCost(db,v,u);
 const detail=(models+' 模型 · '+q.lines[i].points+' 分')+(size!==models?' · 占 '+size+(v.card.anchor==='Night-Scythe'?' 队':' 位'):'');
 const other=b&&!active?'已在'+label(b.vehicle.i)+'，勾选后改乘此车':'';
 return `<article class="ride-option${active?' onboard':''}" data-line="unit${i}">
 <label class="ride-unit"><input type="checkbox" data-field="rideboard:${i}" ${active?'checked':''}>
 <span><b>${h(title)}</b><small>${label(i)} · ${detail}</small>${other?'<small>'+other+'</small>':''}</span></label>
 ${active&&v.deck?`<label class="ride-fire"><input type="checkbox" data-field="ridefire:${i}" ${b.fire?'checked':''}>通过射击孔开火<small>${b.fire?'已选 '+b.used+' 把':'只搭乘'}</small></label>`:''}
 ${active?weapons(b):''}
 ${notes.length?'<p class="ride-caution">'+h(notes.join('。'))+'</p>':''}
 </article>`
}
function view(db,r,q,v,focus){
 const choices=q.rides.list.map(x=>[x.i,label(x.i)+' · '+x.title+' · '+q.lines[x.i].points+' 分'+(x.riders.length?'　已搭 '+x.riders.length+' 队':'')]);
 const all=boardingCandidates(db,r),first=[],other=[];
 for(const x of all){
  const active=q.rides.byRider.get(x.i)?.vehicle===v;
  if(x.i===focus)first.unshift(x);
  else if(active||!rideCost(db,v,x.u).notes.length)first.push(x);
  else other.push(x)
 }
 const render=x=>candidate(db,v,q,x);
 const over=v.max&&v.taken>v.max;
 const mode=v.card.anchor==='Night-Scythe'?'搭乘单位':v.max?'运输位':'已搭乘模型';
 return `<div class="ride-panel">
 <label class="ride-vehicle"><span>运输载具</span>${sel('ridevehicle',choices,v.i,'aria-label="选择运输载具"')}</label>
 <div class="ride-meters">${meter(v.taken,v.max,mode)}${v.deck?meter(v.used,v.deck,'射击孔'):'<div class="ride-meter"><span>仅搭乘</span><small>此车没有射击孔</small></div>'}</div>
 ${over?warnings([v.notes[0]+'，请检查乘员。']):''}
 ${v.note?'<p class="ride-description">'+h(v.note)+'</p>':''}
 <div class="ride-title"><strong>选择乘员</strong><span>已选 ${v.riders.length} 队</span></div>
 ${!all.length?'<div class="ride-empty">请先在军表中添加乘员单位。</div>':first.map(render).join('')}
 ${other.length?'<details class="ride-more" data-rider="more" '+(!first.length?'open':'')+'><summary>其他单位 · 搭乘条件待核对（'+other.length+'）</summary>'+other.map(render).join('')+'</details>':''}
 <div class="ride-about">${v.deck?'勾选开火后，矩阵会多出一组「射击孔」结果，载具和乘员仍可分别查看。':'搭乘只记录载运关系，矩阵保留各自的结果。'}运输限制请结合数据卡核对。</div>
 ${v.deck?`<details class="ride-more" data-rider="help"><summary>射击孔如何结算？</summary>
 <p>己方射击阶段，载具先使用所选乘员武器，再使用自己的武器。单发武器不能借用。默认乘员尚未射击。</p>
 <p>借用的武器按载具结算，保留武器关键词，不继承乘员和领导的增益。钢铁风暴矛头的载具重投由所有武器共享。近战、警戒和承伤只看载具。</p>
 <p>组合与独立行代表不同情景。同一回合使用火力平台后，车内单位不能另行射击。</p></details>`:''}
 </div>`
}

// Editing a draft keeps the live roster (and Android backup) unchanged
// until the user saves. A sheet can configure every vehicle before saving.
export function rideEditor({db,modal,dlg,close,edit}){
 let session;
 function display(anchor=null,reset=false){
  const {r,index,focus}=session,q=inspect(db,r),v=q.rides.byIndex.get(index);
  if(!v)throw Error('请先添加运输载具。');
  const before=anchor?.closest('[data-line]'),top=before?.getBoundingClientRect().top;
  const active=reset?[]:[...dlg.querySelectorAll('.ride-panel details[open]')].map(d=>d.dataset.rider);
  session.q=q;
  modal('rides','搭乘与射击孔',view(db,r,q,v,focus),btn('close','取消')+btn('ridesave','保存搭乘','','primary'));
  const body=dlg.querySelector('.body');
  for(const d of body.querySelectorAll('details'))if(active.includes(d.dataset.rider))d.open=true;
  if(reset)body.scrollTop=0;
  if(before){
   const same=[...body.querySelectorAll('[data-line]')].find(x=>x.dataset.line===before.dataset.line);
   if(same)body.scrollTop+=same.getBoundingClientRect().top-top
  }
 }
 function open(original,i){
  const r=structuredClone(original),q=inspect(db,r);
  const v=q.rides.byIndex.get(i)||q.rides.byRider.get(i)?.vehicle||q.rides.list.find(v=>i>=0&&!rideCost(db,v,r.units[i]).notes.length)||q.rides.list[0];
  session={original,r,index:v?.i,focus:i};
  display(null,true)
 }
 function change(el){
  const {r,index}=session,[key,value]=el.dataset.field.split(':'),i=+value;
  if(key==='ridevehicle'){session.index=+el.value;display(null,true);return}
  if(key==='rideboard')assignRide(db,r,i,el.checked?index:-1);
  if(key==='ridefire')r.units[i].ride.fire=el.checked;
  display(el)
 }
 function act(el){
  const a=el.dataset.a,{r,original,q}=session;
  if(a==='ridesave'){
   for(const [i,u]of original.units.entries())for(const k of ['ride','vehicleKey']){
    const x=r.units[i][k];
    if(x!=null)u[k]=x;else delete u[k]
   }
   session=null;close();edit();return
  }
  const [i,k,dir]=el.dataset.v.split(':').map(Number);
  if(a==='rideauto')delete r.units[i].ride.selected;
  if(a==='ridegun')changeGun(q.rides.byRider.get(i),k,dir);
  display(el)
 }
 return {open,change,act}
}
