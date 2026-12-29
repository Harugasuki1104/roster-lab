import {inchGrid,edgeDistances,placementPlan,dimensionArt} from './map-dimensions.mjs';
// Original field diagram. Coordinates are in inches on a 44 × 60 table.
// All text and path instructions below are generated from validated numbers.
import {guideFile,zones} from './battlefields.mjs';
const finite=Number.isFinite;
const at=(v,hi)=>finite(v)&&v>=0&&v<=hi;
const decimal=n=>Math.round(n*100)/100;
const short=n=>Math.abs(n-Math.round(n*4)/4)<.035?Math.round(n*4)/4:decimal(n);
const asPoint=([x,y])=>[short(x),short(y)];
const line=(ps)=>'M'+ps.map(p=>p.join(' ')).join('L');
const tone=['#9f2431','#076382','#087962','#985b00','#183b49'];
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
 const pts=h===8?[[0,6],[11.5,0],[11.5,8],[0,8]]:[[0,0],[w,0],[w,h],[0,h]];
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
 <path d="${shape}" fill="${tone[i]}" fill-opacity=".94" stroke-width=".14"/>
 <path d="${edge}" stroke-width=".52"/></g>`).join('')+
 `<path d="M22 0V60M0 30H44" stroke="#789299" stroke-width=".09" stroke-dasharray=".45 .6"/>
 <path d="M${x} ${y}L${x1} ${y1}" stroke="#385666" stroke-width=".15" stroke-dasharray=".52 .48"/>`
}
function drawPiece(p,turn,chosen,annotated){
 const path=line(p.corners)+'Z';
 const shapes=p.features.map(({tag,d,label,lines})=>{
  const ink=d?tone[2]:tone[3];
  const stroke=lines.map(ps=>`<path d="${line(ps)}" fill="none" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${d?.65:.49}"/>`).join('');
  if(!annotated)return stroke+(tag?badge(...label,1.14,ink,tag,turn,1.05):'');
  return lines.map(ps=>{
   const path=line(ps);
   const detail=d?'#2ba28c':'#dda44b',w=d?.96:.58;
   const joint=ps.map(([x,y])=>`<rect x="${decimal(x-w*.57)}" y="${decimal(y-w*.57)}" width="${w*1.14}" height="${w*1.14}" rx=".16" fill="${ink}" stroke="${d?'#005446':'#70420a'}" stroke-width=".08" transform="rotate(${p.angle} ${x} ${y})"/>`).join('');
   return `<g stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${path}" stroke="#203b36" stroke-opacity=".24" stroke-width="${w+.19}" transform="translate(.10 .12)"/><path d="${path}" stroke="${ink}" stroke-width="${w}"/><path d="${path}" stroke="${detail}" stroke-width="${w*.37}" stroke-dasharray=".42 .22" />${joint}</g>`
  }).join('')
 }).join('');
 return `<g data-plate="${p.index}" role="button" tabindex="0" aria-pressed="${chosen}" aria-label="底板 ${p.index+1}，${p.name}，${p.w} × ${p.h} 英寸，查看量距">
 <path class="board-plate" d="${path}" fill="${chosen?'#ffe7b6':'#edece5'}" stroke="${chosen?'#a45005':'#627678'}" stroke-width="${chosen?.33:.13}"/>${shapes}</g>`
}
export function drawTerrain(atlas,r,turn,selected=-1,measured=true){
 const {markers,joins}=atlas.pages[r.page],items=labelPositions(atlas,r.page);
 const current=items[selected];
 const plan=measured||current?placementPlan(items,atlas.pages[r.page],r.page,turn,current):null;
 const art=plan?dimensionArt(plan,turn,current,r.style,items):null;
 const flags=markers.map(([k,x,y])=>{
  const attack=r.zone.axis==='长'?x<22:y<30;
  const label=k===0?'本':k===1?'拓':'中';
  const ink=k===0?tone[attack?0:1]:k===1?'#256969':'#1f4353';
  return `<g data-marker="${k}">${badge(x,y,1.54,ink,label,turn,1.71,k===1)}</g>`
 }).join('');
 const zonesKey=joins.map(([x,y])=>badge(Math.abs(x),y,1.04,'#576378',x>0?'合':'分',turn,1.2)).join('');
 const hint=current?'底板量距，点选其他底板查看':plan?'半场摆放尺寸，每格 1 英寸，点选底板查看量距':'完整地形，点选底板查看量距';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 50 66" role="group" aria-label="布局 ${r.letter}，${r.zone.name}，${hint}，${markers.length} 个目标点">
 <rect width="44" height="60" fill="#fff" stroke="#52727b" stroke-width=".22"/>
 ${zoneLayer(r.style)}${inchGrid(turn)}${art?.under||''}
 ${items.map(p=>drawPiece(p,turn,p===current,!!plan)).join('')}
 <g pointer-events="none" opacity="${current?.35:1}">${flags}${zonesKey}</g>
 ${art?.over||''}
 </svg>`;
 return {svg,current,plan}
}
export function terrainInfo(p,turn,plan=null){
 if(!p&&plan)return '<span class="map-instruction"><b>每格 1″</b>　沿细线从桌边量到黑点 · '+(plan.other.length?'中央错位的两块分别标注，其余旋转 180° 对称':'另一半绕桌心旋转 180°')+'</span><small class="dim-tip">点底板查看两角尺寸</small>';
 if(!p)return '<span class="map-instruction">每格 1″ · 点击底板查看尺寸 · 深色虚线为领地分界</span>';
 const nav=(key,icon,title)=>`<button type="button" data-map="${key}" aria-label="${title}" title="${title}">${icon}</button>`;
 return `<div class="map-dimension">
 <div>${nav('prevPlate','‹','上一块底板')}<strong>${p.index+1} / 16　${p.name} · ${p.w} × ${p.h}″</strong>${nav('nextPlate','›','下一块底板')}</div>
 <div class="map-points"><span><b>1</b> ${edgeDistances(p.pin,turn)}</span><span><b>2</b> ${edgeDistances(p.aim,turn)}</span></div>
 <small>每格 1″ · 斜放时对齐橙线。再点该底板返回半场标注。</small></div>`
}
export function terrainLegend(original=false){
 if(original)return `<section class="map-key"><h2>原图怎么看</h2>
 <div class="map-keys"><span><b class="mk-wall"></b>密集地形</span><span><b class="mk-wall mk-light"></b>轻型地形</span></div>
 <p>城堡是本阵目标，圆框和菱形框里的骷髅分别代表中央和扩张目标。睁眼表示同一块地形区，划线的眼睛表示分开计算。</p>
 <p>数字标注的是英寸。字母只用于辨认地形组件，按图中轮廓就能摆放。要量某一块底板，切换到「摆放尺寸」后点它。</p></section>`;
 return `<section class="map-key"><h2>地形与目标点</h2>
 <div class="map-keys"><span><i class="mk-red">本</i>进攻方本阵</span><span><i class="mk-blue">本</i>防守方本阵</span>
 <span><i class="mk-center">中</i>中央目标</span><span><i class="mk-expand"><b>拓</b></i>扩张目标</span>
 <span><i>合</i>同一地形区</span><span><i>分</i>分开计算</span>
 <span><b class="mk-wall"></b>密集地形</span><span><b class="mk-wall mk-light"></b>轻型地形</span></div>
 <p>细格 1″，粗格 4″。数字为距对应桌边的英寸数。切换到「地形编号」可查看 AB、CD、EF、GH 组件标记。地形底板按标称尺寸绘制，建筑轮廓和标记位置为示意。量距按社区坐标计算，赛事裁定以手册为准。</p></section>`
}
