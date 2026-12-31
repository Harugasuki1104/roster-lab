import {inspect} from './roster.mjs';
import {chooseMelee} from './armament.mjs';
import {duelPicker} from './duel-picker.mjs';
import {duelKit} from './duel-kit.mjs';
import {duelSide,withoutMember,planDuel} from './duel-side.mjs';
import {defaultDuel} from './duel-engine.mjs';
import {duelView} from './duel-view.mjs';
import {chartBody,chartTabs,chartFocus} from './duel-chart.mjs';

const initial=()=>({sides:[duelSide(),duelSide()],state:defaultDuel(),result:null,plan:null,
 tab:0,mode:'damage',section:'rules',sub:'hit',gunOpen:false});
const mutex=[['rend','dac'],['light','night'],['vigil','auramite'],['crash','brute'],['hurt','weak'],['lance','fury']];
export function duelPage(context){
 const {root,dlg,db,mountMatrix,toast}=context;
 let vm=initial(),busy=false;
 const picker=duelPicker(context,accept),kit=duelKit(context,accept);
 function remember(){
  const gear=root.querySelector('.pk-weapons');
  if(gear)vm.gunOpen=gear.open
 }
 function refresh(){
  vm.result=null;
  vm.plan=planDuel(db,vm.sides,vm.state,mountMatrix)
 }
 function draw(){
  root.innerHTML=duelView(db,vm);chartFocus(root)
 }
 function resetMods(){
  const {phase,dist}=vm.state;
  vm.state={...defaultDuel(),phase,dist}
 }
 function accept(index,side){
  remember();
  const previous=vm.sides[index].r,next=side.r;
  if(!previous||!next||previous.id!==next.id){
   // Never transfer arbitrary buffs or defensive overrides to a different unit.
   const {phase,dist,attack,defend}=vm.state;
   vm.state={...defaultDuel(),phase,dist,...(index?{attack}:{defend})}
  }
  delete vm.previous;vm.sides[index]=side;refresh();draw()
 }
 function setField(el){
  const [group,key]=el.dataset.pkField.split(':');
  let v=el.type==='checkbox'?el.checked:el.dataset.word!==undefined||/^D[36]$/.test(el.value)?el.value:Number(el.value);
  if(group==='mainhand'){
   const side=vm.sides[0],r=side.r,row=vm.plan.engine?.a.primary?.[+key];
   if(!row||!row.choices[v])throw Error('请重新打开武器列表');
   const member=r.units[0].members[row.member];
   chooseMelee(db,inspect(db,r),member,row.slot,v);
   if(row.choices[v].length!==row.choices[row.index].length){
    side.order=[];side.counts={}
   }
   remember();refresh();draw();return
  }
  if(key==='dist'&&(!Number.isFinite(v)||!el.value||v<0||v>999)){
   el.value=vm.state.dist;throw Error('请输入 0 到 999 英寸的射距')
  }
  const data=group==='rule'?vm.state:vm.state[group];
  data[key]=v;
  for(const pair of mutex)if(pair.includes(key)&&v)for(const other of pair)if(other!==key)data[other]=false;
  if(key==='anti'&&v&&!data.antiAt)data.antiAt=4;
  if(key==='anti'&&!v)data.antiAt=0;
  remember();refresh();
  // Changing distance can enable a grenade or a melee-only preset. Keep the
  // focus target mounted through the following click when editing a number.
  if(key==='dist'){
   const p=vm.plan;
   setTimeout(()=>{if(vm.plan===p&&root.querySelector('#duel')&&!busy&&!dlg.open)draw()},140)
  }else draw()
 }
 function weaponAction(action,idx){
  const side=vm.sides[0],{a,o}=vm.plan.engine,w=a.weapons.find(x=>x.idx===idx);
  if(!w)return;
  if(action==='more'||action==='less'){
   side.counts[idx]=Math.max(0,Math.min(w.limit,w.n+(action==='more'?1:-1)))
  }else{
   const rows=a.weapons.filter(x=>!x.r===!w.r&&!(x.overcharge&&!o.plasma||x.alternate&&o.plasma));
   const other=rows[rows.indexOf(w)+(action==='up'?-1:1)];
   if(!other)return;
   side.order=a.weapons.map(x=>x.idx);
   const i=side.order.indexOf(idx),j=side.order.indexOf(other.idx);
   [side.order[i],side.order[j]]=[side.order[j],side.order[i]]
  }
 }
 function chart(at,preserve=false){
  const box=root.querySelector('#pk-chart');
  if(!box||!vm.result)return;
  const before=box.querySelector('.pk-pan')?.scrollLeft||0;
  const fragment=document.createElement('div');
  fragment.innerHTML=chartBody(vm.result,vm.mode,at);
  if(preserve){
   const slider=box.querySelector('.pk-range input');
   slider.value=fragment.querySelector('.pk-range input').value;
   for(const name of ['.pk-percent','.pk-plot'])box.querySelector(name).replaceWith(fragment.querySelector(name));
   for(const button of box.querySelectorAll('[data-pk=step]'))button.disabled=Number(button.dataset.v)<0?slider.value==='0':slider.value===slider.max;
   box.querySelector('.pk-pan').scrollLeft=before
  }else{
   root.querySelector('.pk-results .pk-tabs').outerHTML=chartTabs(vm.mode);
   box.replaceChildren(...fragment.childNodes)
  }
  chartFocus(root)
 }
 async function calculate(){
  if(busy||!vm.plan.engine)return;
  busy=true;
  const plan=vm.plan;
  for(const b of root.querySelectorAll('[data-pk=run]')){b.disabled=true;b.textContent='计算中…'}
  try{
   await new Promise(resolve=>setTimeout(resolve,25));
   if(plan!==vm.plan||!root.querySelector('#duel'))return;
   const a=vm.state.attack;
   if(!!a.anti!==!!a.antiAt)throw Error('请同时选择针对目标和暴击门槛，或清除这两项。');
   vm.result=plan.engine.run();vm.mode='damage'
  }catch(e){vm.result=null;toast(e.message)}
  finally{
   busy=false;
   if(plan===vm.plan&&root.querySelector('#duel')){
    draw();
    const box=root.querySelector('#pk-results');
    if(vm.result&&(box.getBoundingClientRect().top<0||box.getBoundingClientRect().bottom>window.innerHeight))box.scrollIntoView({block:'start'})
   }
  }
 }
 function op(el){
  const a=el.dataset.pk,v=el.dataset.v??'',[i,j=0]=v.split(':').map(Number);
  remember();
  switch(a){
   case 'pick':case 'join':picker.open(i,vm.sides[i],a==='join');return;
   case 'kit':case 'dets':kit.open(i,vm.sides[i],j,a==='dets');return;
   case 'remove':accept(i,withoutMember(db,vm.sides[i],j));return;
   case 'swap':vm.sides.reverse();resetMods();vm.tab=0;break;
   case 'phase':vm.state.phase=v;break;
   case 'side':vm.tab=i;draw();return;
   case 'section':vm.section=v;draw();return;
   case 'manual':vm.sub=v;draw();return;
   case 'clear':vm={...initial(),previous:vm};break;
   case 'undo':if(vm.previous){vm=vm.previous;draw()}return;
   case 'clearMods':resetMods();break;
   case 'clearManual':vm.state[v]={};break;
   case 'less':case 'more':case 'up':case 'down':weaponAction(a,i);break;
   case 'restoreGuns':vm.sides[0].counts={};vm.sides[0].order=[];break;
   case 'run':calculate();return;
   case 'chart':vm.mode=v;chart();return;
   case 'bar':chart(i,true);return;
   case 'step':chart(+root.querySelector('.pk-range input').value+i,true);return;
   default:return
  }
  refresh();draw()
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button[data-pk]');if(!b)return;
  try{op(b)}catch(ex){toast(ex.message)}
 });
 root.addEventListener('change',e=>{
  if(e.target.dataset?.pkField)try{setField(e.target)}catch(ex){toast(ex.message)}
 });
 root.addEventListener('input',e=>{
  if(e.target.matches('.pk-range input'))chart(+e.target.value,true)
 });
 dlg.addEventListener('input',e=>{
  if(e.target.matches('.pk-search input'))picker.search(e.target.value)
 });
 dlg.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  try{
   if(b.matches('[data-pksel],[data-pksrc],[data-pkfac]'))picker.click(b);
   else if(b.dataset.kitAction)kit.act(b)
  }catch(ex){toast(ex.message)}
 });
 dlg.addEventListener('change',e=>{
  if(e.target.dataset?.kitField)try{kit.change(e.target)}catch(ex){toast(ex.message)}
 });
 return {mount(){if(!vm.plan)refresh();draw()}}
}
