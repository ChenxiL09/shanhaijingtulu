import { axisNames, elementNames, enemies } from '../data'
import { campaignRules, conquers, patterns, tactics, weakness, wardedEnemies } from '../data/duels'
import type { BattleState, Preview } from './battleTypes'
import { currentPart, valid, hasElement, evaluateFormation } from './evaluator'

export function intentIndex(id: string, turn: number, stage: number) {
  if (id === 'xingtian') return stage === 2 ? 3 : [0, 1, 0, 2][(turn - 1) % 4]
  return (turn - 1) % enemies[id].intents.length
}

export function elementAt(s: BattleState, turn = s.turn, stage = s.stage) {
  return patterns[s.enemyId].elements[intentIndex(s.enemyId, turn, stage)]
}

// A fox targets one announced reel. Pinning that reel cancels the move
// entirely, so the preview never needs to leak any future random draw.
export function foxMove(s: BattleState) {
  const reel = (s.turn + 1) % 3
  const r = s.reels[reel]
  const direction = s.turn % 2 ? 1 : -1
  const slot = (r.currentIndex + direction + r.slots.length) % r.slots.length
  return { reel, slot, direction, prevented: r.locked || !r.unlocked || !!r.brokenTurns }
}

export function matchup(s: BattleState, kind = evaluateFormation(s).kind) {
  const element = elementAt(s)
  const weakTo = weakness[element],
    strongAgainst = conquers[element]
  const advantage: number[] = [],
    disadvantage: number[] = []
  s.reels.slice(0, 3).forEach((r, i) => {
    if (!valid(r)) return
    if (hasElement(r, weakTo)) advantage.push(i)
    else if (hasElement(r, strongAgainst)) disadvantage.push(i)
  })
  // A borrowed affinity can complete a natural counter but cannot supply both halves.
  const borrowed = advantage.filter((i) => currentPart(s.reels[i]).element !== weakTo)
  const masked = !!s.campaign && borrowed.length > 1
  if (masked) for (const i of borrowed.slice(1)) advantage.splice(advantage.indexOf(i), 1)
  const heavy = !!patterns[s.enemyId].strong?.includes(intentIndex(s.enemyId, s.turn, s.stage))
  const headGuard = s.reels[0].locked && valid(s.reels[0])
  const bodyGuard = s.reels[1].locked && valid(s.reels[1])
  const tailGuard = s.reels[2].locked && valid(s.reels[2])
  const shieldCap = s.enemyId === 'xingxing' || bodyGuard ? null : tactics.shieldCap
  const carapace = s.campaign && s.enemyId === 'xuanwu'
  const guarded =
    !headGuard &&
    !advantage.length &&
    (carapace || (!heavy && enemies[s.enemyId].rank !== 'normal' && kind !== 'spirit' && kind !== 'custom'))
  const factor = advantage.length ? tactics.counter : guarded ? tactics.guard : 1
  const interrupted = advantage.length >= tactics.interrupt
  const spareRoll = s.spinsLeft > 0 || s.spell.freeSpin
  // Gonggong forces a reversal. Zhuyin's day can never deal the finishing
  // blow on turn one. A night counter trades burst damage for a way through.
  const gate = s.campaign && (s.enemyId === 'gonggong' || (s.enemyId === 'zhuyin' && s.daylight))
  // Taotie sees a borrowed counter and eats the lock. Xiangliu leaves
  // another head above the water unless a real counter is held back.
  const natural = interrupted && !borrowed.length
  const open = gate
    ? false
    : carapace
      ? kind === 'cycle' || (headGuard && spareRoll)
      : s.campaign && s.enemyId === 'taotie'
        ? natural && !s.reels.some((r) => r.locked)
        : s.campaign && s.enemyId === 'xiangliu'
          ? natural && spareRoll
          : interrupted
  const ward =
    s.turn === 1 && wardedEnemies.has(s.enemyId) && !open ? Math.floor(s.enemyMaxHp * tactics.firstWard) : 0
  return {
    element,
    weakTo,
    strongAgainst,
    advantage,
    masked,
    disadvantage,
    heavy,
    factor,
    guarded,
    interrupted,
    ward,
    shieldCap,
    headGuard,
    bodyGuard,
    tailGuard,
  }
}

export type Matchup = ReturnType<typeof matchup>
export interface Clash extends Matchup {
  recoil: number
  volleys: number
  hits: { name: string; damage: number; blocked: number }[]
  pierce: number
  incoming: number
  blocked: number
  loss: number
  hpAfter: number
  lethal: boolean
  hint: string
  next: string
  warning: string
}

function warning(s: BattleState, m: Matchup, transition: boolean) {
  const id = s.enemyId
  if (s.campaign && id === 'luwu')
    return (s.law === 'cycle' ? '律令 · 五行相生' : '律令 · 护盾达到 60') + (m.ward ? ' · 违令保半血' : '')
  if (m.ward) {
    if (s.campaign && id === 'taotie') return '首回护心 · 不锁轴且天然双克可破'
    if (s.campaign && id === 'xiangliu') return '首回护心 · 留转且天然双克可破'
    if (s.campaign && id === 'gonggong') return '首击止于半血 · 次回逆序'
    if (s.campaign && id === 'zhuyin' && s.daylight) return '白昼无盾 · 首回半血，入夜双克可破'
    if (s.campaign && id === 'xuanwu') return '护心保半血 · 留转锁首或相生可破'
    const notice =
      id === 'luwu'
        ? s.law === 'cycle'
          ? '律令相生'
          : '律令六十盾'
        : id === 'zhuyin'
          ? s.daylight
            ? '白昼无盾'
            : '黑夜双盾'
          : '首回护心'
    return notice + ' · 半血保护，双克可破'
  }
  if (evaluateFormation(s).recipeId === 'baize') return '白泽 · 免扰破招'
  if (id === 'fox') {
    const { reel, prevented, direction } = foxMove(s)
    const axis = axisNames[s.reels[reel].axis]
    return prevented
      ? axis + '轴已锁 · 免魅惑'
      : '魅惑拨' + axis + (direction > 0 ? '＋1' : '−1') + ' · 锁轴免扰'
  }
  if (id === 'xingtian' && transition) return '半血披甲 · 下招重击'
  if (id === 'xingtian' && s.reels[0].brokenTurns) return '断首 · 躯干攻防翻倍'
  if (id === 'xingtian' && s.stage === 1 && s.turn % 4 === 0) return '断首将至 · 双克可阻'
  if (
    id === 'taotie' &&
    !(s.campaign && s.turn % 2 === 1) &&
    s.reels.some((r, i) => r.locked && r.slots[r.currentIndex].uid === s.previousLocks?.[i])
  )
    return '再锁同槽将被吞噬'
  if (id.startsWith('gudiao') && s.turn % 2 === 0) return '腐骨入躯 · 双克可阻'
  if (id === 'gonggong' && s.turn === 1) return '下一回合逆序结算'
  if (id === 'dijiang' && !s.reels[0].blinded) return '下一回合盲转'
  if (id === 'zhuyin') return s.daylight ? '白昼无盾 · 重转入夜' : '黑夜双盾 · 重转入昼'
  if (id === 'chaos' && s.stage > 1) return s.intent.description
  if (id === 'luwu') return s.law === 'cycle' ? '律令 · 五行相生' : '律令 · 护盾达到 60'
  return m.heavy ? '重招 · 双克可阻' : ''
}

export function reviveHp(s: BattleState) {
  return Math.round(s.maxHp * 0.3)
}

function piercing(s: BattleState, m: Matchup) {
  if (m.tailGuard || m.advantage.length) return 0
  if (s.campaign && m.heavy && wardedEnemies.has(s.enemyId))
    return m.disadvantage.length ? campaignRules.exposedHeavyPierce : campaignRules.neutralHeavyPierce
  if (m.disadvantage.length) return m.heavy ? tactics.exposedHeavy : tactics.exposed
  return m.heavy ? tactics.heavyPierce : 0
}

function hintFor(m: Matchup, pierce: number) {
  const weakness = elementNames[m.weakTo]
  const relation = weakness + '克' + elementNames[m.element]
  if (m.guarded) return '护体 ×' + m.factor + ' · 用' + weakness + '破'
  if (m.masked && !m.interrupted) return '百搭合计一克 · 再配' + weakness + '破招'
  if (m.interrupted) return '双克 · 打断反击'
  if (m.advantage.length) return relation + ' · 伤害 ×' + m.factor
  if (!pierce) return '用' + relation + ' · 双克打断'
  if (m.disadvantage.length)
    return elementNames[m.element] + '克' + elementNames[m.strongAgainst] + ' · 穿盾 ' + pierce
  return '重击穿盾 ' + pierce + ' · 用' + weakness + '破'
}

export function project(
  s: BattleState,
  m: Matchup,
  p: Omit<Preview, 'clash'>,
  weak: boolean,
  floor: number,
  terrain: { recoil: number; volleys: number },
): Clash {
  const enemyDead = p.hpDamage >= s.enemyHp
  const hp = Math.min(s.maxHp, s.hp + p.healing - p.selfDamage)
  const revival = !s.revived && s.relics.includes('stone')
  const revived = reviveHp(s)
  const skip = enemyDead || p.stunned || (hp <= 0 && !revival)
  const volleys = skip ? 0 : terrain.volleys
  const hits: Clash['hits'] = []
  let incoming = 0,
    blocked = 0,
    pierce = 0
  const rate = piercing(s, m)
  // Divide a single rounded piercing budget over the combo. A shield used
  // on the opener cannot block later hits again.
  for (let i = 0; i <= volleys; i++) {
    const power = i ? campaignRules.followUp : skip ? 0 : s.intent.attack
    incoming += power
    const through = Math.ceil(incoming * rate) - pierce
    const absorbed = Math.min(p.shield - blocked, power - through)
    pierce += through
    blocked += absorbed
    hits.push({ name: i ? '追击' : s.intent.name, damage: power - absorbed, blocked: absorbed })
  }
  const loss = incoming - blocked
  const remaining = (hp <= 0 && revival ? revived : hp) - loss
  const hpAfter = remaining <= 0 && revival && hp > 0 ? revived : Math.max(0, remaining)
  const transition = s.enemyId === 'xingtian' && s.stage === 1 && s.enemyHp - p.hpDamage <= s.enemyMaxHp / 2
  const stage = transition ? 2 : s.stage
  const e = enemies[s.enemyId]
  const nextIntent = e.intents[intentIndex(s.enemyId, s.turn + 1, stage)]
  const nextAttack = Math.round(nextIntent.damage * intentScale(s, weak))
  const uncertain = s.enemyId === 'chaos' && (s.stage > 1 || s.enemyHp - p.hpDamage <= floor)
  const next = enemyDead
    ? ''
    : uncertain
      ? '暗影造化轮'
      : elementNames[elementAt(s, s.turn + 1, stage)] + ' · ' + nextIntent.name + ' ' + nextAttack
  return {
    ...m,
    recoil: terrain.recoil,
    volleys,
    hits,
    incoming,
    pierce,
    blocked,
    loss,
    hpAfter,
    lethal: hpAfter === 0,
    hint: hintFor(m, pierce),
    next,
    warning: enemyDead && s.phase === 'modify' ? '' : warning(s, m, transition && s.phase === 'modify'),
  }
}

export function intentScale(s: BattleState, weak: boolean) {
  return (
    (s.trial >= 1 ? 1.1 : 1) *
    (s.trial >= 9 && enemies[s.enemyId].rank !== 'normal' ? 1.2 : 1) *
    (weak ? 0.5 : 1)
  )
}
