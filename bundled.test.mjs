import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {digest} from './app/online-source.mjs';
import {bundledSource} from './app/source-index.mjs';
import {unpackEmbedded,readBundlePack,canUseBundle} from './app/bundled.mjs';
import {battlefield} from './app/battlefields.mjs';
import {checkAtlas,drawTerrain,labelPositions,terrainInfo} from './app/terrain.mjs';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
test('offline boot verifies size, hash, version, cancellation and respects newer or portable data',async()=>{
 const bytes=gzipSync(Buffer.from('{"sample":4}'));
 const snapshot={version:bundledSource.version,sha:await digest(bytes),gzip:bytes.toString('base64'),length:12};
 assert.deepEqual(await unpackEmbedded(snapshot),{sample:4});
 for(const override of [{length:11},{length:14},{length:999999999},{version:'bad'},{sha:'0'.repeat(64)}])
  await assert.rejects(()=>unpackEmbedded({...snapshot,...override}));
 await assert.rejects(()=>readBundlePack(snapshot),/不匹配/);
 const ctrl=new AbortController();ctrl.abort();
 await assert.rejects(()=>unpackEmbedded(snapshot,ctrl.signal));
 assert.ok(canUseBundle({snapshot,installed:{version:'1.6.2'}}));
 assert.ok(!canUseBundle({snapshot,installed:{version:'2.0.0'}}));
 assert.ok(!canUseBundle({snapshot,portable:true}));
 assert.ok(!canUseBundle({snapshot,installed:bundledSource,cached:true}))
});
test('built-in 45 boards, all four orientations, markers, readable tags and valid two-point guides',
 {skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'},async()=>{
 const {atlas}=await snapshotForTests();checkAtlas(atlas);
 let count=0,labels=0,marks=0,features=0;
 for(let i=0;i<5;i++)for(let j=i;j<5;j++)for(let k=0;k<3;k++){
  const r=battlefield(i,j,k),sheet=atlas.pages[r.page],items=labelPositions(atlas,r.page);
  assert.equal(sheet.markers.length,r.count);marks+=r.count;
  const avoid=[...sheet.markers.map(([type,x,y])=>[x,y,type===1?3.1:2.91]),...sheet.joins.map(([x,y])=>[Math.abs(x),y,2.4])];
  for(const p of items){
   count++;features+=p.features.length;
   assert.ok(p.corners.includes(p.pin)&&p.corners.includes(p.aim)&&p.pin!==p.aim);
   assert.ok(p.corners.every(([x,y])=>x>=0&&x<=44&&y>=0&&y<=60));
   for(const f of p.features)if(f.tag){
    labels++;
    const [x,y]=f.label;
    for(const [u,v,d]of avoid)assert.ok(Math.hypot(x-u,y-v)>=d-1e-7);
    avoid.push([x,y,2.45])
   }
  }
  for(const turn of [0,90,180,270]){
   const {svg,plan}=drawTerrain(atlas,r,turn);
   assert.equal(plan.ids.length,r.page===36?9:8);
   assert.equal(plan.other.length,r.page===36?2:0);
   assert.match(svg,/data-grid="1"/);
   assert.doesNotMatch(svg,/>(AB|CD|EF|GH)<\/text>/);
   assert.equal((svg.match(/data-dim=/g)||[]).length,plan.lines.length);
   const numbered=drawTerrain(atlas,r,turn,-1,false);
   assert.ok(!numbered.plan);
   assert.match(numbered.svg,/>(AB|CD|EF|GH)<\/text>/);
   if(r.page===9&&turn===0)assert.ok(plan.lines.some(l=>l.distance===16.25));
   if(r.page===21&&turn===0)assert.ok(plan.lines.some(l=>l.distance===25));
   const size=turn%180?[60,44]:[44,60];
   const check=layout=>{
    const boxes=[],seen=new Set();
    for(const {plates,pos,start,distance,axis,label:v} of layout.lines){
     for(const p of plates)seen.add(p);
     assert.ok(start[axis]===0||start[axis]===size[axis]);
     assert.equal(pos[1-axis],start[1-axis]);
     assert.ok(Math.abs(distance-Math.abs(pos[axis]-start[axis]))<.001);
     assert.ok(distance>=0&&distance<=size[axis]/2);
     assert.ok(v.x-v.w>=-.05&&v.y-v.h>=-.05&&v.x+v.w<=size[0]+.05&&v.y+v.h<=size[1]+.05);
     for(const b of boxes)assert.ok(Math.abs(v.x-b.x)>=v.w+b.w||Math.abs(v.y-b.y)>=v.h+b.h);
     boxes.push(v)
    }
    assert.deepEqual(seen,new Set(layout.ids))
   };
   check(plan);
   assert.equal((svg.match(/data-marker=/g)||[]).length,r.count);
   assert.equal((svg.match(/data-plate=/g)||[]).length,16);
   assert.doesNotMatch(svg,/NaN|undefined|<image|<script/i);
   for(const p of items){
    const focus=drawTerrain(atlas,r,turn,p.index);
    assert.equal(focus.plan.lines.length,4);
    assert.deepEqual(focus.plan.ids,[p.index]);
    check(focus.plan);
    const caption=terrainInfo(p,turn);
    let [x,y]=p.pin;
    const [w,h]=turn%180?[60,44]:[44,60];
    [x,y]=[[x,y],[60-y,x],[44-x,60-y],[y,44-x]][turn/90];
    const X=x<=w/2?'左 '+(Math.round(x*100)/100):'右 '+(Math.round((w-x)*100)/100);
    const Y=y<=h/2?'上 '+(Math.round(y*100)/100):'下 '+(Math.round((h-y)*100)/100);
    assert.ok(caption.includes(X+'″ · '+Y+'″'),caption);
    assert.doesNotMatch(caption,/NaN|undefined/)
   }
  }
 }
 assert.deepEqual({count,labels,marks,features},{count:720,labels:360,marks:255,features:1260});
 const bad=structuredClone(atlas);bad.pages[21].pieces.pop();assert.throws(()=>checkAtlas(bad));
 assert.throws(()=>checkAtlas({...atlas,date:'wrong'}))
});
