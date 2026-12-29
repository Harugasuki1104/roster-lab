// Build-time adapter for the community's 60 × 44 inch coordinates.
// Export nominal boards, measured placement and wall segments only.
// No page renders, original contours, publication text or other assets.
import {battlefield,guideFile} from './app/battlefields.mjs';
import {markerNotes} from './terrain-refs.mjs';
const pairs=['take-vs-take','take-vs-purge','take-vs-disrupt','take-vs-recon','take-vs-prio',
 'purge-vs-purge','purge-vs-disrupt','purge-vs-recon','purge-vs-assets','disrupt-vs-disrupt',
 'disrupt-vs-recon','disrupt-vs-assets','recon-vs-recon','recon-vs-assets','assets-vs-assets'];
const styles={'tipping-point':'s','search-and-destroy':'q','dawn-of-war':'l','hammer-and-anvil':'h','crucible-of-battle':'d','sweeping-engagement':'w'};
const sizes={Big:[11.5,7],Long:[10,2.5],Short:[6,2],Small:[6,4],Triangle:[11.5,8]};
const round=x=>Math.round(x*1000)/1000;
function centroid(template){
 const pts=template.footprint.points;
 let x=0,y=0,sum=0;
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],d=a.x*b.y-b.x*a.y;
  x+=(a.x+b.x)*d;y+=(a.y+b.y)*d;sum+=d
 }
 if(!sum)throw Error('Degenerate footprint');
 return [x/(3*sum),y/(3*sum)]
}
function rotate(x,y,a){
 const s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180);
 return [x*c-y*s,x*s+y*c]
}
function withOrigin(x,y,dx,dy){
 return [round(x+dx),round(y+dy)]
}
function simplify(t,lookup){
 const id=Object.keys(sizes).find(k=>t.name.startsWith('Battlemaster '+k));
 const [w,h]=sizes[id],[x,y]=centroid(t),dx=w/2-x,dy=h/2-y;
 const features=t.features.map(f=>{
  const ref=lookup.get(f.template),[mx,my]=centroid(ref);
  const px=f.position.x-dx,py=f.position.y-dy;
  const mark=ref.name.slice('Battlemaster '.length);
  const strokes=ref.walls.map(s=>s.points.map(p=>{
   const v=(p.x-mx)*(f.mirror==='horizontal'?-1:1),u=(p.y-my)*(f.mirror==='vertical'?-1:1);
   return withOrigin(px,py,...rotate(v,u,f.rotation_degrees||0))
  }));
  return [/^(AB|CD|EF|GH)$/.test(mark)?mark:'',ref.terrain_category==='dense'?1:0,round(px),round(py),strokes]
 });
 return {dx,dy,type:[w,h,h===8&&x<5?1:0,features]}
}
export function makeTerrain(bundle){
 const layouts=new Map(bundle.terrain_layouts.map(l=>[l.id,l]));
 const lookup=new Map(bundle.terrain_templates.map(t=>[t.id,t]));
 const types=[],pages={},cache=new Map();
 for(let a=0;a<5;a++)for(let b=a;b<5;b++)for(let v=0;v<3;v++){
  const {page,style,count}=battlefield(a,b,v);
  const key='bm-'+pairs[Math.floor((page-9)/3)]+'-0'+(v+1);
  const l=layouts.get(key),[markers,joins]=markerNotes[page];
  if(styles[l?.deployment_pattern_id]!==style||l?.pieces.length!==16||markers.length!==count)
   throw Error('Terrain check failed at page '+page);
  const pieces=l.pieces.map(p=>{
   if(!cache.has(p.template)){
    const obj=simplify(lookup.get(p.template),lookup);
    obj.ref=types.push(obj.type)-1;
    cache.set(p.template,obj)
   }
   const {ref,dx,dy}=cache.get(p.template),angle=((p.rotation_degrees||0)+90)%360;
   const [x,y]=withOrigin(44-p.position.y,p.position.x,...rotate(dx,dy,angle));
   return [ref,x,y,round(angle)]
  });
  pieces.sort((u,v)=>u[2]-v[2]||u[1]-v[1]);
  pages[page]={pieces,markers,joins}
 }
 return {date:guideFile.date,types,pages}
}
