// Dynamic rule hooks. Membership is derived from the actual roster, never a fixed row index.
(()=>{
 const common=hooks.options,has=(u,k)=>u.anchors.some(s=>s===k||s===k+'-1'),det=(u,k)=>u.det.includes(k),hv=u=>u.vehicle||u.monster;
 const cat=u=>u.cus&&!u.sister, named=(u,k)=>u.tags.some(t=>t.startsWith(k));
 const onPoint=u=>named(u,'Stand Vigil')||named(u,'Impenetrable Defence');
 const mortalTarget=(a,t)=>a.martial&&hv(t)&&det(a,'帝皇亲选');
 const hasAoc=u=>u.sm&&['短剑特遣队','突击兄弟会','战术兄弟会','毁灭兄弟会','奥特拉玛之刃','黑矛特遣队'].some(k=>det(u,k));
 const hasFury=u=>u.sm&&u.tacticus&&(det(u,'战术打击部队')||det(u,'战术烈火风暴部队'));
 const hasAuramite=u=>cat(u)&&!has(u,'Custodian-Wardens')&&(det(u,'帝皇亲选')||det(u,'王座守护者'));
 const hasVigil=u=>cat(u)&&u.terminator&&det(u,'帝皇之狮');
 function cp(a,t,o,phase){
  const me=phase==='fight',sh=phase==='shoot',snap=phase==='snap';
  const attackBlock=snap?'':o.grenade&&sh&&a.explosives&&o.dist<=8?'炸药':
    me&&o.light&&a.cus&&det(a,'帝谕使')?'圣光承载者':me&&o.night&&a.cus&&det(a,'帝谕使')&&t.t>a.t?'梦魇杀手':
    me&&a.sm&&det(a,'突击兄弟会')&&o.lance&&(o.charge||o.assaultDoc||named(a,'Codex Adept'))?'基因伟力':hasFury(a)&&o.fury?'无情突击':'';
  const defenseBlock=snap?'':hasAoc(t)&&o.aoc?'蔑视甲胄':hasVigil(t)&&o.vigil?'终结者减伤':hasAuramite(t)&&o.auramite?'减 AP':'';
  const free=(o.chosen&&cat(a)&&det(a,'帝皇亲选')||!me&&(o.iron&&a.sm&&a.vehicle&&!a.walker&&det(a,'钢铁风暴矛头')||named(a,'Power of the Machine Spirit')||hv(t)&&(named(a,'Aquilon Optics')||named(a,'Advanced Firepower'))))?3:0;
  return {free,attackBlock,defenseBlock}
 }
 Object.assign(hooks,{
  options(ctx){
   common(ctx);const {opt,C,me,sh,range,snap,o}=ctx,atk=army[C?'A':'B'],def=army[C?'B':'A'];
   const ability=k=>atk.some(u=>has(u,k)),group=k=>atk.some(u=>det(u,k)),martial=me&&atk.some(u=>u.martial);
   opt(0,'marked','死亡打击 · 目标已标记','已静止且本阶段未指定或调整标记，目标在标记 6″ 内，独立结算该目标。',sh&&o.station&&ability('Deathstrike'),true);
   opt(0,'crash','载具冲撞','冲锋后掷 T 枚骰，每个 5+ 造成 1 致命伤，最多 6。',me&&o.charge&&atk.some(a=>a.vehicle));
   opt(0,'grenade','炸药 · 1CP','射距不超过 8″，具备炸药关键词的单位掷 6 枚骰，每个 4+ 造成 1 致命伤。',sh&&o.dist<=8&&atk.some(a=>a.explosives));
   opt(1,'rend','摧坚 Rendax','有武艺的单位近战打载具或凶兽获得致命一击。',martial,true);
   opt(1,'dac','荡众','近战打非载具且非凶兽时重掷命中 1。',martial);
   opt(1,'chosen','帝皇亲选','每阶段各重掷一次命中、造伤。配合摧坚额外产生致命伤。',group('帝皇亲选'),true);
   opt(1,'reliable','可靠哨位 · 在点','荣誉近卫在目标点范围内重掷造伤 1。',group('荣誉近卫')&&atk.some(a=>a.trusted));
   opt(1,'hurt','无畏已受损','亡者之威无畏重掷命中 1。',group('亡者之威')&&!snap);
   opt(1,'weak','无畏低于半血','亡者之威无畏重掷命中、造伤 1，假设尚未进入受损档。',group('亡者之威'));
   opt(1,'iron','钢铁风暴','非步行载具射击各重掷一次命中、造伤。',range&&group('钢铁风暴矛头'),true);
   opt(1,'forge','铸造之父','12″ 内射击 +1 S。',range&&group('铸造之父的探寻者'),true);
   opt(2,'shackle','图拉真 +3A','时间枷锁仅给图拉真战斧加 3 刀。',me&&ability('Trajann-Valoris'),true);
   opt(2,'ownAura','图拉真本队光环','本队命中和造伤重掷 1。',ability('Trajann-Valoris'));
   opt(2,'aura','图拉真 6″ 光环','其余非载具、非凶兽禁军在光环内，重掷命中与造伤 1。',ability('Trajann-Valoris'));
   opt(2,'mine','翔猎地雷 · 3″','近战阶段开始，假设在 3″ 内。2+ 造成 D3 致命伤，载具或凶兽改为 2D3。',me&&ability('Venatari-with-Verutum-Lances'),true);
   opt(2,'point','卫士在点','自身或目标在点，攻击非载具非凶兽时哨戒卫士获得致命一击、卫士获得连击 1。',atk.some(onPoint),true);
   opt(2,'light','圣光承载者 · 1CP','近战忽略命中和造伤负修正。优先于梦魇杀手。',me&&group('帝谕使'),true);
   opt(2,'night','梦魇杀手 · 1CP','近战攻击更高韧性目标时造伤 +1。',me&&group('帝谕使'),true);
   opt(2,'vulkan','伏尔甘标记','已选中可见目标，热熔与洪流武器 +2 S。',sh&&ability('Vulkan-He-stan'),true);
   opt(2,'scan','入侵者扫描','标记目标，射击重掷命中 1。',sh&&ability('Incursor-Squad'));
   opt(1,'terrain','陶钢哨兵 · 地形内','本队位于地形区域内，攻击重掷造伤 1。',group('陶钢哨兵'),true);
   opt(1,'assaultDoc','突击条令已生效','配合基因伟力时额外增强 1 AP，卡尔加和基里曼本队自带条令。',me&&group('突击兄弟会'));
   opt(2,'decree','基里曼 6″ 光环','其他星际战士在范围内，重掷命中和造伤 1。基里曼自身默认计入。',ability('Roboute-Guilliman'));
   opt(2,'banner','马库拉格战旗','近战 A 和 S 各 +1，假定本战尚未使用。',me&&atk.some(a=>a.banner));
   opt(2,'dreadful','金甲勇士 · 指定宿敌','仅角色模型攻击标记目标时造伤 +1。',group('金甲勇士'));
   opt(2,'swordTarget','剑锋冠军 · 标记目标','仅剑锋冠军本人造伤 +1。',ability('Blade-Champion'));
   opt(2,'brute','蛮兽免费冲撞','只有蛮兽无畏冲撞，不与载具冲撞重复。',me&&o.charge&&atk.some(a=>named(a,'Brutalis Charge')));
   opt(2,'might','终结者智库 · 英雄之力','假定灵能生效，本单位近战 +2 S。',me&&ability('Librarian-In-Terminator-Armour'));
   opt(2,'hammerTerrain','落锤 · 目标在地形内','仅落锤型风暴速攻艇射击位于地形区域内的目标时获得连击 1。与是否享有掩体分别判断。',sh&&ability('Storm-Speeder-Hammerstrike'),true);
   opt(2,'tag','雷霆破甲','雷霆艇已命中载具或凶兽，其余星际战士对该目标射击增强 1 AP。',sh&&ability('Storm-Speeder-Thunderstrike'));
   opt(2,'strip','移除掩体','假定焚狱者已命中或智库灵视生效。',sh&&(ability('Infernus-Squad')||ability('Librarian-In-Phobos-Armour')));
   opt(2,'haywire','入侵者地雷','6″ 内 2+ 造成 D3 致命伤，载具和凶兽改为 2D3。',sh&&o.dist<=6&&ability('Incursor-Squad'));
   opt(2,'lance','基因伟力 · 骑枪','冲锋造伤 +1，骑枪不叠加。突击条令生效时增强 1 AP。',me&&group('突击兄弟会'));
   opt(2,'fury','无情突击 · 战术甲','射击或近战对凶兽、载具致命一击，其余连击 1。',!snap&&atk.some(hasFury));
   opt(3,'guard','御锋','目标具有武艺时，来袭近战命中 −1。',me&&def.some(t=>t.martial),true);
   opt(3,'vigil','终结者减伤 · 2CP','禁军终结者受到的伤害 −1，最低 1。优先于减 AP。',!snap&&def.some(hasVigil));
   opt(3,'auramite','禁军减 AP · 1CP','来袭 AP 弱 1，修女与守望者除外。',!snap&&def.some(hasAuramite));
   opt(3,'uplink','占卜链接','仅实际携带的无畏获得全伤 5+++。',def.some(t=>t.upgrade.includes('占卜链接')),true);
   opt(3,'shield','图拉真 3++','仅保护图拉真。组合阶段在近战使用。',def.some(t=>has(t,'Trajann-Valoris')));
   opt(3,'aoc','蔑视甲胄 · 1CP','星际战士来袭 AP 弱 1。',!snap&&def.some(hasAoc),true);
   opt(3,'fortress','莱山德 · 壁垒','莱山德本人特保 2+。组合阶段仅近战使用。',def.some(t=>has(t,'Darnath-Lysander')));
   opt(3,'shroud','智库护幕','假设恐惧型智库员灵能生效，来袭命中 −1。',!snap&&def.some(t=>has(t,'Librarian-In-Phobos-Armour')));
   opt(3,'watcher','黑暗守望者','假定本战尚未使用，致命伤 4+ 不怕疼。组合阶段仅近战使用。',def.some(t=>t.darkWatcher));
   opt(3,'flag','终结者旗手在点','在点且 S > T 时来袭造伤 −1。',def.some(t=>has(t,'Ancient-In-Terminator-Armour')));
   opt(3,'vulobj','伏尔甘守指定点','仅伏尔甘本人不怕疼改为 4+。',def.some(t=>has(t,'Vulkan-He-stan')));
   opt(1,'hit1','自定义 · 重掷命中 1','模拟额外条件，对当前进攻方生效。',!snap);
   opt(1,'wound1','自定义 · 重掷造伤 1','模拟额外条件，对当前进攻方生效。');
   opt(1,'hitPlus','自定义 · 命中 +1','与其他修正合计后封顶。',!snap);
   opt(1,'woundPlus','自定义 · 造伤 +1','与其他修正合计后封顶。');
   opt(3,'hitMinus','自定义 · 命中 −1','对当前防守方生效。',!snap);
   opt(3,'woundMinus','自定义 · 造伤 −1','对当前防守方生效。');
   opt(3,'damageMinus','自定义 · 减伤 1','对当前防守方生效，最低 1。');
  },
  phase:cp,
  layer(m,t,o,phase,index){
   const key=t.modelKeys[index];
   if(t.rangedIv?.includes(key)&&phase==='fight'||t.meleeIv?.includes(key)&&phase!=='fight')m.iv=7;
   if(t.betterMeleeIv?.includes(key)&&phase==='fight')m.iv=4;
   if(o.phase!=='both'||phase==='fight'){
    if(o.fortress&&key==='Darnath-Lysander')m.iv=2;
    if(o.watcher&&t.darkWatcher)m.mfn=4
   }
   if(o.uplink&&t.upgrade.includes('占卜链接'))m.fn=5;
   if(o.shield&&t.modelKeys[index]==='Trajann-Valoris'&&(o.phase!=='both'||phase==='fight'))m.iv=3;
   if(o.vulobj&&t.modelKeys[index]==='Vulkan-He-stan')m.fn=4
  },
  before({a,t,o,phase,mortal,mine}){
   if(phase==='fight'){
    if((o.crash||o.brute&&named(a,'Brutalis Charge'))&&o.charge&&a.vehicle)mortal('载具冲撞',convolve([[0,1]],binomial(a.t,1/3),6),'5+，最多 6 点','冲锋');
    if(o.mine&&has(a,'Venatari-with-Verutum-Lances'))mine('翔猎地雷','战斗');
    if(o.chosen&&o.rend&&mortalTarget(a,t))mortal('摧坚 · 帝皇亲选',[[1,.5],[2,1/6],[3,1/3]],'1–3 点致命伤','战斗')
   }else{
    if(o.haywire&&has(a,'Incursor-Squad')&&o.dist<=6)mine('入侵者地雷','射击');
    if(a.explosives&&o.grenade&&o.dist<=8)mortal('炸药',binomial(6,.5),'6 枚骰，每个 4+ 造成 1 致命伤','射击')
   }
  },
  modify(z,a,t,w,env,o){
   const {melee:me,snap,T,bg,lead}=env,vehicle=hv(t),phase=me?'fight':snap?'snap':'shoot';
   const {attackBlock:p,defenseBlock:d}=cp(a,t,o,phase);
   if(o.hit1)z.hitOnes=true;if(o.wound1)z.woundOnes=true;
   z.hit+= +!!o.hitPlus- +!!o.hitMinus;z.wound+= +!!o.woundPlus- +!!o.woundMinus;
   if(o.damageMinus)z.dr++;
   if(a.xenosHunter&&!t.imperium&&!t.chaos&&!snap){z.hit++;z.notes.push('异形猎手')}
   if(cat(a)&&!hv(a)&&(has(a,'Trajann-Valoris')?o.ownAura:o.aura))z.hitOnes=z.woundOnes=true;
   if(o.reliable&&cat(a)&&a.trusted)z.woundOnes=true;
   if(cat(a)&&a.dread&&(o.hurt||o.weak)){z.hitOnes=true;if(o.weak)z.woundOnes=true}
   if(me&&a.martial){if(o.rend&&vehicle)z.lethal=true;if(o.dac&&!vehicle)z.hitOnes=true}
   if(me&&has(a,'Allarus-Custodians')&&T>a.t){z.wound++;z.notes.push('高韧 +1 造')}
   if(me&&w.anchor==='Trajann-Valoris'&&o.shackle){z.extra+=3;z.notes.push('枷锁 +3A')}
   if(o.point&&!vehicle){if(named(a,'Stand Vigil'))z.lethal=true;if(named(a,'Impenetrable Defence'))z.sust=Math.max(z.sust,1)}
   if(p==='梦魇杀手')z.wound++;
   if(p==='基因伟力'){
    if(o.charge&&!w.lance)z.wound++;
    if(o.assaultDoc||named(a,'Codex Adept'))z.ap++
   }
   if(a.sm&&(o.decree||has(a,'Roboute-Guilliman')))z.hitOnes=z.woundOnes=true;
   if(o.dreadful&&w.hero&&cat(a))z.wound++;
   if(o.swordTarget&&w.anchor==='Blade-Champion')z.wound++;
   if(me&&o.banner&&a.banner){z.extra+=w.n;z.s++}
   if(me&&o.might&&has(a,'Librarian-In-Terminator-Armour'))z.s+=2;
   if(me&&a.upgrade.includes('狂怒突击')&&!vehicle)z.sust=Math.max(z.sust,1);
   if(det(a,'铁卫勇士')&&a.dread)z.hitOnes=true;
   if(o.terrain&&a.sm&&det(a,'陶钢哨兵'))z.woundOnes=true;
   if(!me&&o.strip&&a.sm)z.ignores=true;
   if(phase==='shoot'&&o.hammerTerrain&&has(a,'Storm-Speeder-Hammerstrike')){
    z.sust=Math.max(z.sust,1);z.notes.push('落锤 · 目标在地形内')
   }
   if(!me&&vehicle&&has(a,'Storm-Speeder-Thunderstrike'))z.wound++;
   if(!me&&a.sm&&vehicle&&o.tag&&!has(a,'Storm-Speeder-Thunderstrike'))z.ap++;
   if(me&&o.charge&&w.anchor==='Terminator-Assault-Squad'&&(vehicle&&/Thunder Hammer/i.test(w.en)||!vehicle&&/Lightning Claws/i.test(w.en)))z.sust=Math.max(z.sust,1);
   if(!me&&t.guardianDrone&&(!t.bodyguard||bg)){z.wound--;z.notes.push('守护无人机 −1 造')}
   if(bg&&named(t,'Living Fortress'))z.ap--;
   if(t.upgrade.includes('护体耀光')&&p!=='圣光承载者')z.hit--;
   if(o.shroud&&has(t,'Librarian-In-Phobos-Armour')&&lead&&p!=='圣光承载者')z.hit--;
   if(p==='无情突击'){if(vehicle)z.lethal=true;else z.sust=Math.max(z.sust,1)}
   if(o.forge&&a.sm&&!me&&o.dist<=12)z.s++;
   if(o.scan&&a.sm&&!me)z.hitOnes=true;
   if(o.vulkan&&a.sm&&!me&&(w.melta||w.torrent))z.s+=2;
   if(named(a,'Priority Target Acquisition')&&!me&&o.dist<=12)z.s++;
   if(named(a,'Close-quarters Firestorm')&&(me||o.dist<=9))z.s++;
   if(named(a,'Fury of the First')&&(me||o.dist<=9))z.ap++;
   if(named(a,'Supreme Grand Master'))z.sust=Math.max(z.sust,1);
   if(named(a,'Crusade of Wrath')&&me){z.extra+=w.n;z.s++}
   if(named(a,'Emnity for the Unworthy')&&t.character)z.hit++;
   if(((t.stealth||det(t,'影标之爪')&&o.dist>12&&!snap)&&!me||me&&named(t,'Braziers of Judgement')||named(t,'Icon of Obstinacy')&&lead)&&p!=='圣光承载者')z.hit--;
   if(o.guard&&t.martial&&me&&p!=='圣光承载者')z.hit--;
   if(d==='终结者减伤')z.dr++;else if(d)z.ap--;
   if(p!=='圣光承载者'){
    if(z.s>T&&(has(t,'Sentinel-Guard-Sodality')&&bg||named(t,'Unyielding Ancient')||has(t,'Lion-El-jonson')||o.flag&&has(t,'Ancient-In-Terminator-Armour')&&lead)){z.wound--;z.notes.push('高力 −1 造')}
    if(bg&&(has(t,'Company-Heroes')||has(t,'Victrix-Honour-Guard')))z.wound--
   }else{z.hit=Math.max(0,z.hit);z.wound=Math.max(0,z.wound)}
   if(z.hit)z.notes.push('命中 '+(z.hit>0?'+1':'−1'));
   if(p)z.notes.push(p);if(d)z.notes.push(d)
  }
 })
})();
