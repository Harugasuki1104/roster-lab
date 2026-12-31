import {allocateMelee} from './melee.mjs';
import {supportTurret,grantProfile,equipmentKey} from './equipment-effects.mjs';
import {profileCopies} from './weapon-count.mjs';
// 静态卡 + 已校对配装 -> 矩阵引擎。每一项记录的是每把武器的数据和武器件数 n。
const text = s => String(s ?? '').trim()
const diceExpr = /^(?:[1-9]\d*)?D(?:3|6)(?:\+\d+)?$/
function expression(s) {
  const v = text(s).replace(/\s/g,'').toUpperCase()
  return /^\d+$/.test(v) ? Number(v) : diceExpr.test(v) ? v : null
}
const flags = new Map(Object.entries({
  'close-quarters':'close',pistol:'close', 'twin-linked':'tl', 'extra attacks':'extraAttack',
  'sustained hits':'sust','devastating wounds':'dev','lethal hits':'lethal','ignores cover':'ignoreCover',
  heavy:'heavy',torrent:'torrent',precision:'precision',psychic:'psychic',lance:'lance',
  assault:'assault','one shot':'oneShot',hazardous:'hazardous', 'indirect fire':'indirect',
}))
const numbers = new Map(Object.entries({
  'rapid fire':'rf',blast:'blast',cleave:'cleave',melta:'melta','sustained hits':'sust',
}))
const targets = new Map(Object.entries({
  'monster/vehicle':'vsHeavy', 'non-monster/vehicle':'vsLight', psyker:'vsPsyker', infantry:'vsInfantry',
}))
function trait(w, raw, warn, error) {
  const token=text(raw).toLowerCase().replace(/[–—]/g,'-').replace(/-\s+/g,'-').replace(/\s+/g,' ')
  const [base,condition]=token.split(/\s*:\s*/)
  if (condition && !targets.has(condition)) return warn('未套用限定关键词 ' + raw)
  const target=condition ? (w[targets.get(condition)] ??= {}) : w
  const anti=base.match(/^anti-(.+?) ([2-6])\+$/)
  if (anti) {
    if (anti[1]==='non-monster/vehicle') {
      ;(w.vsLight ??= {}).crit=Number(anti[2])
      return
    }
    const keys=anti[1].split('/')
    for (let key of keys) {
      if (key==='epic hero') key='epicHero'
      if (!['infantry','monster','vehicle','psyker','character','daemon','fly','chaos','epicHero','walker','titanic'].includes(key)) {
        warn('未知反制目标 ' + raw)
        continue
      }
      ;(target.anti ??= {})[key]=Number(anti[2])
    }
    return
  }
  if (base==='blast') {
    warn('爆炸未注明数值，按每 5 个目标模型增加 1 次攻击')
    target.blast=1
    return
  }
  const bonus=base.match(/^(rapid fire|blast|cleave|melta|sustained hits) (.+)$/)
  if (bonus) {
    const n=expression(bonus[2])
    if (typeof n==='number') target[numbers.get(bonus[1])]=n
    else if (n && bonus[1]==='rapid fire') target.rfDice=n
    else if (n==='D3' && bonus[1]==='sustained hits') target.sustDice=n
    else error('不支持该关键词的骰式 ' + raw)
    return
  }
  if (base==='indirect fire') warn('间接射击按目标可见处理')
  if (base==='one shot') warn('一次性武器按本轮可用处理')
  if (base==='hazardous') warn('危险武器的自身损失未计入')
  if (base==='overcharge'||base==='plasma warhead'&&w.anchor==='Deathstrike') return
  const flag=flags.get(base)
  if (flag) target[flag]=true
  else warn('未套用关键词 ' + raw)
}

const parts = s => text(s).split(/\s+[-–—]\s+/)
const mode = w => parts(w.en).slice(1).join(' - ').toLowerCase()
function compileProfile(card,g,i,warnings,errors) {
  const p = card.weapons?.[i]
  const tag = g.name + ' · '
  if (!p) {
    errors.push(tag+'档位 '+i+' 已失效，请重新绑定')
    return null
  }
  const r=text(p.range)
  const w={
    name:g.name, anchor:card.anchor, en:p.name, index:i, carrier:card.id+':'+(g.carrier || ''),
    n:profileCopies(card,g), r:/^melee$/i.test(r)?0:/^\d+["″]?$/.test(r)?parseInt(r,10):NaN,
    a:expression(p.A), bs:/^[2-7]\+$/.test(p.BS_WS)?parseInt(p.BS_WS,10):NaN,
    s:Number(p.S), ap:p.AP==='-'?0:Math.abs(Number(p.AP)), d:expression(p.D),
  }
  for (const t of p.traits || []) trait(w,t,s=>warnings.push(tag+s),s=>errors.push(tag+s))
  if(card.anchor==='Deathstrike'&&r==='N/A'&&/Deathstrike missile/i.test(p.name)){
    w.mapShot=true;w.r=1;warnings.push(tag+'只有已静止、未调整标记且目标位于标记 6″ 内时才能打开对应开关')
  }
  if (supportTurret(card)===p) w.stationaryOnly=true
  if (w.torrent) w.bs=0
  if (!w.d || !w.a || !Number.isInteger(w.s) || w.s<1 || !Number.isInteger(w.ap) ||
      !Number.isInteger(w.r) || !Number.isInteger(w.bs) || !text(p.AP)) {
    errors.push(tag+'无法解读 '+p.name+' 武器数据')
    return null
  }
  if (w.bs===7) warnings.push(tag+'7+ 命中依引擎按 6+ 封顶')
  return w
}

// 每个阶段分别选档。额外攻击独立保留。过载与标准档交给矩阵条件开关互斥。
function choose(list,pick,warn,error) {
  if (!list.length) return []
  let selected=list.find(w=>w.index===pick)
  const hunter=list.find(w=>mode(w)==='hunter')
  if (hunter) {
    if (selected && selected!==hunter) return [selected]
    const normal=list.find(w=>w!==hunter)
    if (!normal) {
      error('猎手档缺少非载具巨兽目标的常规档')
      return []
    }
    // 数据源中的猎手档均限定为 MONSTER/VEHICLE，且与常规档射程一致。
    if (normal.r!==hunter.r) {
      error('猎手档和常规档射程不同，需单独适配')
      return []
    }
    return [{...normal,hunter}]
  }
  if (selected) return [selected]
  if (list.length===1) return list
  const hot=list.find(w=>/^(supercharge(?:d)?|overcharge(?:d)?|focused witchfire)$/.test(mode(w)))
  if (hot && list.length===2) {
    return [{...list.find(w=>w!==hot),alternate:true},{...hot,overcharge:true}]
  }
  // 使用明确的直击、远程和穿甲档作为可复现的基线，不自动逐格挑选最高伤害。
  const preference=['strike','ranged','aimed','krak','superkrak','standard','purgatus','bolter','plasma','behemor']
  selected=preference.map(m=>list.find(w=>mode(w)===m)).find(Boolean) || list[0]
  warn('多档默认使用 '+selected.en+'，可在配装中改选')
  return [selected]
}

function modelCount(member,carrier) {
  if (!member.models?.length) return null
  const models=member.models.filter(p=>!carrier || carrier==='*' || p.name===carrier)
  return models.reduce((s,p)=>s+p.count,0)
}

function distribute(card,member,entries,warnings,errors) {
  const groups=new Map()
  for (const e of entries) {
    const unique=e.carrier&&member.models?.filter(p=>p.name===e.carrier).length===1
    const carrier=e.bin==null||unique?e.carrier||'':'#'+e.bin
    if (!groups.has(carrier)) groups.set(carrier,[])
    groups.get(carrier).push(e)
  }
  const result=[]
  const armored=card.keywords?.some(k=>/^(monster|vehicle)$/i.test(k))
  for (const [carrier,rows] of groups) {
    const bin=rows[0].bin
    const count=bin==null?modelCount(member,carrier):member.models[bin]?.count??0
    const who=rows[0].carrier||member.name
    if(bin!=null&&member.models.filter(p=>p.name===who).length>1)for(const row of rows)for(const w of row.weapons)w.carrier+=':group'+bin
    if (count===0) {
      errors.push(who+' 找不到对应的携带者')
      continue
    }
    // 同一模型只有一把常规近战武器参与攻击。重叠时优先明确选档的行。
    let left=count??Infinity
    const melee=rows.filter(e=>!e.allocated&&!e.weapons[0].r && !e.weapons[0].extraAttack)
    for (const e of melee.slice().sort((a,b)=>Number(b.explicit)-Number(a.explicit))) {
      const n=e.weapons[0].n
      if (n>left) warnings.push(who+' 的主近战武器多于模型数，'+e.weapons[0].name+' 仅计 '+left+' 把')
      for (const w of e.weapons) w.n=Math.min(n,left)
      left=Math.max(0,left-n)
    }
    // 无精确模型编号时，一个携带组内尽可能让近距枪和普通枪由同一批模型携带。
    // 没有副武器的部分不受切换影响；手枪多出的部分仍可正常开火。
    const guns=rows.filter(e=>e.weapons[0].r>0)
    let mixed=0
    if (!armored && count) {
      const n=close=>Math.min(count,guns.filter(e=>!!e.weapons[0].close===close).reduce((s,e)=>s+e.weapons[0].n,0))
      mixed=Math.min(n(true),n(false))
      if (mixed && mixed<count) warnings.push(who+' 的近距枪与普通枪按 '+mixed+' 名模型重叠处理，请核对携带者')
    }
    const overlap=[mixed,mixed]
    for (const e of rows) {
      const first=e.weapons[0]
      if (!first.n) continue
      const side=Number(!!first.close)
      if (mixed && first.r>0 && first.n<=count && mixed<count) {
        const both=Math.min(first.n,overlap[side])
        overlap[side]-=both
        for (const w of e.weapons) {
          if (both) result.push({...w,n:both})
          if (first.n>both) result.push({...w,n:first.n-both,carrier:w.carrier+':only'+side})
        }
      } else result.push(...e.weapons)
    }
  }
  const merged=new Map()
  for (const w of result) {
    const k=JSON.stringify([w.carrier,w.index,w.primarySlot,w.ancient,!!w.alternate,!!w.overcharge,!!w.hunter])
    if (merged.has(k)) merged.get(k).n+=w.n
    else merged.set(k,w)
  }
  return Array.from(merged.values())
}

export function compileWeapons(card,member,ctx) {
  const warnings=[],errors=[],entries=[]
  if (!card) return {weapons:[],warnings,errors:['缺少单位卡，无法计算武器']}
  const turret=supportTurret(card),gear=[...(member.gear??[])]
  const ti=turret?card.weapons.indexOf(turret):-1
  if (!member.directGear&&ti>=0&&!gear.some(g=>g.indices?.includes(ti)))gear.push({name:turret.name,indices:[ti],count:1,carrier:member.models?.[0]?.name||'',bin:0})
  for (const [row,g] of gear.entries()) {
    const warn=s=>warnings.push(g.name+' · '+s)
    const error=s=>errors.push(g.name+' · '+s)
    if (g.unknown) {
      error('装备尚未绑定')
      continue
    }
    const ids=[...new Set(g.indices || [])]
    if (!ids.length) {
      const grant=grantProfile(card,equipmentKey(g.name))
      if(grant&&!g.manualAux&&Number.isSafeInteger(g.count)&&g.count>0&&g.count<=100){
        const weapon=compileProfile({...card,weapons:[grant]},{...g,name:g.name+' · '+grant.name},0,warnings,errors)
        if(weapon){
          weapon.index='grant:'+grant.name
          entries.push({gear:g,row,carrier:g.carrier,bin:g.bin,explicit:false,weapons:[weapon]})
        }
      }
      continue
    }
    if (!Number.isSafeInteger(g.count)||g.count<=0||g.count>100) {
      error('数量不合法')
      continue
    }
    const pick=g.pick==null || g.pick===-1 ? null : g.pick
    if (pick!=null && !ids.includes(pick)) {
      error('手选档位已不在当前武器中')
      continue
    }
    const profiles=ids.map(i=>compileProfile(card,g,i,warnings,errors)).filter(Boolean)
    for (const melee of [false,true]) {
      const same=profiles.filter(w=>(w.r===0)===melee)
      const main=same.filter(w=>!w.extraAttack)
      const chosen=choose(main,pick,warn,error)
      if (chosen.length) {
        if (main.length>1) for (const w of chosen) if (!w.hunter) w.name+=' · '+(parts(w.en)[1] || '常规')
        entries.push({gear:g,row,carrier:g.carrier,bin:g.bin,explicit:chosen.some(w=>w.index===pick),weapons:chosen})
      }
      for (const w of same.filter(w=>w.extraAttack)) {
        if (same.length>1) w.name+=' · 额外攻击'
        entries.push({gear:g,row,carrier:g.carrier,bin:g.bin,explicit:false,weapons:[w]})
      }
    }
  }
  const enhancement=ctx?.enhancement
  if(enhancement?.granted.length){
    const source={...card,weapons:enhancement.granted}
    const bin=ctx.plan?.owners[ctx.bearer]??0
    // Use the same ranged firing group as this carrier, including pooled gear.
    const origin=gear.find(g=>g.carrier===member.models[bin]?.name&&g.indices?.some(i=>card.weapons[i]?.range!=='Melee'))
    const g={count:1,name:enhancement.title,carrier:origin?.carrier||'',bin:origin?.bin}
    const profiles=enhancement.granted.map((p,i)=>{
      const w=compileProfile(source,g,i,warnings,errors)
      if(w){w.index='enh:'+enhancement.ruleId+':'+i;w.grantedBy=enhancement.title}
      return w
    }).filter(Boolean)
    for(const r of [true,false]){
      const same=profiles.filter(w=>!!w.r===r)
      const main=choose(same.filter(w=>!w.extraAttack),null,s=>warnings.push(s),s=>errors.push(s))
      const append=list=>entries.push({gear:g,upgrade:enhancement,carrier:g.carrier,bin:g.bin,explicit:false,weapons:list})
      if(main.length)append(main)
      for(const w of same)if(w.extraAttack)append([w])
    }
  }
  // A passenger offers one physical ranged weapon per model, not a
  // separate choice for each firing mode. Return the printed profile before
  // attaching any of the passenger's unit, leader or detachment modifiers.
  if(ctx?.deckOnly)return entries.filter(e=>{
    const w=e.weapons[0]
    return w?.r>0&&!w.mapShot&&!w.stationaryOnly&&!e.weapons.some(x=>x.oneShot||x.hunter?.oneShot)
  })
  const menus=allocateMelee(entries,member,ctx,errors)
  const weapons=distribute(card,member,entries,warnings,errors)
  if (!weapons.length&&card.anchor==='Tomb-Citadel-Walls'&&!member.gear.length)warnings.push('城墙未装备可选武器，仅能作为防守方')
  else if (!weapons.length && card.weapons?.length && !errors.length&&!ctx?.plan?.loose) errors.push('没有绑定可用于攻击的武器')
  return {weapons,menus,warnings:[...new Set(warnings)],errors:[...new Set(errors)]}
}
