import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {appIndex,appStatus,appVersion,checkApp,latestURL,repoURL} from './app/app-release.mjs';
import {release,archiveInfo,parseIndex,compareVersions,rulesDate,indexURL,maxIndex,maxArchive,maxJSON} from './app/source-index.mjs';
import {decodeSource,digest,downloadSource,latestSource,unpackSource} from './app/online-source.mjs';
import {selectionInfo,transition} from './app/pack-store.mjs';
import {changeSummary} from './app/data-update.mjs';
import {reviewHashes,planReview} from './app/source-review.mjs';
import {convertSource} from './app/source-convert.mjs';
import {parsePack} from './app/pack-schema.mjs';
import {catalog} from './app/catalog.mjs';
import {installRules} from './app/registry.mjs';
import {makeSamples} from './app/packs.mjs';
import {inspect} from './app/roster.mjs';
import {stamp,restoreBindings,refreshCosts} from './app/snapshot.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
// Synthetic future versions for tests only. These values describe no actual FAQ.
function proposal(version='1.12.0'){
 const name='wh40kdc-'+version+'.tar.gz';
 return {version,name,url:release.url.replace(release.name,name),bytes:2000,sha:'a'.repeat(64)}
}
function index(f=proposal()){
 return {info:{name:'wh40kdc',version:f.version,yanked:false},urls:[
  {packagetype:'bdist_wheel',filename:'ignore.whl'},
  {packagetype:'sdist',filename:f.name,size:f.bytes,url:f.url,digests:{sha256:f.sha},yanked:false}
 ]}
}
function info(version='1.12.0',date='2027-01-19'){
 return archiveInfo({...proposal(version),date,jsonBytes:1200,jsonSha:'b'.repeat(64)},true)
}
function dataset(day){
 return {game_versions:[{edition:'11th',dataslate:release.date},{edition:'11th',dataslate:day}],
  units:[{points:[{}],game_version:{edition:'11th',dataslate:day}}]}
}
test('stable version selection is numeric, pinned minimum, separate app and rules versions',()=>{
 assert.ok(compareVersions('1.10.2','1.9.10')>0);
 assert.ok(compareVersions('1.6.11','1.6.2')>0);
 assert.equal(compareVersions('1.6.2','1.6.2'),0);
 assert.equal(parseIndex(index(release)),release);
 assert.equal(parseIndex(index(),release).version,'1.12.0');
 for(const bad of ['1.6.1','2.0.0','1.6.3a1','1.06.3','v1.6.3','1.6','1.6.3+local','1.7.0/',''])assert.throws(()=>parseIndex(index(proposal(bad))));
 assert.throws(()=>parseIndex(index(release),info()),/早于/);
 assert.throws(()=>parseIndex(index({...release,sha:'1'.repeat(64)})),/内置校验/);
 assert.throws(()=>parseIndex(index({...proposal(),sha:'e'.repeat(64)}),info()),/同版本/)
});
test('ignore unrelated files, refuse withdrawn/split/mislabelled releases, URLs and unsafe sizes',()=>{
 for(const mutate of [
  p=>p.info.name='other',p=>p.info.yanked=true,p=>p.urls[1].yanked=true,p=>p.urls.push(p.urls[1]),
  p=>p.urls.pop(),p=>p.urls[1].filename='renamed.tgz',p=>p.urls[1].size=maxArchive+1,
  p=>p.urls[1].size=-1,p=>p.urls[1].size=0.1,p=>p.urls[1].digests.sha256='x',
  p=>p.urls[1].url+='?q=1',p=>p.urls[1].url+='#x',p=>p.urls[1].url=p.urls[1].url.replace('https:','http:'),
  p=>p.urls[1].url=p.urls[1].url.replace('.org/','.org.example/'),
  p=>p.urls[1].url=p.urls[1].url.replace('/b8/','/../'),
  p=>p.urls[1].url=p.urls[1].url.replace('https://','https://other@'),
  p=>p.urls[1].url=p.urls[1].url.replace('1.12.0','1.12.1')
 ]){const data=index();mutate(data);assert.throws(()=>parseIndex(data))}
});
test('index performs a private, cancellable GET with bounded transfer',async()=>{
 const ctl=new AbortController();
 const v=await latestSource(release,ctl.signal,()=>{},async(url,opt)=>{
  assert.equal(url,indexURL);
  assert.deepEqual(opt,{method:'GET',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:ctl.signal});
  return Response.json(index())
 });
 assert.equal(v.name,proposal().name);
 const bad=response=>latestSource(release,undefined,undefined,()=>response);
 await assert.rejects(bad(new Response(new Uint8Array(maxIndex+1))),/超出/);
 await assert.rejects(bad(new Response('not json')),/有效/);
 await assert.rejects(bad(new Response(null,{status:503})),/503/);
 ctl.abort();
 await assert.rejects(latestSource(release,ctl.signal,undefined,()=>assert.fail('unexpected GET')),{name:'AbortError'});
 await assert.rejects(downloadSource(undefined,undefined,()=>assert.fail('must reject'),{...v,url:'https://other.test/'}),/地址/)
});
test('calculate the rules date from data, not release timestamps or historical list entries',()=>{
 const day='2027-01-19',b=dataset(day);
 assert.equal(rulesDate(b),day);
 b.game_versions.push({edition:'11th',dataslate:'2027-02-01'});
 assert.equal(rulesDate(b),day);
 assert.throws(()=>rulesDate(b,'2027-02-11'),/早于/);
 assert.throws(()=>rulesDate(dataset('2027-02-30')));
 b.units[0].game_version.edition='12th';
 assert.throws(()=>rulesDate(b),/11 版/);
 assert.throws(()=>rulesDate({units:[],game_versions:[]}))
});
test('v0.2.0 cache survives, two slots reverse offline, same version keeps previous and remote rollback fails',()=>{
 const old=selectionInfo({available:release.version,online:release.version});
 assert.deepEqual(old,{installed:release,previous:null});
 const fresh=info(),later=info('1.12.1');
 const up=transition(old,'online',fresh);
 assert.equal(up.previous,release);
 assert.deepEqual(transition(up,'archive',fresh),up);
 assert.throws(()=>transition(up,'online',release),/覆盖/);
 const back=transition(up,'rollback',release);
 assert.deepEqual(back,{installed:release,previous:fresh});
 assert.deepEqual(transition(back,'rollback',fresh),up);
 assert.deepEqual(transition(up,'online',later),{installed:later,previous:fresh});
 assert.throws(()=>transition(up,'rollback',later));
 assert.throws(()=>transition(up,'online',{...fresh,jsonSha:'c'.repeat(64)}));
 assert.throws(()=>transition(up,'online',info('1.13.0','2027-01-18')));
 assert.throws(()=>selectionInfo({available:'1.12.0',installed:{...fresh,url:'https://other.test/'}}))
});
test('Android, HTML and GitHub stable update references agree',async()=>{
 const host=read('android/Downloads.java');
 for(const url of [appIndex,indexURL,release.url])assert.ok(host.includes('"'+url+'"'));
 assert.ok(host.includes('lastOffer')&&host.includes('!path.equals(selected.route)')&&host.includes('setInstanceFollowRedirects(false)'));
 assert.ok(read('android/AndroidManifest.xml').includes('android:versionName="'+appVersion+'"'));
 assert.ok(read('app/index.html').includes('V'+appVersion));
 assert.ok(read('build.py').includes('RosterLab-v'+appVersion+'.html'));
 assert.ok(read('apk.py').includes('RosterLab-v'+appVersion+'.apk'));
 assert.equal(latestURL,repoURL+'/releases/latest');
 const gh=tag=>({tag_name:tag,draft:false,prerelease:false,html_url:repoURL+'/releases/tag/'+tag});
 assert.equal(appStatus(gh('v'+appVersion)).comparison,0);
 assert.ok(appStatus(gh('v0.2.0')).comparison<0);
 for(const change of [{draft:true},{prerelease:true},{html_url:'https://other.test/'},{tag_name:'v0.2.2-alpha'}])
  assert.throws(()=>appStatus({...gh('v0.2.2'),...change}));
 const state=await checkApp(undefined,async(url,init)=>{
  assert.equal(url,appIndex);assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');
  return Response.json(gh('v0.2.10'))
 });
 assert.ok(state.comparison>0);
 await assert.rejects(checkApp(undefined,async()=>new Response('x'.repeat(256*1024+1))),/超过/)
});

function tar(value,{path=archiveInfo(proposal()).member,type=48,size}={}){
 const body=Buffer.from(JSON.stringify(value)),header=Buffer.alloc(512);
 header.write(path);header.write((size??body.length).toString(8).padStart(11,'0'),124);
 header[156]=type;
 return gzipSync(Buffer.concat([header,body,Buffer.alloc(1024)]))
}
async function unpack(bytes){
 const src={...proposal(),bytes:bytes.length,sha:await digest(bytes)};
 return unpackSource(bytes,parseIndex(index(src),release))
}
test('only read the expected regular JSON member in a verified new archive',async()=>{
 const day='2027-01-19',raw=dataset(day);
 const result=await unpack(tar(raw));
 assert.deepEqual(result.bundle,raw);assert.equal(result.info.date,day);
 assert.equal(result.info.jsonSha,await digest(Buffer.from(JSON.stringify(raw))));
 for(const arg of [{path:'other.json'},{path:'../_bundle.json'},{type:50},{size:maxJSON+1},{size:0}])
  await assert.rejects(unpack(tar(raw,arg)));
 await assert.rejects(unpack(tar(dataset('2026-10-14'))),/早于/);
 const modified=tar(raw);modified[modified.length-1]^=1;
 await assert.rejects(unpackSource(modified,result.info),/SHA-256/)
});
const fromDisk=process.env.ROSTERLAB_ARCHIVE;
test('simulate a price-only FAQ and another with a changed target field; no sample data is redistributed',{skip:!fromDisk},async()=>{
 const b=await decodeSource(readFileSync(fromDisk));
 const base=parsePack(convertSource(b)),db=catalog(base);
 installRules(base);
 const original=makeSamples(base,db)[0],before=inspect(db,original).total;
 const old=structuredClone(original);
 const next=info();
 const active=await planReview(b,next);
 assert.equal(active.size,36);
 assert.equal(Object.keys(await reviewHashes(b)).length,active.size);
 const unit=b.units.find(u=>u.id==='shield-captain');
 unit.points[0].cost+=17;
 const faction='adeptus-custodes',name='caladius-annihilator-grav-tank';
 const target=b.units.find(u=>u.id===name&&u.faction_id===faction);
 const changed=target.profiles[0].invuln_sv===3?5:3;
 target.profiles[0].invuln_sv=changed;
 b.units.find(u=>u.id==='gretchin').points=[];
 b.game_versions.push({edition:'11th',dataslate:next.date,effective_date:next.date});
 for(const u of b.units)if(u.game_version.dataslate===release.date)u.game_version.dataslate=next.date;
 assert.equal(rulesDate(b),next.date);
 const accepted=await planReview(b,next);
 assert.equal(accepted.size,active.size-1);assert.ok(!accepted.has(faction+'/'+name));
 const updated=parsePack(convertSource(b,next,accepted));
 assert.equal(updated.cards.length,base.cards.length-1);
 assert.equal(updated.cards.find(c=>c.id===faction+'/Caladius-Annihilator-Grav-Tank').profiles[0].inv,changed);
 assert.match(changeSummary(base,updated),/价目变化.*移除 1/);
 const db2=catalog(updated);db2.communityData=true;
 installRules(updated);
 const migrate=(d,r)=>stamp(d,refreshCosts(d,restoreBindings(d,r)));
 const newRoster=migrate(db2,structuredClone(original));
 assert.equal(inspect(db2,newRoster).total,before+17);
 assert.equal(newRoster.id,original.id);assert.deepEqual(original,old);
 const manual=structuredClone(original);manual.units[0].members[0].override=111;
 assert.equal(migrate(db2,manual).units[0].members[0].override,111);
 assert.ok(!newRoster.units.some(u=>u.members.some(m=>m.gear.some(g=>g.unknown))));
 installRules(base);
 assert.equal(inspect(db,migrate(db,newRoster)).total,before);
 assert.equal(newRoster.warnings.filter(x=>x.includes('请复核武器和强化')).length,1);
 // New FAQ removes the fee for a previously paid option.
 const m=old.units[0].members[0],gear=m.gear.find(g=>g.charge>0);
 assert.ok(gear);
 const fee=gear.charge,entry=db2.byId.get(m.pid);
 entry.gear=[];
 installRules(updated);
 const changedFees=migrate(db2,structuredClone(old));
 assert.equal(inspect(db2,changedFees).total,before+17-fee);
 gear.manualFee=true;
 assert.equal(inspect(db2,migrate(db2,structuredClone(old))).total,before+17);
 // A removed firing mode must not bind to a numerically identical new row.
 const index=m.gear.findIndex(g=>g.binding?.length);
 const held=m.gear[index];held.candidates=[held.indices];
 const replacement=db2.card.get(m.cardId).weapons[held.indices[0]];
 replacement.name='Changed profile in fixture';
 const unknown=migrate(db2,structuredClone(old)).units[0].members[0].gear[index];
 assert.equal(unknown.unknown,true);
 assert.deepEqual(unknown.indices,[]);
 assert.equal(unknown.candidates,undefined);
 installRules(base)
});
