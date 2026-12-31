// Explicitly separate imported names from rules with implemented combat effects.
// Include a reminder in the standalone export as well as in the app.
const automatic=[
 'Xenos Hunter','Slayer of Tyrants','Guardian Eternal','Unyielding Ancient','Advanced Firepower','Living Fortress','Total Obliteration','Inner Circle','Braziers of Judgement','Emnity for the Unworthy','Supreme Grand Master','The Lion Helm','Refuse to Yield','Command Squad','Honour Guard of Macragge','Icon of Obstinacy','The Emperor\'s Shield','Power of the Machine Spirit','Aquilon Optics','Priority Target Acquisition','Fury of the First','Executioner','Close-quarters Firestorm','Litany of Hate','Zealous Fortitude','Psychic Hood','Thunderstrike','Crusade of Wrath','Terminatus Assault'
];
const toggled=[
 'Moment Shackle','Captain-General','Stand Vigil','Impenetrable Defence','Neutronium Cascade Mine','Sword of the Throne','Seeker of the Unfound','Forgefather','Divinator-class Auspexes','Haywire Mine','Never Shall the Standard Fall','Shattered Defences','Hammerstrike','Rampart','Shrouding','Might of Heroes','Banner of Macragge','Primarch of the XIII'
];
const enhancements=['占卜链接','亡者纪念','军械库中的藏品','护体耀光','精金斗篷','狂怒突击','不屈机魂'];
const dets=['突击兄弟会','战术兄弟会','毁灭兄弟会','短剑特遣队','奥特拉玛之刃','黑矛特遣队','战术打击部队','战术烈火风暴部队','铸造之父的探寻者','陶钢哨兵','影标之爪','铁卫勇士','钢铁风暴矛头','帝皇亲选','荣誉近卫','帝谕使','帝皇之狮','亡者之威','金甲勇士','王座守护者'];
export function modeledEnhancement(name){return enhancements.includes(name)}
export function coverage(cards,unit){
 const effects=cards.flatMap(c=>[...c.abilities,...(c.wargearAbilities||[])]).map(k=>k.split(' (')[0]);
 const auto=effects.filter(k=>automatic.includes(k)),select=effects.filter(k=>toggled.includes(k));
 const unhandled=effects.filter(k=>!automatic.includes(k)&&!toggled.includes(k));
 if(unit.aegis)auto.push('对致命伤 5+ 不怕疼');
 if(unit.sister)auto.push('对灵能伤害 3+ 不怕疼');
 if(unit.martial)select.push('武艺');
 if(unit.darkWatcher)select.push('黑暗守望者');
 const modeled=k=>enhancements.includes(k)||unit.included?.includes(k);
 const upgrades=unit.upgrade.filter(modeled),applied=unit.det.filter(k=>dets.includes(k));
 const rows=[['固有效果',auto],['可选条件',select],['含部分计算规则的团策与强化',[...applied,...upgrades]],['未完整模拟或仅作核对',[...unhandled,...unit.upgrade.filter(k=>!modeled(k)),...unit.det.filter(k=>!dets.includes(k))]]];
 return rows.filter(x=>x[1].length).map(([label,items])=>label+'　'+[...new Set(items)].join('、')).join('\n')
}
