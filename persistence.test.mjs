import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup,decode,KEY} from './app/library.mjs';
import {newHistory,sameRevision} from './app/archive.mjs';
import {openLibrary,packed,localText,localRecord} from './app/persistence.mjs';
import {createMirror} from './app/file-mirror.mjs';
import {portablePage,storageNotice} from './app/backup-view.mjs';
const item=(name='金甲')=>({id:name,name,faction:'玄岩卫',limit:2000,det:[],mission:'',code:'',source:'',units:[]});
const opts={seed:()=>[item('初始样表')],picker:null,policy:null};
function local(initial=null){
 let value=initial;
 return {getItem(){return value},setItem(k,v){
  if(this.full)throw new DOMException('full','QuotaExceededError');value=v
 }}
}
function memory(){
 const map=new Map();
 return {
  async get(k){return map.get(k)||null},
  async set(k,data){map.set(k,data)},
  async write(before,next,reason){
   if(this.fail)throw Error('磁盘空间不足');
   const old=map.get('head');
   if(!sameRevision(old,before))throw new DOMException('冲突','LibraryConflict');
   const history=newHistory(old,old?.history||[],next,reason);
   if(old)map.set('copy:'+old.id,old.raw);
   const value={...next,history};map.set('head',value);return value
  }
 }
}
function file(name='test.json'){
 const ref={name,text:'',permission:'granted',
  async requestPermission(){return this.permission},
  async queryPermission(){return this.permission},
  async getFile(){return new Blob([ref.text])},
  async createWritable(){
   let next;
   return {async write(text){next=text},async close(){ref.text=next},async abort(){}}
  }
 };
 return ref
}

test('读取 v1 旧存档，首次写入立即保留兼容副本。主动清空后不能自动回填',async()=>{
 const former=[item('已建军表')],ls=local(backup(former)),archive=memory();
 const v=await openLibrary({...opts,local:ls,archive});
 assert.deepEqual(v.rosters,former);
 v.commit(former);
 assert.deepEqual(decode(ls.getItem(KEY)),former);
 await v.settled();
 assert.equal(v.status.history.length,0);
 await v.commit([],'删除前');
 const back=await openLibrary({...opts,local:ls,archive});
 assert.deepEqual(back.rosters,[]);
 assert.deepEqual(await back.getVersion(back.status.history[0].id),former)
});
test('localStorage 写满后数据库仍可写入。重新打开不会载入过期记录',async()=>{
 const ls=local(),archive=memory(),v=await openLibrary({...opts,local:ls,archive});
 await v.commit(v.rosters);
 ls.full=true;await v.commit([item('新记录')]);
 assert.equal(v.status.local,'full');assert.ok(v.current());
 assert.equal(decode(ls.getItem())[0].name,'初始样表');
 const fresh=await openLibrary({...opts,local:ls,archive});
 assert.equal(fresh.rosters[0].name,'新记录');
 ls.full=false;await fresh.commit(fresh.rosters);
 assert.equal(decode(ls.getItem())[0].name,'新记录')
});
test('IndexedDB 关闭时保留浏览器写入。两份均失败时明确提醒未保存',async()=>{
 const ls=local(),v=await openLibrary({...opts,local:ls,archive:null});
 await v.commit([item('独立')]);
 assert.ok(v.current());assert.equal(decode(ls.getItem())[0].name,'独立');
 ls.full=true;await v.commit([item('未存')]);
 assert.equal(v.current(),false);assert.match(storageNotice(v),/关闭前/);
 const archive=memory(),dbOnly=await openLibrary({...opts,local:null,archive});
 archive.fail=true;await dbOnly.commit([item('仅会话')]);assert.equal(dbOnly.current(),false);
 archive.fail=false;await dbOnly.commit([item('仅会话')]);assert.equal(dbOnly.current(),true)
});
test('本地存储失效时，IDB 用事务检测过期写入。旧窗口不得覆盖新军表',async()=>{
 const archive=memory(),one=await openLibrary({...opts,local:null,archive});
 await one.commit([item('共同版本')]);
 const two=await openLibrary({...opts,local:null,archive});
 await one.commit([item('最新')]);await two.commit([item('旧窗口')]);
 assert.ok(two.status.blocked);assert.equal(two.current(),false);
 assert.equal(decode((await archive.get('head')).raw)[0].name,'最新')
});
test('密集修改按顺序归档，同一次保存去重，最近保留至多 8 份',async()=>{
 const archive=memory(),v=await openLibrary({...opts,local:null,archive});
 const r=item();
 for(let i=0;i<15;i++){r.name='第'+i+'次';v.commit([r])}
 await v.settled();
 assert.equal(v.status.history.length,8);
 const stamp=await archive.get('head');
 await v.commit([r]);
 assert.equal((await archive.get('head')).id,stamp.id);
 assert.equal((await v.getVersion(v.status.history[0].id))[0].name,'第13次');
 assert.equal((await v.getVersion(v.status.history[7].id))[0].name,'第6次');
 assert.equal(decode(stamp.raw)[0].name,'第14次')
});
test('存档损坏时优先找回可用历史，无可用来源时保留坏档且暂停覆盖',async()=>{
 const archive=memory(),ls=local(),v=await openLibrary({...opts,local:ls,archive});
 await v.commit([item('可用')]);await v.commit([item('最近')]);
 const head=await archive.get('head');head.raw='{';ls.setItem(KEY,'[');
 const fromOld=await openLibrary({...opts,local:ls,archive});
 assert.equal(fromOld.rosters[0].name,'可用');
 const bad=await openLibrary({...opts,local:ls,archive:null});
 bad.commit([item('不应覆写')]);assert.ok(bad.status.blocked);
 assert.equal(ls.getItem(),'[');assert.equal(await bad.damaged(),'[')
});
test('外部 JSON 自动备份会合并连续编辑，写入后可重新连接，断开只移除关联',async()=>{
 const handle=file(),archive=memory(),make=()=>createMirror({picker:async()=>handle,archive,notify(){}});
 const m=make();m.changed(packed([]));await m.connect();
 m.changed(packed([item('第1版')]));m.changed(packed([item('最终版')]));await m.settled();
 assert.equal(decode(handle.text)[0].name,'最终版');
 const reload=make();reload.changed(packed([item('重开')]));await reload.load();await reload.settled();
 assert.equal(decode(handle.text)[0].name,'重开');
 await reload.stop();assert.equal(decode(handle.text)[0].name,'重开');
 assert.equal(await archive.get('file'),null)
});
test('拒绝写入已有内容，权限收回时暂停，外部改动不会被自动覆盖',async()=>{
 const handle=file(),archive=memory(),m=createMirror({picker:async()=>handle,archive,notify(){}});
 handle.text='已有文件';m.changed(packed([item()]));
 await assert.rejects(m.connect(),/空白/);assert.equal(handle.text,'已有文件');
 handle.text='';await m.connect();await m.settled();
 handle.permission='prompt';m.changed(packed([item('待写入')]));await m.settled();
 assert.equal(m.status.state,'permission');
 handle.permission='granted';await m.resume();await m.settled();assert.equal(decode(handle.text)[0].name,'待写入');
 handle.text='第三方修改';m.changed(packed([]));await m.settled();
 assert.equal(handle.text,'第三方修改');assert.equal(m.status.state,'changed')
});
test('随身版只嵌入当前军表，名称中的模板标记和标签不会改变页面结构',()=>{
 const name='<script>标记</script> /*SCRIPT*/ /*SEED*/ $&',r=item(name);
 const h=portablePage('seed/*SEED*/end=/*SCRIPT*/','CODE',[r]);
 assert.equal(h.includes('<script>'),false);
 assert.ok(h.endsWith('end=CODE'));
 const seed=JSON.parse(h.slice(4,-8));
 assert.deepEqual(seed.samples,[]);
 assert.equal(seed.portable.data.rosters[0].name,name);
 const record={at:12345,id:'test',n:1,seq:9,raw:packed([r])};
 assert.deepEqual(localRecord(localText(record)),record)
});
