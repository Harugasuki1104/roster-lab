import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotForTests} from './snapshot-test-helpers.mjs';
import {catalog} from './app/catalog.mjs';
import {cardView} from './app/views.mjs';
import {abilityView,cardRules,gearRule} from './app/ability-view.mjs';
import {parsePack} from './app/pack-schema.mjs';
import {abilityIndex} from './app/ability-text.mjs';

const cfg={skip:!process.env.ROSTERLAB_EMBED&&'Set ROSTERLAB_EMBED to the pinned archive'};
let memo;
async function sample(){
 const {pack}=await(memo??=snapshotForTests());
 const db=catalog(pack);
 const card=anchor=>db.cards.find(c=>c.anchor===anchor||c.id.endsWith('/'+anchor));
 return {pack,db,card}
}
test('Grimaldus presents all six abilities, three relics, dependencies and legal attachments before expanding weapons',cfg,async()=>{
 const {db,card}=await sample(),c=card('Chaplain-Grimaldus');
 const e=db.all.find(x=>x.cardId===c.id),s=cardView(db,e);
 const rules=cardRules(c);
 assert.equal(rules.length,6);
 assert.deepEqual(rules.filter(r=>r.kind==='unit').map(r=>r.title),['虔信者祷文','圣殿圣物','忠诚的苦修机仆']);
 for(const k of ['战斗条令','近战攻击','重掷命中骰','指挥阶段开始','苦修机仆','突进和冲锋','坚韧 T +1','AP 改善 1','不怕疼 5+','剑之兄弟会','突击仲裁者小队'])assert.ok(s.includes(k),k);
 assert.equal(rules.find(r=>r.en==='Temple Relics').body.split('|').length,4);
 assert.match(s,/class="card-weapons"><summary>/);
 assert.match(s,/class="rule-section rule-unit" open>/)
});
test('同名不同效果按 ID 区分，装备说明与资料卡一致。更新后不复用旧文本',cfg,async()=>{
 const {card}=await sample();
 for(const [unit,pattern]of [['Shield-Captain',/D −1/],['Sentinel-Guard-Sodality',/造伤掷骰 −1/]]){
  const c=card(unit),r=cardRules(c).find(x=>x.en==='Praesidium Shield');
  assert.match(r.body,pattern);
  if(r.kind==='gear')assert.match(gearRule(c,'praesidiumshield','Praesidium Shield'),pattern)
 }
 for(const [unit,pattern]of [['Librarian',/时间帷幕/],['Librarian-In-Terminator-Armour',/英雄之力/],['Librarian-In-Phobos-Armour',/灵魂视野/]]){
  assert.match(cardRules(card(unit)).find(r=>r.en.startsWith('Librarian (')).body,pattern)
 }
 const c=structuredClone(card('Chaplain-Grimaldus'));
 const ref=c.abilityRefs.find(r=>r[0].startsWith('temple-relics'));
 ref[1]='changed';
 const changed=cardRules(c).find(r=>r.id===ref[0]);
 assert.equal(changed.ready,false);assert.match(changed.body,/复核/);assert.doesNotMatch(changed.body,/坚韧/);
 ref[0]='brand-new';ref[4]='<unpublished>';
 assert.match(abilityView({localize:true},c),/&lt;unpublished&gt;/);
 assert.equal(cardRules({...c,source:'40kdc-data 2.0',abilityRefs:undefined}).some(r=>r.id),false);
 const x={abilities:['Temple Relics'],effects:{'Temple Relics':'<b>自定义</b>'}};
 assert.match(abilityView({},x),/&lt;b&gt;自定义/);assert.doesNotMatch(abilityView({},x),/机仆/)
});
test('离线资料卡逐项核对，旧缓存与新导入的说明、角色、数值都一致',cfg,async t=>{
 const {pack,db}=await sample();let total=0;const ids=new Set();
 for(const c of db.cards){
  const rules=cardRules(c);
  assert.equal(rules.length,c.abilityRefs.length,c.id);
  assert.ok(rules.length,c.id);
  assert.deepEqual(cardRules({...c,abilityRefs:undefined}),rules,c.id);
  for(const r of rules){
   total++;ids.add(r.id);
   assert.ok(r.ready,c.id+' '+r.id);assert.match(r.title,/[\u3400-\u9fff]/,r.id);
   assert.match(r.body,/[\u3400-\u9fff]/,r.id);
   assert.doesNotMatch(r.body,/\{n\}|undefined|待复核|暂无|尚无|<|>/,r.id);
   if(r.kind==='gear')assert.ok(gearRule(c,r.gear,r.en),c.id+' '+r.id)
  }
 }
 assert.equal(ids.size,Object.keys(abilityIndex).length);
 const bad=structuredClone(pack);
 bad.cards[0].abilityRefs=[[false]];
 assert.throws(()=>parsePack(bad),/能力引用/);
 t.diagnostic(db.cards.length+' cards, '+total+' references, '+ids.size+' ids')
})

import {additionalRules} from './app/card-extras.mjs';
import {traitNote,traitList} from './app/trait-notes.mjs';
test('单列的运输与部署条款仅按 1.6.3 的具体数据卡显示，保留同名战团差异',cfg,async t=>{
 const {db,card}=await sample();let n=0,transport=0;
 for(const c of db.cards){
  const r=additionalRules(c);
  if(r.length)n++;
  if(c.keywords.includes('TRANSPORT')){
   assert.equal(r[0]?.id,'transport',c.id);transport++;
   assert.match(r[0].body,/[\u3400-\u9fff]/,c.id)
  }
  if(r.length)assert.deepEqual(additionalRules({...c,source:'40kdc-data 2'}),[]);
 }
 assert.equal(transport,81);
 for(const [target,re]of [['Land-Raider',/14 个运输位/],['Immolator',/拆队搭乘/],['Cadian-Heavy-Weapons-Squad',/射击甲板/],['Miasmic-Malignifier',/1″/]]){
  const c=card(target);assert.match(cardView(db,db.all.find(x=>x.cardId===c.id),c.id),re)
 }
 assert.match(additionalRules(card('Repulsor'))[0].body,/跳跃背包不能搭乘/);
 assert.match(additionalRules(db.card.get('space-marines/Repulsor-1'))[0].body,/狼人各占 2 位/);
 t.diagnostic(n+' supplemental sections, '+transport+' transports')
});
test('武器技能展开可查中文说明，牌面可变数值和转换距离按档位与单位分别读取',cfg,async t=>{
 const {db,card}=await sample();let n=0;
 for(const c of db.cards)for(const w of c.weapons)for(const tag of w.traits){
  assert.ok(traitNote(c,tag),c.id+' '+tag);n++;
 }
 for(const [anchor,x]of [['Acastus-Knight-Asterius',24],['Knight-Defender',18],['Armiger-Moirax',12]]){
  assert.match(traitNote(card(anchor),'CONVERSION'),new RegExp(x+'″'))
 }
 const c=card('Terminator-Squad'),w=c.weapons.find(x=>x.name==='Chainfist - Hunter');
 assert.match(traitList(c,w,'traits'),/只能选择具有巨兽或载具/);
 assert.match(traitNote(c,'RAPID FIRE D6+3'),/D6\+3/);
 assert.match(traitNote(c,'BLAST 2'),/额外获得 2/);
 assert.equal(traitNote({...c,source:'custom'},'HEAVY'),'');
 t.diagnostic(n+' trait references')
});
