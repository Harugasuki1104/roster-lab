// 黑图书馆 TXT / 聊天粘贴。先保留原始结构，再由独立的词典绑定静态卡片。
import {kitIndex} from './registry.mjs';
const POINTS = /^(.+?)\s*[(（]\s*([0-9,，]+)\s*分\s*[）)]$/
const CODE = /^编码\s*[:：]\s*(\S+)$/
const SECTION = /^(?:联合单位|其他单位|人物|角色|专属运输载具|战线|战斗线|盟军|盟军单位|载具|步兵|防御工事|史诗英雄|运输载具|友军|堡垒|其他)$/
const GROUP = /^联合单位\s*[:：]\s*(\d+)$/
const RULER = /^[-—─_=－]{3,}$/
const FOOTER = /^(?:由黑图书馆|版本号\s*[:：]|感\/谢\/您)/
const ITEM = /^([ \t]*)(?:[·•●*+\-]\s*)?(\d+)\s*[xX×]\s*(.+)$/
const ROLE = /^进行联合的单位\s*[:：]\s*(.+)$/
const UPGRADE = /^强化\s*[:：]\s*([^;；]+?)(?:\s*[;；]\s*分数\s*[:：]\s*(\d+)\s*分?)?$/
const WARLORD = /[(（]\s*主将\s*[）)]$/
const number = value => Number(value.replace(/[,，]/g, ''))
const normalizeLine = s => s.replace(/^\uFEFF/, '')
  .replace(/&#(?:x0*9|0*9);|&Tab;/gi, '\t')
  .replace(/&nbsp;|&#160;|[\u00a0\u3000]/gi, ' ')
  .replace(/\\([\-*·()])/g, '$1').trimEnd().replace(/\\$/, '').trimEnd()
const headerEnd = s => RULER.test(s) || SECTION.test(s) || GROUP.test(s) || POINTS.test(s) || FOOTER.test(s)

// 两级缩进是“模型 -> 配装”的证据。复制工具抹掉缩进时保留这些行供校对。
function markItems(member, warnings, db, roster) {
  const {name, items, composition} = member
  if (!items.length) {
    warnings.push(name + ' 没有明确装备，请对照原文。')
    return
  }
  if (!composition) {
    for (const item of items) item.kind = 'gear'
    return
  }
  const depths = new Set(items.map(item => item.indent))
  if (depths.size !== 2) {
    // 工事等无攻击档卡片在导出文本中只有模型行。只在实体卡和模型名均匹配时认可。
    if (db && depths.size === 1) {
      const dets = roster.detachment.split(/[（(]/)[0].split(/[,，、]/).map(d=>d.trim())
      const entry = db.resolve(roster.faction,name,null,dets)
      const card = db.card.get(entry?.cardId)
      if (card && !card.weapons.length && !card.equipment?.length) {
        const models = new Set([name,card.name,...(card.composition ?? []).map(m=>m.name)].map(key))
        if (items.every(item=>models.has(key(item.name)))) {
          for (const item of items) item.kind='model'
          return
        }
      }
    }
    warnings.push(name + ' 的模型与装备缩进不清，请核对每行归属。')
    return
  }
  const depth = Math.min(...depths)
  let model = null, bin=-1
  for (const item of items) {
    if (item.indent === depth) {
      model = item; bin++
      item.kind = 'model'
    } else if (model) {
      item.kind = 'gear'
      if (item.name.endsWith('〔全队〕'))item.name=item.name.slice(0,-4)
      else {item.carrier = model.name; item.bin=bin}
    } else {
      warnings.push(name + ' 的“' + item.name + '”缺少携带者。')
    }
  }
}

/** 保留军表原始点数。强化与装备分值已包含在成员分值中。 */
export function parseRoster(text, db=null) {
  const lines = String(text ?? '').split(/\r\r?\n|[\r\n]/)
  const clean = lines.map(normalizeLine)
  const plain = clean.map(s => s.trim())
  const units = [], warnings = []
  const out = {name:'', points:null, code:'', faction:'', detachment:'', units, warnings}
  const codeAt = plain.findIndex(s => CODE.test(s))
  const titleAt = plain.findIndex(s => POINTS.test(s))
  if (titleAt < 0 || (codeAt >= 0 && titleAt >= codeAt)) {
    warnings.push('未找到完整的军表标题，请从军表名称开始粘贴。')
    return out
  }
  const title = plain[titleAt].match(POINTS)
  out.name = title[1].trim()
  out.points = number(title[2])
  if (codeAt >= 0) out.code = plain[codeAt].match(CODE)[1]
  if (plain.slice(codeAt + 1).some(s => CODE.test(s))) {
    warnings.push('检测到多份军表，请分开粘贴。')
    return out
  }
  let i = (codeAt >= 0 ? codeAt : titleAt) + 1
  const header = []
  while (i < plain.length && !headerEnd(plain[i])) {
    if (plain[i]) header.push(plain[i])
    i++
  }
  out.faction = header[0] ?? ''
  out.detachment = header[1] ?? ''
  if (codeAt < 0 && (header.length<2 || !header.some(s=>/\d+\s*DP|[（(]\d+[）)]/i.test(s)))) {
    warnings.push('未找到编码或完整的建表信息，请保留阵营、团策及规模。')
    return out
  }
  if (header.length < 2) warnings.push('军表的阵营或团策信息不全。')
  let unit, current, group = null, start = i, section = ''
  function close(stop) {
    if (unit) {
      unit.raw = lines.slice(start, stop).join('\n').replace(/^\n+|\n+$/g, '')
      unit.name = unit.members.map(m => m.name).join('＋')
      if (group != null && (unit.members.length < 2 || unit.members.some(m => !m.role))) {
        warnings.push('联合单位 ' + group + ' 的角色关系或成员不全。')
      }
      for (const m of unit.members) markItems(m, warnings, db, out)
      units.push(unit)
    } else if (group != null) {
      warnings.push('联合单位 ' + group + ' 缺少成员。')
    }
    current = unit = group = null
  }
  for (; i < plain.length; i++) {
    const s = plain[i]
    if (!s) continue
    if (FOOTER.test(s)) break
    const joint = s.match(GROUP)
    if (joint || SECTION.test(s) || RULER.test(s)) {
      close(i)
      if (joint) {
        group = Number(joint[1])
        start = i
      } else section = SECTION.test(s) ? s : ''
      continue
    }
    const item = clean[i].match(ITEM)
    if (item) {
      if (!current) {
        warnings.push('第 ' + (i+1) + ' 行装备没有所属单位。')
        continue
      }
      const label = item[3].trim()
      const pc = label.match(POINTS)
      const count = Number(item[2])
      if (count <= 0 || count > 100 || !Number.isSafeInteger(count)) warnings.push('第 ' + (i+1) + ' 行数量异常。')
      current.items.push({
        name: pc ? pc[1].trim() : label, count, kind:'unknown', carrier:'',
        indent: item[1].replace(/\t/g, '    ').length, line:i+1,
        points: pc ? number(pc[2]) : null, raw:s,
      })
      continue
    }
    const row = s.match(POINTS)
    if (row && !/^[·•●*+\-]/.test(s)) {
      if (group != null && current?.role) {
        let next = i+1
        while (next < plain.length && !plain[next]) next++
        if (!ROLE.test(plain[next] || '')) {
          warnings.push('第 ' + (i+1) + ' 行联合单位缺少分隔，请核对。')
          close(i)
        }
      }
      if (group == null) {
        close(i)
        start = i
      }
      if (!unit) unit = {index:units.length+1, name:'', points:0, group, section, members:[]}
      const label = row[1].trim()
      current = {name:label.replace(WARLORD,'').trim(), points:number(row[2]), role:'',
        warlord:WARLORD.test(label), items:[], upgrades:[], composition:false}
      unit.members.push(current)
      unit.points += current.points
      continue
    }
    if (current) {
      const role = s.match(ROLE)
      if (role) {
        current.role = role[1].trim()
        if (group == null) warnings.push(current.name + ' 缺少联合单位编号。')
        continue
      }
      const up = s.match(UPGRADE)
      if (up) {
        current.upgrades.push({name:up[1].trim(), points:up[2] ? Number(up[2]) : null})
        continue
      }
      if (/^单位组成\s*[:：]?$/.test(s)) {
        current.composition = true
        continue
      }
      const expansion = s.match(/^扩编次数\s*[:：]\s*(\d+)$/)
      if (expansion) {
        current.expansions = Number(expansion[1])
        continue
      }
    }
    warnings.push('第 ' + (i+1) + ' 行未识别，请核对“' + s.slice(0,50) + '”。')
  }
  close(i)
  const sum = units.reduce((acc,u) => acc+u.points, 0)
  if (!units.length || sum !== out.points) warnings.push('识别到 ' + units.length + ' 个单位，共 ' + sum + ' 分，原文标注 ' + out.points + ' 分。')
  return out
}

// 不做相似度匹配，避免把近名的装备或子阵营单位套到另一个数据表。
const key = value => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\s'’·.,、:()\-‐‑–—]/gu, '')
const array = value => Array.isArray(value) ? value : [value]
function lookup(dict, label) {
  if (!dict) return undefined
  if (Object.hasOwn(dict, label)) return dict[label]
  const normalized = key(label)
  const names = Object.keys(dict).filter(k => key(k) === normalized)
  if (names.length === 1) return dict[names[0]]
}

function findCard(member, faction, cards, aliases) {
  const name = member.name.trim().replace(WARLORD,'').trim()
  const id = member.cardId || lookup(aliases.units, name)
  const f = lookup(aliases.factions, faction)
  const hits = id ? cards.filter(c => array(id).includes(c.id))
    : cards.filter(c => [c.name,c.anchor,c.zh,c.cn].some(n => n && key(n) === key(name)))
  const candidates = f ? hits.filter(c => (c.faction ?? c.id.split('/')[0]) === f) : hits
  if (candidates.length === 1) return {card:candidates[0]}
  if (candidates.length > 1) {
    const card = identifyVariant(candidates, member.items, aliases)
    if (card) return {card}
  }
  const why = candidates.length ? '匹配到多张单位卡' : hits.length ? '与阵营不符' : '尚未匹配单位卡'
  return {warning:name + ' ' + why + '，请在编辑器中核对。'}
}

/** 以武器名找到整套档位。近射、横扫、重击等选择留给计算层。 */
export function resolveWeapon(card, name, aliases) {
  const labels = [...array(lookup(aliases.weapons, name) ?? []),...array(lookup(aliases.pricedWeapons?.[card.id],name) ?? []),name]
  const hits = []
  for (const label of new Set(labels.map(key))) {
    const indices = []
    card.weapons.forEach((w,i) => {
      const n = w.name || ''
      if (key(n) === label || key(n.split(/\s+[-–—]\s+/)[0]) === label) indices.push(i)
    })
    if (indices.length) hits.push(indices)
  }
  if (hits.length === 1) {
    const indices=hits[0],base=key(card.weapons[indices[0]].name.split(/\s+[-–—]\s+/)[0])
    const complete=card.weapons.flatMap((w,i)=>key(w.name.split(/\s+[-–—]\s+/)[0])===base?[i]:[])
    return complete.length>indices.length&&indices.length===1?{indices:complete,pick:indices[0]}:{indices}
  }
  const knownAux = labels.some(label =>
    Object.values(kitIndex[card.id]?.aux||{}).some(v=>key(v)===key(label)) ||
    card.equipment?.some(e=>e.auxiliary && key(e.name)===key(label)) ||
    card.wargearAbilities?.some(a=>key(a.split(/[（(]/)[0])===key(label))
  )
  if (!hits.length && (knownAux || (aliases.auxiliary ?? []).some(s => key(s) === key(name)))) {
    return {indices:[], note:'非攻击装备'}
  }
  return {indices:[], ...(hits.length?{candidates:hits}:{}), note:hits.length ? '匹配到不同武器，请选择' : '未匹配武器档，请核对'}
}

/** 同名异卡只根据互相一致的装备证据或精确模型名判定。不根据点数、顺序猜测。 */
export function identifyVariant(cards,items=[],aliases={}) {
  let possible=cards
  for (const item of items ?? []) {
    if (item.kind==='unknown') continue
    const names = item.kind==='model' ? [item.name] :
      (lookup(aliases.combined,item.name) ?? [[item.name,1]]).map(([name])=>name)
    for (const name of names) {
      const eligible=cards.filter(card=>item.kind==='model'
        ? [card.name,...(card.composition ?? []).map(m=>m.name)].some(s=>key(s)===key(name))
        : resolveWeapon(card,name,aliases).indices.length>0)
      if (eligible.length) possible=possible.filter(c=>eligible.includes(c))
    }
  }
  return possible.length===1 ? possible[0] : null
}

// Some exports join an entire loadout into a single line with Chinese counters.
function partsOf(card,name,aliases){
  const explicit=lookup(aliases.combined,name)
  if(explicit)return explicit
  if(!card||!/\d+\s*[把只具柄门个枚套]/.test(name))return null
  const parts=[]
  for(const chunk of name.split(/(?:、|，|,|和|及|\+|＋|与)\s*(?=\d+\s*[把只具柄门个枚套])/)){
    const match=chunk.trim().match(/^(\d+)\s*[把只具柄门个枚套]\s*(.+)$/)
    if(!match)return null
    const hit=resolveWeapon(card,match[2],aliases)
    if(!hit.indices.length&&hit.note!=='非攻击装备')return null
    parts.push([match[2],Number(match[1])])
  }
  return parts
}
/** 只绑定文本列出的装备。不用默认武器替换未匹配项。 */
export function matchMember(member, faction, cards, aliases={}) {
  const {card, warning} = findCard(member, faction, cards, aliases)
  const warnings = warning ? [warning] : []
  const loadout = []
  for (const item of member.items ?? []) {
    if (item.kind === 'model') continue
    const parts = item.kind === 'gear' && partsOf(card,item.name,aliases)
    for (const [i,[name,n]] of (parts || [[item.name,1]]).entries()) {
      const count = item.count * n
      const entry = {name,count,carrier:item.carrier || '',charge:i === 0 ? (item.points ?? 0) : 0,indices:[]}
      if (item.bin!=null)entry.bin=item.bin
      if (item.kind !== 'gear') entry.note = '模型或装备归属不清'
      else if (count < 1 || count > 100 || !Number.isSafeInteger(count)) entry.note = '装备数量异常'
      else if (!card) entry.note = '待选择单位卡'
      else Object.assign(entry,resolveWeapon(card,name,aliases))
      if (entry.note && entry.note !== '非攻击装备' && card) {
        warnings.push(member.name + ' 的“' + name + '”' + entry.note + '。')
      }
      loadout.push(entry)
    }
  }
  if (!loadout.length && (!card || card.weapons.length)) warnings.push(member.name + ' 无明确配装，请核对。')
  return {cardId:card?.id ?? null, loadout, warnings:[...new Set(warnings)]}
}
