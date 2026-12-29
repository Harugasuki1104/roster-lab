// Corrections are conditional on the exact raw values AND the exact proposed
// replacement. A new FAQ may already fix or intentionally change either side.
// No original profile data is stored here. Recreate the review hashes with
// reviewHashes on an independently checked snapshot, never during a build.
import {eligibleRecord} from './source-scope.mjs';
import {digest} from './online-source.mjs';
import {release} from './source-index.mjs';

const checked={
 "adeptus-custodes/aquilon-terminators-with-solarite-power-talons": "63c85bcc68efb0c355328f54122e7d41dec777b6607ebda6b47a16204bfa2d09",
 "adeptus-custodes/venatari-with-kinetic-destroyers": "28c375e32f132356defd096002ec318084bec7c48992297f3dcb4f5922fe91a0",
 "adeptus-custodes/sentinel-guard-sodality": "575ef8bec19d919412ed3ecde8bee4799ad876a362d9bc061436c34a8f425c60",
 "adeptus-custodes/caladius-annihilator-grav-tank": "da4234d3c632b8cbb6e139a8a6ae24cc520b16397cbe903880e199061c1498a4",
 "adeptus-astartes/chief-librarian-mephiston": "fca3484cc6606a3e14572462118fe2feb3adfe80e3f5423a2c7361f83e47dd62",
 "adeptus-astartes/marneus-calgar": "87465df948364bf369d101457ad8b396db9b98a84bd6ae88ccdb1f207badc677",
 "adeptus-astartes/brutalis-dreadnought": "8ddd0ac73c3919365ed3f682c5a4a3b9b53164dbc4c284776f64baf7ba3774e1",
 "adeptus-astartes/redemptor-dreadnought": "8f04585c9171f2ff9c17fdc3ecada05d59596b156c271412b446af01aedbf54f",
 "adeptus-astartes/ballistus-dreadnought": "dd8059573bd5ad3214dac23f7adc5c403fcb5a28a3e6cb78e155088d736a0b15",
 "emperors-children/defiler": "31b9534a682a97b4257880f9433fe33577ba912115d84a5a65454872792a98a3",
 "orks/stompa": "0ad0581df79aa7d2b90fdceac86b0d181d414f5f6368c0293b1d21927520f74a",
 "orks/gunwagon": "1224b51f92707242299863f3382a6fd41301fa7761c252f70b4232ae0037b336",
 "orks/kill-rig": "bff7bcbeb294a6ab7fbf2b067876747918a93d7fa4c834fe42d36b33f56f7ad0",
 "orks/hunta-rig": "791a7cb1728eff4ba51b78b61f4e370194f0ff5057f83cb2f98c01b1c125b45b",
 "orks/rukkatrukk-squigbuggies": "b9f78ce432d0c62a333513537302142c9993ba79f9864db2a48c9e9d7ccf63b0",
 "orks/warbuggies": "1ee387ca49dc51b790532448345371084599da8fd8d4382f1768244a25fcbcad",
 "orks/wartrakks": "ffe84abe604c3965e4c6dc93e03a4090c97493c1c1ecf3d1f04b233562a3f8d2",
 "orks/squighog-boyz": "c6aec579e0af75bd5518857052f3543b6437acdcd4f14f5dab2d0ee54c53ee75",
 "orks/painboss": "bec1f0420d4d829d87639335021eefd3dc7ce1d51eb5f0a7e0ababcad6210b74",
 "orks/beast-snagga-boyz": "e5b536265d768667c5fc355e99cf69ffcdd4d0981e63ed49fa8616e474482a5e",
 "orks/zodgrod-wortsnagga": "1a8b1ed3d6665a7e4c53b20f85bb11d1467c2923d49675d7288ef27bd45d9699",
 "drukhari/wyches": "4a70307b68274a91a2b56937aaa351708e52265f413bf20bb8746d8bf3a30e69",
 "adeptus-titanicus/reaver-titan": "db3e3945066bf1e8d5e3459e78f5a3b95859edc37de36752766a1052bc7cce5c",
 "adeptus-titanicus/warbringer-nemesis-titan": "4a68ca0637901fd7df903f0b42f3d0754f59a44f997bd87406f9a408e0c9c894",
 "adeptus-titanicus/warhound-titan": "06f7c6094238075a4c3d16fd3ed69cf10adf9988ae7148bd6a5483d7a571be8f",
 "adeptus-titanicus/warlord-titan": "5661eb6525aec732f436a128afe7c374ad92b257ffc7ccbcb7411faba8990916",
 "titanicus-traitoris/chaos-reaver-titan": "6ce433a60dc069385b38f8f1f56eb65af1704658891b639daaa7e83faaa577fe",
 "titanicus-traitoris/chaos-warbringer-nemesis-titan": "31e75dd7409be148bbc944a9e93a591531ada70427ea9c8d2e51f3ecc3bc6275",
 "titanicus-traitoris/chaos-warhound-titan": "6129077e4fc1416cfbc589eabbc08bf6c66bbc60fdec8861709a5511ce4157b8",
 "titanicus-traitoris/chaos-warlord-titan": "f7a4084ad3f625fe5990d677820641b118c263c5e388652a8118d631281d3a8a",
 "breaka-boyz/nob": "4615cf8a6e5d5c0e1bf9a98f749e5db40893b62b44b8fbb3cd5c591da1a55a74",
 "vanguard/plasma": "9863616046109d47714b2d1bf1180f9b37106f21c3d83dcc37ed3ed0ca7a4b29",
 "castellan/pistol": "24b8a30e56961de1edcf7d510ff8256e2b5d0e4db590227a937980cc09d7a2b8",
 "bjorn/cannon": "ba51f78ebd3e3f16fe80b20904e66e1ccb43a806a4a81ecb46c8e4bf558db6d7",
 "pathfinder-team/drone": "ff3506e3975e0a9928ae8af81725304570caac76cee1f1f63685ad8ed7b34527",
 "the-twin-lance/drone": "1637adb5cc0a9b2ff5acacbb1bca0802264c96f0a7a23a45dbe599402973f158"
};
function proposals(b,offer){
 const units=new Map(b.units.filter(x=>eligibleRecord(x)&&x.points?.length).map(t=>[t.faction_id+'/'+t.id,t]));
 const guns=new Map(b.weapons.filter(x=>x&&Array.isArray(x.profiles)&&x.profiles.length).map(t=>[t.faction_id+'/'+t.id,t]));
 const sm='adeptus-astartes',ac='adeptus-custodes';
 const unit=(f,id)=>units.get(f+'/'+id);
 const gun=(f,id)=>guns.get(f+'/'+id);
 const save=(f,id)=>unit(f,id)?.profiles?.[0]?.invuln_sv;
 function fix(f,ids,next,key='invuln_sv'){
  if(next===undefined)return;
  for(const id of ids){
   const u=unit(f,id);
   if(!u?.profiles?.length)continue;
   offer(f+'/'+id,[u.profiles,next,key],()=>{
    u.profiles=u.profiles.map(p=>({...p,[key]:next}));
    u.reviewSave=true
   })
  }
 }
 fix(ac,['aquilon-terminators-with-solarite-power-talons'],save(ac,'aquilon-terminators-with-solarite-power-gauntlets'));
 fix(ac,['venatari-with-kinetic-destroyers'],save(ac,'venatari-with-verutum-lances'));
 fix(ac,['sentinel-guard-sodality'],save(ac,'custodian-guard-sodality'));
 fix(ac,['caladius-annihilator-grav-tank'],save(ac,'caladius-grav-tank'));
 fix(sm,['chief-librarian-mephiston'],save(sm,'chief-librarian-tigurius'));
 fix(sm,['marneus-calgar'],save(sm,'terminator-squad'));
 fix(sm,['brutalis-dreadnought','redemptor-dreadnought','ballistus-dreadnought'],null);
 fix('emperors-children',['defiler'],save('chaos-space-marines','defiler'));
 fix('orks',['stompa'],save('orks','morkanaut'));
 fix('orks',['gunwagon','kill-rig','hunta-rig','rukkatrukk-squigbuggies','warbuggies','wartrakks'],save('orks','battlewagon'));
 fix('orks',['squighog-boyz','painboss','beast-snagga-boyz','zodgrod-wortsnagga'],save('orks','warbikers'));
 fix('drukhari',['wyches'],save('drukhari','hellions'));
 for(const u of units.values())if(['adeptus-titanicus','titanicus-traitoris'].includes(u.faction_id))
  fix(u.faction_id,[u.id],unit('imperial-knights','knight-paladin')?.profiles?.[0]?.invuln_sv_ranged,'invuln_sv_ranged');
 const nob=unit('orks','tankbustas')?.profiles?.find(p=>p.name==='Nob'),boyz=unit('orks','breaka-boyz');
 if(nob&&Array.isArray(boyz?.profiles)&&!boyz.profiles.some(p=>p.name==='Nob'))
  offer('breaka-boyz/nob',[boyz.profiles,nob],()=>boyz.profiles.push({...nob}));
 const plasma=gun(sm,'plasma-pistol-vanguard-veteran-squad-with-jump-packs');
 const pistol=gun(sm,'plasma-pistol-assault-intercessors-with-jump-packs');
 if(plasma&&pistol)offer('vanguard/plasma',[plasma.profiles,pistol.profiles],()=>{plasma.profiles=pistol.profiles});
 const heavy=gun(sm,'heavy-bolt-pistol-castellan')?.profiles[0],str=gun(sm,'heavy-bolt-pistol-assault-force-captain')?.profiles[0]?.stats?.S;
 if(heavy&&str!==undefined)offer('castellan/pistol',[heavy,str],()=>{heavy.stats.S=str});
 const cannon=gun(sm,'assault-cannon-bjorn-the-fell-handed')?.profiles[0];
 const melta=unit(sm,'bjorn-the-fell-handed')?.weapon_ids?.map(k=>gun(sm,k)).find(w=>w&&/multi.melta/i.test(w.name));
 const skill=melta?.profiles[0]?.stats?.BS;
 if(cannon&&skill!==undefined)offer('bjorn/cannon',[cannon,skill],()=>{cannon.stats.BS=skill});
 for(const [k,w]of [['pathfinder-team','drone-burst-cannon-drone'],['the-twin-lance','twin-pulse-blaster-drone']]){
  const u=unit('tau-empire',k),weapon=gun('tau-empire',w);
  if(Array.isArray(u?.weapon_ids)&&weapon&&!u.weapon_ids.includes(w))
   offer(k+'/drone',[u.weapon_ids,weapon.profiles],()=>u.weapon_ids.push(w))
 }
}
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value
}
export async function reviewHashes(b){
 const jobs=[],encoder=new TextEncoder();
 proposals(b,(id,input)=>{
  if(jobs.length>=100)throw Error('上游单位结构已变化，请检查应用更新。');
  const bytes=encoder.encode(JSON.stringify(canonical([id,input])));
  jobs.push(digest(bytes).then(hash=>[id,hash]))
 });
 return Object.fromEntries(await Promise.all(jobs))
}
export async function planReview(bundle,source){
 if(source.jsonSha===release.jsonSha)return;
 const hashes=await reviewHashes(bundle);
 return new Set(Object.keys(hashes).filter(id=>checked[id]===hashes[id]))
}
export function reviewedFields(b,source,review){
 proposals(b,(id,input,apply)=>{
  if(source.jsonSha===release.jsonSha||review?.has(id))apply()
 })
}
