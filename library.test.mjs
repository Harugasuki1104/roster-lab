import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup,decode,save,read,merge,cloneRoster} from './app/library.mjs';
const r={id:'1',name:'试验',faction:'风帆团',limit:2000,det:[],mission:'',code:'TEST',units:[],source:''};
test('持久化、清空后不自动回填、同编码恢复与副本独立',()=>{
 const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]}};
 assert.deepEqual(read(storage,()=>[r]),[r]);save(storage,[]);assert.equal(read(storage,()=>[r]).length,0);
 save(storage,[r]);const a=read(storage);assert.deepEqual(a,[r]);
 const b=merge(a,decode(backup(a)));assert.equal(b.length,2);assert.notEqual(b[0].id,b[1].id);
 const c=cloneRoster(r);c.units.push({});assert.equal(r.units.length,0);
 assert.throws(()=>decode(backup([c])));assert.throws(()=>decode('{}'));assert.throws(()=>decode(backup([r,r])));
});
