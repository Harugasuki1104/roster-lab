import test from 'node:test';
import assert from 'node:assert/strict';
import {battlefield,missions,missionId,guideCrop,guideFile,schematic} from './app/battlefields.mjs';
import {readFileSync} from 'node:fs';
import {inchGrid} from './app/map-dimensions.mjs';
import {verifyGuide,fetchGuide} from './app/guide-file.mjs';
import {pdfModulePrefix,guideFailure} from './app/guide-compat.mjs';
import {runInNewContext} from 'node:vm';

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

function pdfRealm(worker,legacy) {
 // Simulate the HTML module and an independent worker with/without the new
 // APIs. The test uses the exact prefix inserted before each vendor module.
 const old=legacy?'delete Promise.withResolvers;delete ArrayBuffer.prototype.transferToFixedLength;':'';
 return runInNewContext(old+'(()=>{'+pdfModulePrefix(worker)+
  'return {P:Promise,B:ArrayBuffer,nativeP:globalThis.Promise,nativeB:globalThis.ArrayBuffer}})()',
  {structuredClone});
}
test('Legacy WebViews can start the manual reader and its worker without mutating built-ins',async()=>{
 for(const worker of [false,true]){
  const {P,B,nativeP,nativeB}=pdfRealm(worker,true);
  assert.equal(nativeP.withResolvers,undefined);
  assert.equal(nativeB.prototype.transferToFixedLength,undefined);
  assert.equal(B===nativeB,!worker);
  const ok=P.withResolvers(),failed=P.withResolvers();
  assert.ok(ok.promise instanceof nativeP);
  ok.resolve(32);ok.reject(Error('late'));
  assert.equal(await ok.promise,32);
  failed.reject(Error('cancel'));
  await assert.rejects(failed.promise,/cancel/);
  const modern=pdfRealm(worker,false);
  assert.equal(modern.P,modern.nativeP);
  assert.equal(modern.B,modern.nativeB)
 }
});
test('Legacy font buffers are fixed-length, transferable, and preserve the byte range',()=>{
 const {B,nativeB}=pdfRealm(true,true);
 assert.ok(new nativeB(8) instanceof B);
 assert.ok(B.isView(new Uint8Array(3)));
 for(const [size,expected] of [[undefined,[7,8,9]],[0,[]],[2,[7,8]],[5,[7,8,9,0,0]]]){
  const buf=new B(3);
  new Uint8Array(buf).set([7,8,9]);
  const out=buf.transferToFixedLength(size);
  assert.ok(out instanceof nativeB);
  assert.deepEqual(Array.from(new Uint8Array(out)),expected);
  assert.equal(buf.byteLength,0);
  assert.throws(()=>buf.transferToFixedLength(1))
 }
});
test('Manual diagnostics distinguish selection, parsing and drawing without exposing paths',()=>{
 const ua='Android 14 Chrome/113.0.5672.136 RosterLabApp/0.2.4';
 const ex=Error('unreadable /private/test.pdf');
 assert.match(guideFailure(ex,'verify',ua),/读取 PDF/);
 assert.match(guideFailure(ex,'open',ua),/校验通过.*WebView 113/);
 assert.match(guideFailure(ex,'render',ua),/绘制失败/);
 assert.doesNotMatch(guideFailure(ex,'open',ua),/private|Android 14|5672/);
 assert.equal(guideFailure(Error('手册页数不符'),'open',ua),'手册页数不符');
 assert.equal(battlefield(1,3,2).page,32)
});

test('The 44 by 60 inch grid uses 1 inch steps, with major rules every 4 inches',()=>{
 for(const turn of [0,90,180,270]){
  const svg=inchGrid(turn);
  const paths=new Map([...svg.matchAll(/data-grid="(\d)" d="([^"]+)"/g)].map(m=>[+m[1],m[2].split('M').slice(1)]));
  assert.equal(paths.get(1).length+paths.get(4).length,102);
  for(let i=1;i<44;i++)assert.ok(paths.get(i%4?1:4).includes(i+' 0V60'));
  for(let i=1;i<60;i++)assert.ok(paths.get(i%4?1:4).includes('0 '+i+'H44'));
  assert.ok(svg.includes('x="'+(turn%180?60:44)+'" y="-1.21"'))
 }
});
test('Original boards: pinned Android and browser sources, partial or full response, no unverified PDF',async()=>{
 const android=readFileSync(new URL('./android/Downloads.java',import.meta.url),'utf8');
 assert.ok(android.includes(guideFile.url));
 assert.ok(android.replaceAll('_','').includes(String(guideFile.bytes)));
 const ctrl=new AbortController();
 for(const native of [true,false]){
  const progress=[];
  const blob=await fetchGuide(ctrl.signal,v=>progress.push(v),async(url,options)=>{
   assert.equal(url,native?'/roster/event-companion.pdf':guideFile.url);
   assert.equal(options.headers.Range,native?undefined:'bytes=0-'+(guideFile.bytes-1));
   assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
   return new Response(new Uint8Array(guideFile.bytes),{status:native?200:206})
  },native);
  assert.equal(progress.at(-1),100);
  assert.equal(blob.size,guideFile.bytes);
  await assert.rejects(verifyGuide(blob),/Event Companion/)
 }
 for(const request of [
  async()=>new Response('missing',{status:404}),
  async()=>new Response('wrong',{headers:{'Content-Length':'5'}}),
  async()=>new Response('short'),
  async()=>new Response(new Uint8Array(guideFile.bytes+1)),
  async()=>({status:200,redirected:true})
 ])await assert.rejects(fetchGuide(ctrl.signal,()=>{},request,false));
 ctrl.abort();
 await assert.rejects(fetchGuide(ctrl.signal,()=>{},async()=>new Response('cancelled'),true),{name:'AbortError'})
});
