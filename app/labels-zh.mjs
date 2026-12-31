import {unitZh,tagZh,modelZh,gearZh,modeZh,otherUnitNames} from './zh-lexicon.mjs';

// Do not replace the English names, IDs, equipment indices or roll keywords in a
// saved roster. The display layer also works on previously cached data packs.
const key=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
const hasZh=s=>/[\u3400-\u9fff]/.test(s);
const lookup=(dict,s)=>{const k=key(s);return Object.hasOwn(dict,k)?dict[k]:''};
const split=s=>String(s??'').split(/\s+[-–—]\s+/);
export function unitTitle(s){
 return lookup(unitZh,s)||s
}
export function memberTitle(m){
 return m?.cardId?unitTitle(m.name):m?.name
}
export function modelTitle(s){
 return lookup(modelZh,s)||unitTitle(s)
}
export function alternateNames(en){
 const other=lookup(otherUnitNames,en);
 return other?other.split('|'):[]
}
export function searchable(u){
 const ascii=String(u.en||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
 return [u.label,u.en,u.name,ascii,...(u.alt||[])].join(' ')
}
export function gearTitle(en,card){
 if(key(en)==='flamer'&&card?.anchor==='Witchseeker-Squad')return '猎巫喷火器';
 return lookup(gearZh,en)||en
}
export function modeTitle(s){
 return lookup(modeZh,s)||s
}
export function displayMode(s){
 const tag=split(s).slice(1).join(' '),label=modeTitle(tag);
 return label===tag?tag:label+' / '+tag
}
export function profileTitle(s,card){
 const [base,...tail]=split(s);
 const name=gearTitle(base,card);
 return tail.length?name+' · '+modeTitle(tail.join(' ')):name
}
export function showWeapon(s,card){
 const [base,...extra]=String(s??'').split(' · ');
 return [profileTitle(base,card),...extra.map(v=>profileTitle(modeTitle(v),card))].join(' · ')
}
export function dual(cn,en){
 return cn&&cn!==en?cn+' / '+en:en
}

const targets={character:'人物',chaos:'混沌',daemon:'恶魔',epichero:'史诗英雄',fly:'飞行',
 infantry:'步兵',monster:'巨兽',psyker:'灵能者',titanic:'泰坦',vehicle:'载具',walker:'步行机甲',
 nonmonstervehicle:'非巨兽且非载具',monstervehicle:'巨兽或载具'};
const traits={blindinglight:'致盲之光',
 assault:'突击',blast:'爆炸',cleave:'劈砍',closequarters:'近距离',conversion:'转换',
 devastatingwounds:'毁灭伤害',extraattacks:'额外攻击',harpooned:'鱼叉贯穿',hazardous:'危险',
 heavy:'重型',hunter:'猎手',ignorescover:'无视掩体',indirectfire:'间接射击',lance:'骑枪',
 lethalhits:'致命一击',linkedfire:'联动射击',melta:'热熔',oneshot:'一次性',overcharge:'过载',
 pistol:'手枪',plasmawarhead:'等离子弹头',precision:'精准',psychic:'灵能',psychicassassin:'灵能刺客',
 rapidfire:'速射',reverberatingsummons:'回响召唤',sustainedhits:'连击',torrent:'洪流',twinlinked:'双联'
};
export function traitTitle(s){
 const [head,condition]=s.split(/\s*:\s*/);
 const anti=head.match(/^anti-(.+?)\s+([2-6]\+)$/i);
 if(anti){
  const target=lookup(targets,anti[1]);
  return target?'反'+target+' '+anti[2]:s
 }
 const n=head.match(/\s+((?:\d+|\d*D[36])(?:\+\d+)?)$/i);
 const label=lookup(traits,n?head.slice(0,n.index):head);
 if(!label)return s;
 return label+(n?' '+n[1]:'')+(condition?'（'+(lookup(targets,condition)||condition)+'）':'')
}

// Bind only exact terms that actually appear on this card. Other factions,
// custom packs and ambiguous items must not acquire a guessed match.
export function indexNames(card,entry,aux,wp,table){
 const record=en=>{
  const name=gearTitle(en,card);
  if(!name||!hasZh(name)||en===name)return;
  const terms=table[name]??=[];
  if(!terms.includes(en))terms.push(en);
  wp.set(key(en),gearTitle(en))
 };
 for(const w of card.weapons)record(split(w.name)[0]);
 for(const w of card.equipment||[])record(w.name);
 for(const w of entry.gear)record(w.en);
 for(const w of card.wargearAbilities||[])record(w.split(/[（(]/)[0].trim());
 for(const en of Object.values(aux||{}))record(en)
}

const coreTerms={
 'Deep Strike':'深度打击','Leader':'领导','Stealth':'隐匿','Infiltrators':'渗透',
 'Support':'辅助','Lone Operative':'孤狼','Fights First':'先攻','Hover':'悬停','Super-heavy Walker':'超重型步行机甲',
 'Damaged':'受损','Damaged Objective Control':'受损时的目标控制','Deadly Demise':'致命毁灭','Scouts':'侦察',
 'Firing Deck':'射击甲板','Feel No Pain':'不怕疼','Combat Doctrines':'战斗条令','Strategic Commander':'战略指挥官',
 'Battle Focus':'战斗专注','Waaagh!':'哇啊！','Dark Pacts':'黑暗契约','The Shadow of Chaos':'混沌之影',
 'Reanimation Protocols':'再生协议','Synapse':'突触','Transhuman Strategist':'超人战略家',
 'Doctrina Imperatives':'教义指令','Acts of Faith':'信仰之举',"Nurgle's Gift (Aura)":'纳垢的恩赐（光环）',
 'For the Greater Good':'为了上上善道','Blessings of Khorne':'恐虐赐福','Aegis of the Emperor':'帝皇神盾',
 'Assigned Agents':'派遣特勤','Power From Pain':'痛苦之力','Code Chivalric':'骑士法典',
 'Prioritised Efficiency':'效率优先','Harbingers of Dread':'恐惧先驱','Disparate Paths':'殊异道途',
 "Martial Ka'tah":'武艺','Thrill Seekers':'寻求刺激','Gate of Infinity':'无限之门','Shadow in the Warp':'亚空间阴影',
 'Voice of Command':'指挥之声','Cabal of Sorcerers':'巫师秘会','Cult Ambush':'教派伏击','Da Boss':'大头目',
 'Pact of Decay':'腐朽契约','Pact of Sorcery':'巫术契约','Daughters of the Abyss':'深渊之女','Pact of Excess':'纵欲契约',
 'Pact of Blood':'鲜血契约','Librarius':'智库','Curse of the Wulfen':'狼人诅咒','Aquila Commander':'天鹰指挥官',
 'Unstable energies':'不稳定能量','Tactical Leader (Once per battle round, per army)':'战术领袖（每军每战斗轮一次）',
 'Supreme Commander':'最高指挥官','Orders':'命令','Assault Ramp':'突击坡道','Fortification':'工事',
 'Strategic Acumen':'战略洞察','Striding Colossus':'阔步巨像','DS8 Support Turret':'DS8 支援炮塔'
};
export function keywordTitle(s){
 return lookup(tagZh,s)||modelTitle(s)
}
export function abilityTitle(s,card){
 const [,name,suffix]=s.match(/^(.*?)(\s+(?:\d*D6(?:\+\d+)?|D3|\d+\+?))?$/i)||[];
 return Object.hasOwn(coreTerms,name)?coreTerms[name]+(suffix||''):gearTitle(s,card)
}
