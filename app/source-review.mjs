// Narrow adapter for the audited package. Re-read the matching field from
// the user's download, never infer it by fuzzy name, faction or model type.
// Review every equivalence against the current cards before changing the pin.
export function reviewedFields(b,release){
 if(release.version!=='1.6.2'||release.date!=='2026-12-09')throw Error('需要重新核对来源版本。');
 const units=new Map(b.units.map(t=>[t.faction_id+'/'+t.id,t]));
 const guns=new Map(b.weapons.map(t=>[t.faction_id+'/'+t.id,t]));
 const sm='adeptus-astartes',ac='adeptus-custodes';
 const unit=(f,id)=>units.get(f+'/'+id);
 const gun=(f,id)=>guns.get(f+'/'+id);
 const save=(f,id)=>unit(f,id).profiles[0].invuln_sv;
 const fix=(f,ids,next)=>{
  if(next===undefined)throw Error('特保参考字段缺失');
  for(const id of ids){
   const u=unit(f,id);
   u.profiles=u.profiles.map(p=>({...p,invuln_sv:next}));
   u.reviewSave=true
  }
 };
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
 for(const u of units.values())if(['adeptus-titanicus','titanicus-traitoris'].includes(u.faction_id)){
  u.profiles=u.profiles.map(p=>({...p,invuln_sv_ranged:unit('imperial-knights','knight-paladin').profiles[0].invuln_sv_ranged}));
  u.reviewSave=true
 }
 const nob=unit('orks','tankbustas').profiles.find(p=>p.name==='Nob');
 if(nob)unit('orks','breaka-boyz').profiles.push({...nob});
 // These are exact weapon/mode equivalents checked against the printed
 // profiles. Do not copy the other units' equipment, cost or abilities.
 gun(sm,'plasma-pistol-vanguard-veteran-squad-with-jump-packs').profiles=gun(sm,'plasma-pistol-assault-intercessors-with-jump-packs').profiles;
 gun(sm,'heavy-bolt-pistol-castellan').profiles[0].stats.S=gun(sm,'heavy-bolt-pistol-assault-force-captain').profiles[0].stats.S;
 const cannon=gun(sm,'assault-cannon-bjorn-the-fell-handed');
 const melta=unit(sm,'bjorn-the-fell-handed').weapon_ids.map(k=>gun(sm,k)).find(w=>/multi.melta/i.test(w.name));
 if(melta)cannon.profiles[0].stats.BS=melta.profiles[0].stats.BS;
 // The Tau equipment tokens confer these profiles even though their unit's
 // direct weapon_ids list omits the token weapons. The combat adapter already
 // gates them on equipped tokens.
 for(const [k,w]of [['pathfinder-team','drone-burst-cannon-drone'],['the-twin-lance','twin-pulse-blaster-drone']]){
  const u=unit('tau-empire',k);
  if(!u.weapon_ids.includes(w))u.weapon_ids.push(w)
 }
}
