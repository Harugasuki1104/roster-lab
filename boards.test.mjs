import test from 'node:test';
import assert from 'node:assert/strict';
import {battlefield,missions,missionId,guideCrop,guideFile,schematic} from './app/battlefields.mjs';
import {verifyGuide} from './app/guide-file.mjs';

test('All ordered pairs use the same 45 pages regardless of which army is on the left',()=>{
 const unique=new Set(),updated=new Set();
 for(let i=0;i<5;i++){
  const m=missions[i];
  assert.equal(missionId(m.name),i);
  assert.equal(missionId(m.en),i);
  for(let j=0;j<5;j++)for(let k=0;k<3;k++){
   const r=battlefield(i,j,k);
   assert.deepEqual(r,battlefield(j,i,k));
   assert.equal(r.letter,'ABC'[k]);
   assert.equal(r.url,guideFile.url+'#page='+r.page);
   assert.ok(r.count===5||r.count===6);
   const box=guideCrop(r.page);
   assert.ok(box[0]>0&&box[1]>0&&box[2]<596&&box[3]<842);
   assert.match(schematic(r.style),/role="img"/);
   unique.add(r.page);
   if(r.revised)updated.add(r.page)
  }
 }
 assert.deepEqual([...unique],Array.from({length:45},(_,i)=>i+9));
 assert.deepEqual([...updated],[10,11,12,14,15,16,17,19,20,23,26,27,31,32,33,35,39,40,41,42,43,44,45,47,51,53]);
});
test('Representative task colours, deployment axes and invalid inputs',()=>{
 assert.equal(battlefield(missionId('干扰'),missionId('肃清敌人'),0).page,27);
 assert.equal(battlefield(1,2,0).zone.axis,'长');
 assert.equal(battlefield(2,4,1).page,43);
 assert.equal(battlefield(4,4,2).page,53);
 assert.equal(missionId('未选择'),-1);
 for(const args of [[0,5,0],[1,1,3],[-1,2,0],[1,2,.5],[1.3,1,0],[NaN,4,2]])assert.throws(()=>battlefield(...args),RangeError)
});
test('A nonmatching document is rejected before the renderer runs',async()=>{
 await assert.rejects(verifyGuide(new Blob(['test'])),/Event Companion/);
 await assert.rejects(verifyGuide(new Blob([new Uint8Array(guideFile.bytes)])),/Event Companion/);
});
