import {traitTitle,dual} from './labels-zh.mjs';
import {h} from './html.mjs';

// Gameplay notes, independent of which attack modifiers the calculator supports.
// Numerical parameters are read from the profile. Conversion has no number on
// the keyword itself and must be resolved against the specific datasheet.
const close='手枪与近距离规则相同。本回合未突进且已接敌时可用近距离射击。普通模型此时只能用这类武器射击接敌单位。巨兽和载具用这类武器射击接敌单位不受近距离射击的命中 −1。采用其他射击方式时，非巨兽、非载具模型须在这类武器和其他武器中二选一。';
const common={
 ASSAULT:'本回合突进且未接敌时可进行突击射击，只能选有「突击」的武器。射击后本阶段不能开始行动。',
 'CLOSE-QUARTERS':close,PISTOL:close,
 'DEVASTATING WOUNDS':'造成暴击造伤时跳过保护，改在普通伤害后造成等于该武器 D 的致命伤。每次暴击造伤最多伤及一个模型，超出部分丢弃。',
 'EXTRA ATTACKS':'同一模型出战时使用所有「额外攻击」武器，并尽可能再选一件普通近战武器。',
 HAZARDOUS:'全队完成射击或近战攻击后，每件选用的危险武器掷 1 颗 D6。每次 1–2 令本队受到 1 点致命伤，若全队都是巨兽或载具则改为 3 点。',
 HEAVY:'己方射击阶段，若本队未接敌、本回合并非刚放上战场，且队内没有模型本回合移动超过 3″，这件武器命中 +1。',
 'IGNORES COVER':'目标对该攻击不能享受掩体，包括其他规则赋予的掩体。若目标有「隐匿」（Stealth），此技能无效。',
 'INDIRECT FIRE':'本回合未突进且未接敌时，可用间接射击指定不可见的目标。目标获得掩体，不能重掷命中，未修正 1–5 失败。若本队本回合原地不动且至少一支友军看见目标，改为 1–3 失败。射击后本阶段不能开始行动。',
 LANCE:'本队在本回合进行了冲锋移动时，这件武器的攻击造伤 +1。',
 'LETHAL HITS':'命中暴击可选择自动造伤。这样不再掷造伤骰，也无法触发暴击造伤。',
 'ONE SHOT':'每件此武器每场战斗只能选用一次。同名的多件武器分别计次。模型复活不刷新次数，新增单位独立计次。',
 PRECISION:'分配顺序步骤开始时，主动玩家可优先选一组含有攻击模型可见角色的分配组，直至该组被消灭或这批攻击结束。该攻击的毁灭伤害也优先分给该组。',
 PSYCHIC:'此次攻击视作灵能攻击。可忽略对 BS、WS 和命中掷骰的任意修正。',
 TORRENT:'自动命中，不掷命中骰。洪流武器不能拥有「间接射击」或「精准」。',
 'TWIN-LINKED':'该武器的攻击可以重掷造伤骰。',
 'LINKED FIRE':'选目标时可借用携带者可见的另一辆友方火棱镜测量射程和判断视野。这样射击时该武器 A 改为 1。',
 'PSYCHIC ASSASSIN':'选中灵能者单位为目标时，该武器 A 改为 6，持续到这些攻击结算完毕。',
 'PLASMA WARHEAD':'仅可在己方射击阶段使用，要求本回合原地不动，且本阶段未指定或调整死神打击导弹的目标。无需选目标，对目标标记中心 6″ 内每支单位分别掷骰结算。',
 'REVERBERATING SUMMONS':'每当此武器消灭一个模型，可选携带者 12″ 内一支友方瘟疫使者单位，复活其中一名瘟疫使者。',
 OVERCHARGE:'为该档位进行危险检定时，结果减 2。',
 HARPOONED:'宣冲时，若有一支本回合被这件武器命中过的敌方巨兽或载具单位在 12″ 内，可令本队本阶段冲锋掷骰 +2，但冲锋移动结束时必须与该目标接敌。'
};
const conversion={
 'chaos-knights/Chaos-Acastus-Knight-Asterius':24,'imperial-knights/Acastus-Knight-Asterius':24,
 'imperial-knights/Knight-Defender':18,'chaos-knights/War-Dog-Moirax':12,
 'imperial-knights/Armiger-Moirax':12,'leagues-of-votann/Hekaton-Land-Fortress':12,
 'leagues-of-votann/Brokhyr-Thunderkyn':12
};
export function traitNote(c,tag){
 if(c?.source!=='40kdc-data 1.6.3')return '';
 const [rule,condition]=tag.toUpperCase().split(/\s*:\s*/);
 const limit=condition==='NON-MONSTER/VEHICLE'?'仅对既非巨兽也非载具的目标生效。':'';
 if(rule==='HUNTER')return '此档位只能选择具有巨兽或载具关键词的目标。';
 if(rule==='CONVERSION'){
  const n=Object.hasOwn(conversion,c.id)&&conversion[c.id];
  const needsHit=!/Moirax|Brokhyr-Thunderkyn/.test(c.id);
  return n?'与目标距离大于 '+n+'″ 时，未修正命中骰 4+'+(needsHit?' 且命中成功':'')+' 即为命中暴击。':''
 }
 if(Object.hasOwn(common,rule))return limit+common[rule];
 const anti=rule.match(/^ANTI-(.+?) ([2-6]\+)$/);
 if(anti)return '攻击所列类型的目标时，未修正造伤骰达到 '+anti[2]+' 即为暴击造伤。';
 const [,name,x='1']=rule.match(/^(BLAST|CLEAVE|MELTA|RAPID FIRE|SUSTAINED HITS)(?: (\d+|\d*D[36](?:\+\d+)?))?$/)||[];
 if(name==='BLAST'||name==='CLEAVE')return (name==='CLEAVE'?'仅当此武器的所有攻击只指定一个目标时生效。':'')+'选定目标时，目标单位每满 5 个模型，额外获得 '+x+' 颗攻击骰。';
 if(name==='MELTA')return '选定目标时若目标在该武器半射程内，本次攻击的 D 增加 '+x+'。';
 if(name==='RAPID FIRE')return '选定目标时若目标在该武器半射程内，额外获得 '+x+' 颗攻击骰。';
 if(name==='SUSTAINED HITS')return limit+'每次命中暴击额外造成 '+x+' 次命中。额外命中本身不算暴击。';
 return ''
}
export function traitList(c,w,cls,key=''){
 let tags=w.traits||[];
 if(c?.source==='40kdc-data 1.6.3'&&/ - Hunter$/i.test(w.name))tags=['HUNTER : Monster/Vehicle',...tags.filter(t=>!/^HUNTER\b/i.test(t))];
 if(!tags.length)return '';
 const names=h(tags.map(t=>dual(traitTitle(t),t)).join(' · '));
 const lines=tags.map(t=>[traitTitle(t),traitNote(c,t)]).filter(([,s])=>s);
 if(!lines.length)return '<span class="'+cls+'">'+names+'</span>';
 return '<details class="trait-info '+cls+'"'+(key?' data-remember="'+h('traits|'+key)+'"':'')+'><summary>'+names+'</summary>'+
  lines.map(([title,body])=>'<div><b>'+h(title)+'</b> '+h(body)+'</div>').join('')+'</details>'
}
