// Coordinates and table-edge distances stay in inches. Text is laid out in
// viewer coordinates, so the four rotations can share one positioning rule.
const round=n=>Math.round(n*100)/100;
const extents=turn=>turn%180?[60,44]:[44,60];
const point=([x,y],turn)=>[[x,y],[60-y,x],[44-x,60-y],[y,44-x]][turn/90].map(round);
const back=['','translate(0 60) rotate(-90)','translate(44 60) rotate(180)','translate(44 0) rotate(90)'];
export function edgeDistances(p,turn){
 const [x,y]=point(p,turn),[w,h]=extents(turn);
 return [(x<=w/2?'左 '+x:'右 '+round(w-x))+'″',(y<=h/2?'上 '+y:'下 '+round(h-y))+'″'].join(' · ')
}
export function inchGrid(turn){
 const [w,h]=extents(turn);
 let minor='',major='',scale='';
 for(let i=1;i<44;i++)if(i%4)minor+='M'+i+' 0V60';else major+='M'+i+' 0V60';
 for(let i=1;i<60;i++)if(i%4)minor+='M0 '+i+'H44';else major+='M0 '+i+'H44';
 for(let i=0;i<=w;i+=4)scale+=`<text x="${i}" y="-1.21">${i}</text>`;
 for(let i=0;i<=h;i+=4)scale+=`<text x="-1.62" y="${round(i+.4)}">${i}</text>`;
 return `<g stroke="#637c7f" fill="none" pointer-events="none"><path data-grid="1" d="${minor}" stroke-width=".048" opacity=".32"/><path data-grid="4" d="${major}" stroke-width=".084" opacity=".56"/></g>`+
  `<g transform="${back[turn/90]}" font-family="Arial,sans-serif" font-size="1.24" font-weight="700" fill="#395358" text-anchor="middle" pointer-events="none">${scale}</g>`
}
// The plate centres are *nearly* point-symmetric. Match the actual polygons,
// not adjacent indices. Keep both sets of measurements for an offset pair.
function isMate(p,q){
 return p.w===q.w&&p.h===q.h&&p.corners.every(([x,y])=>
  q.corners.some(([a,b])=>Math.hypot(x+a-44,y+b-60)<.09))
}
export function halfPlates(items,turn){
 const active=[],seen=new Set(),other=[];
 for(const p of items){
  if(seen.has(p))continue;
  const mate=items.find(q=>p!==q&&!seen.has(q)&&isMate(p,q));
  seen.add(p);
  if(!mate){active.push(p);other.push(p.index);continue}
  seen.add(mate);
  const [x,y]=point([p.cx,p.cy],turn),[u,v]=point([mate.cx,mate.cy],turn);
  const delta=turn%180?x-u:y-v;
  active.push((Math.abs(delta)<.05?(turn%180?y-v:x-u):delta)>0?p:mate)
 }
 return {active,other}
}
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const simple=v=>Number.isInteger(v)?0:Number.isInteger(v*2)?4:Number.isInteger(v*4)?7:12;
function measureCorner(p){
 // A square placement needs two offsets. For an angled plate a third
 // measurement fixes its direction. Prefer whole-inch points far apart.
 const costs=p.corners.map(([x,y],i)=>({
  i,score:simple(x)+simple(y)+.13*(Math.min(x,44-x)+Math.min(y,60-y))+(p.corners[i]===p.pin?0:.22)
 }));
 let best=Infinity,result;
 for(const {i,score}of costs){
  const a=p.corners[i];
  const pick=(n,more=[])=>{if(n<best){best=n;result=[[a,0],[a,1],...more]}};
  if(p.angle%90===0){pick(score);continue}
  for(const b of p.corners){
   if(gap(a,b)<Math.min(3.5,p.w-.1))continue;
   for(const axis of [0,1]){
    const leverage=Math.abs(b[1-axis]-a[1-axis]);
    if(leverage<1.5)continue;
    const d=Math.min(b[axis],(axis?60:44)-b[axis]);
    pick(score+simple(b[axis])+.06*d+6/leverage-gap(a,b)*.12,[[b,axis]])
   }
  }
 }
 return result||[[p.pin,0],[p.pin,1]]
}
// Two edge-sharing groups in this diagonal layout use their outermost
// corners. This removes repeated measurements at the shared short edges.
const diagonal=[
 [[8,34,0]],[[4,36,2]],[[18,41,2],[29.5,35,1]],[[40,38,2]],[[28,42,0]],
 [[7,51,2],[3,45.25,0]],[[17,53,2],[25,47,0]],[[39,55,2],[27.5,55,1]]
];
function offsets(p,page){
 if(page===21){
  const flipped=p.index<8;
  const group=diagonal[flipped?7-p.index:p.index-8];
  const refs=group?.flatMap(([x,y,k])=>{
   const a=p.corners.find(v=>gap(v,flipped?[44-x,60-y]:[x,y])<.055);
   return k===2?[[a,0],[a,1]]:[[a,k]]
  });
  if(refs?.length&&refs.every(([a])=>a))return refs
 }
 return measureCorner(p)
}
function makeLine(p,anchor,axis,turn,number){
 const pos=point(anchor,turn),dim=extents(turn);
 if(turn%180)axis=1-axis;
 const start=pos.slice(),lo=pos[axis]<=dim[axis]/2;
 start[axis]=lo?0:dim[axis];
 const distance=round(Math.abs(pos[axis]-start[axis]));
 return {pos,start,axis,distance,number,plates:[p.index],lo,text:distance+'″'}
}
function collect(plates,page,turn,selected){
 const lines=[];
 for(const p of plates){
  const pins=selected?[[p.pin,0],[p.pin,1],[p.aim,0],[p.aim,1]]:offsets(p,page);
  for(const [a,k]of pins){
   const l=makeLine(p,a,k,turn,selected?(a===p.pin?1:2):0);
   const same=lines.find(v=>v.axis===l.axis&&gap(v.pos,l.pos)<.055);
   if(!same)lines.push(l);
   else if(!same.plates.includes(p.index))same.plates.push(p.index)
  }
 }
 return lines
}
const box=(x,y,w,h)=>({x,y,w,h});
const intersects=(a,b,g=0)=>Math.abs(a.x-b.x)<a.w+b.w+g&&Math.abs(a.y-b.y)<a.h+b.h+g;
function arrange(list,items,markers,joins,turn,selected){
 const [width,height]=extents(turn),avoid=[],walls=[],placed=[];
 const dot=(xy,rad)=>avoid.push(box(...point(xy,turn),rad,rad));
 for(const [,x,y]of markers)dot([x,y],1.68);
 for(const [x,y]of joins)dot([Math.abs(x),y],1.07);
 for(const p of items){
  for(const f of p.features){
   if(f.tag)dot(f.label,1.23);
   for(const path of f.lines){
    for(let j=1;j<path.length;j++){
     const a=point(path[j-1],turn),b=point(path[j],turn);
     const n=Math.max(1,Math.ceil(gap(a,b)/.8));
     for(let k=0;k<=n;k++)walls.push(box(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,.38,.38))
    }
   }
  }
 }
 const floats=list.map(l=>box(...l.pos,selected?.94:.2,selected?.94:.2));
 const strokes=list.map(l=>box((l.pos[0]+l.start[0])/2,(l.pos[1]+l.start[1])/2,
       Math.abs(l.pos[0]-l.start[0])/2,Math.abs(l.pos[1]-l.start[1])/2));
 for(const l of list){
  const size=selected?1.64:l.text.length>4?1.38:1.52;
  const w=round(size*((l.text.length-1)*.29+.26-(l.text.includes('.')?.13:0))+.11),h=round(size*.50);
  const [a,b]=l.pos,away=l.lo?-1:1;
  const d=selected?1.12:.42;
  const options=[];
  function candidate(x,y,cost){
   x=round(x);y=round(y);
   if(x-w<-.04||y-h<-.04||x+w>width+.04||y+h>height+.04)return;
   const test=box(x,y,w,h);
   if(floats.some(q=>intersects(test,q,.015)))return;
   let blocked=0;
   for(const q of avoid)if(intersects(test,q,.015))blocked++;
   if(blocked&&!selected)return;
   let ink=0;for(const q of walls)if(intersects(test,q))ink++;
   for(const s of strokes)if(intersects(test,s,.015))cost+=.78;
   const dx=Math.max(0,Math.abs(x-a)-w),dy=Math.max(0,Math.abs(y-b)-h);
   options.push({...test,size,cost:cost+Math.hypot(dx,dy)+ink*.94+blocked*16})
  }
  for(const side of [-1,1])for(const extra of [0,.65,1.45,2.4,3.65,5.2,7.3,9.6,12.5]){
   const along=away*((l.axis?h:w)+extra+d);
   const over=side*((l.axis?w:h)+.17);
   const x=a+(l.axis?over:along),y=b+(l.axis?along:over);
   candidate(x,y,Math.max(0,Math.abs(along)-l.distance)*1.6);
   if(extra<=3.65)candidate(a+(l.axis?over:-along),b+(l.axis?-along:over),4.25+extra);
   if(extra<=5.2)candidate(a+(l.axis?0:along),b+(l.axis?along:0),1.38);
   if(extra<=2.4)candidate(a+(l.axis?side*(w+.23+d):along),b+(l.axis?along:side*(h+.23+d)),2.2)
  }
  l.options=options.sort((a,b)=>a.cost-b.cost)
 }
 // Reserve scarce slots first. Relax nearby labels before using a short
 // leader to place an otherwise blocked dimension off its own line.
 const order=list.slice().sort((a,b)=>a.options.filter(c=>c.cost<4.5).length-b.options.filter(c=>c.cost<4.5).length||b.text.length-a.text.length);
 for(const l of order){
  let best=l.options.find(v=>!placed.some(b=>intersects(b,v,.09)));
  if(!best){
   const [a,b]=l.pos,w=round((l.text.length*.58+.11)*.69),h=.69;
   for(let r=1;r<15&&!best;r+=.5)for(let i=0;i<24&&!best;i++){
    const v=box(round(a+r*Math.sin(i*Math.PI/12)),round(b+r*Math.cos(i*Math.PI/12)),w,h);
    if(v.x-w>.06&&v.y-h>.06&&v.x+w<width-.06&&v.y+h<height-.06&&
       ![...avoid,...floats,...placed].some(b=>intersects(b,v,.08)))best={...v,size:1.38,leader:true}
   }
  }
  if(!best)throw Error('地形尺寸标注空间不足');
  l.label=best;placed.push(best);delete l.options
 }
 return list
}
const cache=new WeakMap();
export function placementPlan(items,sheet,page,turn,current=null){
 if(!cache.has(items))cache.set(items,new Map());
 const pages=cache.get(items),key=turn+'-'+(current?.index??'half');
 if(!pages.has(key)){
  const {active,other}=current?{active:[current],other:[]}:halfPlates(items,turn);
  const list=collect(active,page,turn,current);
  const lines=arrange(list,items,sheet.markers,sheet.joins,turn,current);
  pages.set(key,{lines,other,ids:active.map(v=>v.index)})
 }
 return pages.get(key)
}
function layer(content,turn,mode){
 return `<g data-dimensions="${mode}" transform="${back[turn/90]}" aria-hidden="true" pointer-events="none">${content}</g>`
}
function onDark({x,y},turn,style,items){
 const [u,v]=[[x,y],[y,60-x],[44-x,60-y],[44-y,x]][turn/90];
 // Bright numerals over the deployment fills, dark ink over the board and the bases.
 function side(a,b){
  if(style==='s')return b<=(a<=22?20:12);
  if(style==='w')return a<=(b<=30?14:8);
  if(style==='h')return b<=18;
  if(style==='l')return a<=12;
  if(style==='d')return a/44+b/30<=1;
  return a<=22&&b<=30&&Math.hypot(a-22,b-30)>=9
 }
 if(!side(u,v)&&!side(44-u,60-v))return false;
 return !items.some(({corners:c})=>{
  const signs=c.map(([a,b],i)=>{const [m,n]=c[(i+1)%c.length];return (u-a)*(n-b)-(v-b)*(m-a)});
  return signs.every(z=>z>=0)||signs.every(z=>z<=0)
 })
}
export function dimensionArt(plan,turn,current,style,items){
 const seen=new Set(),{lines}=plan;
 let rays='',dots='',captions='',leaders='';
 const color=current?'#9b390f':'#122c35';
 for(const {start,pos,label,text,number,axis,plates} of lines){
  const [x,y]=pos,[sx,sy]=start;
  rays+=`M${sx} ${sy}L${x} ${y}`;
  if(!seen.has(pos.join())){
   seen.add(pos.join());
   dots+=current?`<circle cx="${x}" cy="${y}" r=".94" fill="${color}" stroke="#fff" stroke-width=".15"/><text x="${x}" y="${round(y+.45)}" fill="white" font-size="1.26">${number}</text>`:
    `<circle cx="${x}" cy="${y}" r=".245" fill="#142a30" stroke="#fff" stroke-width=".082"/>`
  }
  if(label.leader)leaders+=`M${x} ${y}L${label.x} ${label.y}`;
  const contrast=onDark(label,turn,style,items)?'fill="#fff" stroke="#15323c" stroke-width=".19"':'';
  captions+=`<text ${contrast} data-dim="${axis?'y':'x'}" data-for="${plates.join(' ')}" x="${label.x}" y="${round(label.y+label.size*.353)}" font-size="${label.size}" textLength="${round(label.w*2-.17)}" lengthAdjust="spacingAndGlyphs">${text}</text>`;
 }
 const path=`<path d="${rays}" stroke="white" opacity=".88" stroke-width="${current?.32:.164}" fill="none"/><path d="${rays}" fill="none" stroke="${color}" opacity="${current?1:.83}" stroke-width="${current?.135:.083}" ${current?'stroke-dasharray=".44 .25"':''}/>`;
 const edge=current?`<path d="M${point(current.pin,turn).join(' ')}L${point(current.aim,turn).join(' ')}" stroke="#cc5424" stroke-width=".28"/>`:'';
 return {under:current?'':layer(path,turn,'rays'),
  over:layer((current?path:'')+edge+(leaders?`<path d="${leaders}" stroke="${color}" stroke-width=".08" fill="none"/>`:'')+
   `<g text-anchor="middle" font-family="Arial,sans-serif" font-weight="700">${dots}<g fill="${color}" stroke="#fff" stroke-width=".24" stroke-linejoin="round" paint-order="stroke">${captions}</g></g>`,turn,current?'single':'half')}
}
