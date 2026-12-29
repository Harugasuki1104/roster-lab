// Original field diagram. Coordinates are in inches on a 44 × 60 table.
// All text and path instructions below are generated from validated numbers.
import {guideFile,zones} from './battlefields.mjs';
const finite=Number.isFinite;
const at=(v,hi)=>finite(v)&&v>=0&&v<=hi;
const decimal=n=>Math.round(n*100)/100;
const short=n=>Math.abs(n-Math.round(n*4)/4)<.035?Math.round(n*4)/4:decimal(n);
const asPoint=([x,y])=>[short(x),short(y)];
const line=(ps)=>'M'+ps.map(p=>p.join(' ')).join('L');
const tone=['#b03235','#126899','#087962','#985b00','#183b49'];
const territory={s:[0,34,44,26],q:[0,60,44,0],h:[0,30,44,30],w:[19,60,25,0],d:[0,45,44,15],l:[22,60,22,0]};
const standard=[[11.5,7],[11.5,8],[10,2.5],[6,4],[6,2]];
const names=['大型底板','多边形底板','长条底板','小型底板','短条底板'];
function cleanPoint(p){return Array.isArray(p)&&p.length===2&&p.every(x=>finite(x)&&Math.abs(x)<12)}
export function checkAtlas(atlas){
 const valid=atlas?.date===guideFile.date&&Array.isArray(atlas.types)&&atlas.types.length>0&&atlas.types.length<120&&atlas.types.every(([w,h,mirror,features])=>
  standard.some(([x,y])=>x===w&&y===h)&&[0,1].includes(mirror)&&Array.isArray(features)&&features.length>0&&features.length<=4&&
  features.every(([tag,d,x,y,paths])=>['','AB','CD','EF','GH'].includes(tag)&&[0,1].includes(d)&&cleanPoint([x,y])&&paths.length<=3&&paths.every(pts=>pts.length>=2&&pts.length<20&&pts.every(cleanPoint))));
 if(!valid||Object.keys(atlas.pages||{}).length!==45)throw Error('内置地形数据不完整');
 for(let n=9;n<=53;n++){
  const {pieces,markers,joins}=atlas.pages[n]||{},counts=standard.map(()=>0);
  if(!Array.isArray(pieces)||pieces.length!==16||!pieces.every(([i,x,y,t])=>{
   if(!Number.isInteger(i)||!atlas.types[i]||!at(x,44)||!at(y,60)||!at(t,360))return false;
   const [w,h]=atlas.types[i];counts[standard.findIndex(([a,b])=>a===w&&b===h)]++;return true
  })||counts.join()!=='4,2,2,4,4'||![5,6].includes(markers?.length)||markers.filter(m=>!m[0]).length!==2||
   !markers.every(([k,x,y])=>[0,1,2].includes(k)&&at(x,44)&&at(y,60))||
   !Array.isArray(joins)||joins.length>12||!joins.every(([x,y])=>at(Math.abs(x),44)&&at(y,60)))
   throw Error('地图数据不完整 · 第 '+n+' 页')
 }
 return atlas
}
function outline(w,h,mirrored){
 const pts=h===8?[[0,6],[9.5,0],[11.5,0],[11.5,8],[0,8]]:[[0,0],[w,0],[w,h],[0,h]];
 return pts.map(([x,y])=>[(mirrored?-1:1)*(x-w/2),y-h/2])
}
export function terrainPieces(atlas,page){
 return atlas.pages[page].pieces.map(([id,cx,cy,angle],index)=>{
  const [w,h,mirror,features]=atlas.types[id],a=angle*Math.PI/180;
  const project=([x,y])=>asPoint([cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)]);
  const corners=outline(w,h,mirror).map(project);
  const type=standard.findIndex(([x,y])=>x===w&&y===h),name=names[type];
  // Prefer an easily measured corner, followed by a distant corner on
  // the same straight (non-cut) edge, so the orientation is reproducible.
  const cost=n=>Number.isInteger(n)?0:Number.isInteger(n*4)?1:6;
  const score=([x,y])=>cost(x)+cost(y)+(Math.min(x,44-x)+Math.min(y,60-y))/80;
  const edges=corners.flatMap((p,i)=>{
   const q=corners[(i+1)%corners.length];
   if(h===8&&i===0)return [];
   const distance=Math.hypot(q[0]-p[0],q[1]-p[1]);
   if(distance<Math.min(w,h)-.1)return [];
   return [[p,q],[q,p]].map(([a,b])=>({a,b,score:score(a)*2+score(b)-distance*.47}))
  });
  const {a:pin,b:aim}=edges.sort((a,b)=>a.score-b.score)[0];
  return {index,cx,cy,w,h,angle,corners,pin,aim,name,features:features.map(([tag,d,x,y,paths])=>({
   tag,d,pos:project([x,y]),lines:paths.map(path=>path.map(project))
  }))}
 })
}
function distances([x,y],turn){
 for(let j=0;j<turn/90;j++)[x,y]=[j%2?44-y:60-y,x];
 const [w,h]=turn%180?[60,44]:[44,60];
 return [(x<=w/2?'左 '+decimal(x):'右 '+decimal(w-x))+'″',(y<=h/2?'上 '+decimal(y):'下 '+decimal(h-y))+'″'].join(' · ')
}
// Move only text badges, never the measured edges, structures or objectives.
// Construct candidates on the plate in its own coordinate system. Prefer the
// original printed area, but avoid marker/label/wall collisions on crowded maps.
function labelLayout(items,markers,joins){
 const avoid=[...markers.map(([k,x,y])=>[x,y,k===1?3.1:2.91]),...joins.map(([x,y])=>[Math.abs(x),y,2.4])];
 for(const p of items){
  const center=[p.cx,p.cy];
  const edges=p.corners.map((a,i)=>{
   const b=p.corners[(i+1)%p.corners.length],dx=b[0]-a[0],dy=b[1]-a[1];
   const signed=([x,y])=>((y-a[1])*dx-(x-a[0])*dy)/Math.hypot(dx,dy);
   const sign=Math.sign(signed(center));return q=>sign*signed(q)
  });
  const walls=p.features.flatMap(f=>f.lines.flatMap(ps=>ps.slice(1).map(([x,y],i)=>{
   const [u,v]=ps[i],dx=x-u,dy=y-v;
   return ([a,b])=>{
    const t=Math.max(0,Math.min(1,((a-u)*dx+(b-v)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(a-u-t*dx,b-v-t*dy)
   }
  })));
  for(const f of p.features)if(f.tag){
   const [u,v]=f.pos;
   let best=Infinity,pos=f.pos;
   function candidate(x,y){
    const q=[x,y],dist=(x-u)**2+(y-v)**2;
    if(dist>=best||edges.some(fn=>fn(q)<1.18))return;
    const block=Math.max(0,...avoid.map(([a,b,r])=>r-Math.hypot(x-a,y-b)));
    const near=Math.max(0,...walls.map(fn=>1.48-fn(q)));
    const score=dist+(block>0?100+block*500:0)+near**2*12;
    if(score<best){pos=q;best=score}
   }
   candidate(u,v);
   if(best>0)for(let j=-28;j<=28;j++)for(let k=-28;k<=28;k++)candidate(decimal(u+j/4),decimal(v+k/4));
   f.label=pos;avoid.push([...pos,2.45])
  }
 }
 return items
}
const drawn=new WeakMap();
export function labelPositions(atlas,page){
 const sheet=atlas.pages[page];
 if(!drawn.has(sheet))drawn.set(sheet,labelLayout(terrainPieces(atlas,page),sheet.markers,sheet.joins));
 return drawn.get(sheet)
}
function ruler(turn){
 let s='',labels='';
 for(let i=2;i<44;i+=2)s+='M'+i+' 0v60';
 for(let i=2;i<60;i+=2)s+='M0 '+i+'h44';
 const [w,h]=turn%180?[60,44]:[44,60];
 function label(x,y,value){
  // Inverse orientation, so the visible axes always start at the top left.
  for(let j=turn/90;j>0;j--)[x,y]=[y,(j%2?60:44)-x];
  labels+=text(x,y,1.12,value,undefined,turn)
 }
 for(let i=0;i<=w;i+=4)label(i,-1.58,i);
 for(let i=0;i<=h;i+=4)label(-1.65,i,i);
 return '<path d="'+s+'" fill="none" stroke="#c1d3d3" stroke-width=".065"/>'+labels
}
function text(x,y,size,value,color='#3b555b',turn=0){
 return `<text transform="translate(${x} ${y}) rotate(${-turn})" y="${size*.353}" fill="${color}" font-size="${size}" text-anchor="middle" font-weight="700">${value}</text>`
}
function badge(x,y,size,bg,label,turn,fs=size*1.1,diamond=false){
 const shape=diamond?`<rect x="${-size*.79}" y="${-size*.79}" width="${size*1.58}" height="${size*1.58}" rx=".22" transform="rotate(45)"/>`:`<circle r="${size}"/>`;
 return `<g transform="translate(${x} ${y})"><g fill="${bg}" stroke="#fff" stroke-width=".18">${shape}</g>${text(0,0,fs,label,'#fff',turn)}</g>`
}
function zoneLayer(style){
 const {shape,axis}=zones[style],edge=axis==='长'?'M-.41 0V60':'M0 -.41H44';
 const [x,y,x1,y1]=territory[style];
 return [0,1].map(i=>`<g transform="rotate(${i*180} 22 30)" stroke="${tone[i]}">
 <path d="${shape}" fill="${tone[i]}" fill-opacity=".135" stroke-width=".17"/>
 <path d="${edge}" stroke-width=".52"/></g>`).join('')+
 `<path d="M22 0V60M0 30H44" stroke="#789299" stroke-width=".09" stroke-dasharray=".45 .6"/>
 <path d="M${x} ${y}L${x1} ${y1}" stroke="#385666" stroke-width=".15" stroke-dasharray=".52 .48"/>`
}
function drawPiece(p,turn,chosen){
 const path=line(p.corners)+'Z';
 const shapes=p.features.map(({tag,d,label,lines})=>{
  const ink=d?tone[2]:tone[3];
  const stroke=lines.map(ps=>`<path d="${line(ps)}" fill="none" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${d?.65:.49}"/>`).join('');
  return stroke+(tag?badge(...label,1.14,ink,tag,turn,1.05):'')
 }).join('');
 return `<g data-plate="${p.index}" role="button" tabindex="0" aria-pressed="${chosen}" aria-label="底板 ${p.index+1}，${p.name}，${p.w} × ${p.h} 英寸，查看量距">
 <path class="board-plate" d="${path}" fill="${chosen?'#ffe7b6':'#f7f5ed'}" stroke="${chosen?'#a45005':'#627678'}" stroke-width="${chosen?.33:.13}"/>${shapes}</g>`
}
function guides(p,turn){
 const [x,y]=p.pin,[u,v]=p.aim;
 const stripe=`M${x<=22?0:44} ${y}H${x}V${y<=30?0:60} M${u<=22?0:44} ${v}H${u}V${v<=30?0:60}`;
 return `<g pointer-events="none"><path d="${stripe}" stroke="white" stroke-width=".37" fill="none"/>
 <path d="${stripe}" stroke="#943413" stroke-dasharray=".55 .33" stroke-width=".19" fill="none"/>
 <path d="M${x} ${y} L${u} ${v}" stroke="#c04913" stroke-width=".32"/>
 ${badge(x,y,1.16,'#983016','1',turn,1.45)}${badge(u,v,1.16,'#983016','2',turn,1.45)}</g>`
}
export function drawTerrain(atlas,r,turn,selected=-1){
 const {markers,joins}=atlas.pages[r.page],items=labelPositions(atlas,r.page);
 const current=items[selected];
 const flags=markers.map(([k,x,y])=>{
  const attack=r.zone.axis==='长'?x<22:y<30;
  const label=k===0?'本':k===1?'拓':'中';
  const ink=k===0?tone[attack?0:1]:k===1?'#256969':'#1f4353';
  return `<g data-marker="${k}">${badge(x,y,1.54,ink,label,turn,1.71,k===1)}</g>`
 }).join('');
 const zonesKey=joins.map(([x,y])=>badge(Math.abs(x),y,1.04,'#576378',x>0?'合':'分',turn,1.2)).join('');
 const hint=current?'底板量距，点选其他底板查看':'完整地形，点选底板查看量距';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 50 66" role="group" aria-label="布局 ${r.letter}，${r.zone.name}，${hint}，${markers.length} 个目标点">
 <rect width="44" height="60" fill="#fff" stroke="#52727b" stroke-width=".22"/>
 ${ruler(turn)}${zoneLayer(r.style)}
 ${items.map(p=>drawPiece(p,turn,p===current)).join('')}
 <g pointer-events="none" opacity="${current?.35:1}">${flags}${zonesKey}</g>
 ${current?guides(current,turn):''}
 </svg>`;
 return {svg,current}
}
export function terrainInfo(p,turn){
 if(!p)return '<span class="map-instruction">点底板查看量距 · 细格 2″ · 深色虚线为领地分界</span>';
 const nav=(key,icon,title)=>`<button type="button" data-map="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
 return `<div class="map-dimension">
 <div>${nav('prevPlate','‹','上一块底板')}<strong>${p.index+1} / 16　${p.name} · ${p.w} × ${p.h}″</strong>${nav('nextPlate','›','下一块底板')}</div>
 <div class="map-points"><span><b>1</b> ${distances(p.pin,turn)}</span><span><b>2</b> ${distances(p.aim,turn)}</span></div>
 <small>按当前画面桌边量到两个角。斜放时请对齐图中的实线边。</small></div>`
}
export function terrainLegend(){
 return `<section class="map-key"><h2>地形与目标点</h2>
 <div class="map-keys"><span><i class="mk-red">本</i>进攻方本阵</span><span><i class="mk-blue">本</i>防守方本阵</span>
 <span><i class="mk-center">中</i>中央目标</span><span><i class="mk-expand"><b>拓</b></i>扩张目标</span>
 <span><i>合</i>同一地形区</span><span><i>分</i>分开计算</span>
 <span><b class="mk-wall"></b>密集地形</span><span><b class="mk-wall mk-light"></b>轻型地形</span></div>
 <p>AB、CD、EF、GH 为地形组件编号。地形底板按标称尺寸绘制，建筑轮廓和标记位置为示意。量距按社区坐标计算，赛事裁定以手册为准。</p></section>`
}
