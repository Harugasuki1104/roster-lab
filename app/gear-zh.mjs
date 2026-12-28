// Local search aliases. The card and the printed equipment list remain authoritative.
// Never project a translation onto a weapon which does not exist on the current card.
const translations={
 '禁军鹰旗|军旗|旗微|旗徽|鹰旗|禁军军旗':'Vexilla',
 '黑暗守望者|暗黑守望者':'Watcher in the Dark','军团战旗':'Legionnaire Banner','风暴盾|风暴护盾':'Storm Shield',
 '动力剑':'Power Sword','战斗盾|战斗盾牌':'Combat Shield','圣物盾|圣物盾牌':'Relic Shield',
 '旋风导弹发射器|旋风飞弹发射器|飓风导弹发射器':'Cyclone Missile Launcher',
 '榴弹发射器|阿斯塔特榴弹发射器':'Grenade Launcher','手持喷火器':'Hand Flamer',
 '重型爆弹步枪':'Heavy Bolt Rifle','大师级爆弹枪':'Master-crafted Boltgun|Master-crafted Bolter',
 '大师级爆弹手枪':'Master-crafted Bolt Pistol','大师级动力剑':'Master-crafted Power Sword',
 '大师级重型爆弹步枪':'Master-crafted Heavy Bolt Rifle','大师级链锯剑':'Master-crafted Chainsword',
 '大师级喷火器':'Master-crafted Flamer','大师级风暴爆弹枪':'Master-crafted Storm Bolter',
 '重力手枪':'Grav-pistol','等离子枪|离子枪':'Plasma Gun','等离子焚化枪|等离子焚化炮':'Plasma Incinerator',
 '新式热能手枪|新式沃尔凯特手枪':'Neo-volkite Pistol','特制爆弹手枪':'Special-issue Bolt Pistol',
 '焚焰炮|焚火炮|焚炎炮':'Pyrecannon','烈焰风暴炮':'Flamestorm Cannon','爆弹卡宾枪':'Bolt Carbine',
 '爆弹狙击步枪|狙击爆弹步枪':'Bolt Sniper Rifle','射手爆弹卡宾枪':'Marksman Bolt Carbine',
 '螺旋臂铠|螺旋手套':'Helix Gauntlet','抓钩发射器':'Grapnel Launchers','重力伞':'Grav-chutes',
 '单分子战斗刀':'Monomolecular Combat Knife','单分子战斗双刀':'Monomolecular Combat Blades',
 '自动爆弹风暴臂铠|自动风暴爆弹臂铠':'Auto Boltstorm Gauntlets','破片风暴榴弹发射器':'Fragstorm Grenade Launcher|Fragstorm Grenade Launchers',
 '雷暴激光炮|弩炮激光炮|弩炮型激光炮':'Ballistus Lascannon','弩炮导弹发射器|弩炮型导弹发射器':'Ballistus Missile Launcher',
 '伐异铁拳|救赎者铁拳|救赎者之拳':'Redemptor Fist','蛮兽利爪|蛮兽之爪':'Brutalis Talons',
 '双联重型猛攻加特林炮|双联重型突击加特林':'Twin Heavy Onslaught Gatling Cannon',
 '铁雨重机枪阵列':'Ironhail Heavy Stubber Array','双联突击炮':'Twin Assault Cannon',
 '轨道通讯阵列|轨道通信阵列':'Orbital Comms Array','护盾穹顶|护盾穹顶发生器':'Shield Dome',
 '飓风爆弹枪':'Hurricane Bolter','伊卡洛斯火箭巢':'Icarus Rocket Pod','超破片火箭发射器':'Superfrag Rocket Launcher',
 '超穿甲火箭发射器':'Superkrak Rocket Launcher','堡主发射器':'Castellan Launcher',
 '地狱打击导弹组':'Hellstrike Missile Battery','雷鹰重炮':'Thunderhawk Heavy Cannon',
 '卫士长矛|禁军矛':'Guardian Spear','堡主斧|城主战斧':'Castellan Axe','弹弩榴弹发射器':'Balistus Grenade Launcher',
 '拉斯托姆型风暴爆弹枪':'Lastrum Storm Bolter','耀金动力爪':'Solarite Power Talon',
 '耀金动力长枪|耀金动力矛':'Solarite Power Lance','拉斯托姆型爆弹炮':'Lastrum Bolt Cannon',
 '阿拉克努斯重型烈焰炮':'Arachnus Heavy Blaze Cannon','双联阿拉克努斯烈焰炮':'Twin Arachnus Blaze Cannon',
 '阿拉克努斯齐射炮':'Arachnus Volley Cannon','无畏之矛|无畏长矛':'Dreadspear',
 '伊利亚斯图斯加速炮':'Iliastus Accelerator Cannon','针刺重型爆弹发射器':'Spiculus Heavy Bolt Launcher',
 '双联炼狱焚化炮':'Twin Infernus Incinerator','炼狱火矛':'Infernus Firepike','动力毁灭枪':'Kinetic Destroyer',
 '圣物链锯剑':'Relic Chainsword','圣物之拳':'Relic Fist','圣物动力拳':'Relic Power Fist|Relic Fist',
 '装甲足':'Armoured Feet','战斗匕首':'Combat Knife','近战武器':'Close Combat Weapon|Ceramite Fists|Combat Knife',
 '格斗武器':'Close Combat Weapon','重型突击加特林炮':'Heavy Onslaught Gatling Cannon',
 '多管热熔枪|多管热熔炮':'Multi-melta','双联多管热熔枪':'Twin Multi-melta',
 '重型喷火枪':'Heavy Flamer','激光枪':'Lasgun','激光手枪':'Laspistol','自动枪':'Autogun','自动手枪':'Autopistol',
 '通讯器|通讯兵电台':'Vox-caster','狙击枪':'Sniper Rifle','重爆弹枪':'Heavy Bolter','闪电双爪':'Twin Lightning Claws',
 '寂静之剑':'The Sword of Silence','力场杖|灵能杖':'Force Stave','焚烧炮':'Incendium Cannon',
 '星际战士链锯剑':'Chainsword','电浆手枪':'Plasma Pistol','电浆炮':'Plasma Cannon','电浆枪':'Plasma Gun'
};
export function expandAliases(aliases){
 const weapons={...aliases.weapons};
 function add(name,ids){
  weapons[name]=[...new Set([...(weapons[name]||[]),...ids])]
 }
 for(const [names,en] of Object.entries(translations))for(const name of names.split('|'))add(name,en.split('|'));
 for(const [a,b] of [['精工','大师级'],['爆弹','爆矢'],['导弹','飞弹'],['双联','双联装']]){
  for(const [name,ids]of Object.entries(weapons)){
   if(name.includes(b))add(name.replace(b,a),ids);
   else if(name.includes(a))add(name.replace(a,b),ids)
  }
 }
 return {...aliases,weapons}
}

