import test from 'node:test';
import assert from 'node:assert/strict';
import {inAndroid,fileMessages,androidFiles} from './app/android.mjs';
function phone(){
 const calls=[],messages=[],notify=[],host={location:{origin:'https://appassets.androidplatform.net',pathname:'/roster/index.html'},navigator:{userAgent:'Test WebView RosterLabApp/0.1.0'},
  addEventListener(k,cb){calls.push(cb)},removeEventListener(k,cb){assert.equal(calls[0],cb)}};
 const bridge=androidFiles(t=>notify.push(t),host);
 const port={start(){this.started=true},postMessage(x){messages.push(x)}};
 return {host,bridge,port,receive:calls[0],messages,notify}
}
test('Only a local application page can use Android document actions',()=>{
 const {host}=phone();assert.ok(inAndroid(host));
 assert.equal(androidFiles(()=>{},{}),null);
 for(const location of [{...host.location,origin:'https://example.org'},{...host.location,pathname:'/preview'}]){
  assert.equal(inAndroid({...host,location}),false)
 }
 assert.equal(inAndroid({...host,navigator:{userAgent:'Mobile'}}),false)
});
test('Document transfer keeps surrogate pairs intact and sanitizes file labels',()=>{
 const body='甲'.repeat(32767)+'🛡️'+'乙'.repeat(67540)+'𠮷';
 const [first,...messages]=fileMessages('台:账/新?稿.json',body);
 assert.equal(first,'save:台_账_新_稿.json');assert.equal(messages.pop(),'end');
 for(const msg of messages){
  assert.ok(msg.startsWith('data:'));assert.ok(msg.length<=32773);
  assert.doesNotMatch(msg,/[\uD800-\uDBFF]$/);assert.doesNotMatch(msg.slice(5),/^[\uDC00-\uDFFF]/)
 }
 assert.equal(messages.map(x=>x.slice(5)).join(''),body);
 assert.deepEqual([...fileMessages('test.txt','')],['save:test.txt','end'])
});
test('The document bridge serializes save requests, reports cancellation and releases its lock',()=>{
 const {bridge,port,receive,messages,notify}=phone();
 receive({data:'x',ports:[port]});bridge.save('a.txt','a');assert.match(notify.pop(),/尚未就绪/);
 receive({data:'roster-lab:android',ports:[port]});assert.ok(port.started);
 bridge.save('b.txt','b');bridge.save('c.txt','c');
 assert.deepEqual(messages,['save:b.txt','data:b','end']);assert.match(notify.pop(),/上一次/);
 port.onmessage({data:'cancel'});assert.match(notify.pop(),/取消/);
 bridge.save('d.txt','d');assert.deepEqual(messages.slice(-3),['save:d.txt','data:d','end']);
 port.onmessage({data:'ok'});assert.match(notify.pop(),/已保存/);
 port.postMessage=()=>{throw Error('offline')};
 bridge.save('e.txt','e');assert.match(notify.pop(),/无法导出/)
});
