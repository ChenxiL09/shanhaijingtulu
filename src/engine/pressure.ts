import { bossRules } from '../data/bossRules'
import { axisNames, enemies, machines } from '../data'
import { campaignRules as rules, highlandEnemies } from '../data/duels'
import type { BattleState, FormationKind } from './battleTypes'
import { currentPart, valid } from './evaluator'

type Strike = { damage: number; kind: FormationKind; evil: boolean; lawMet: boolean; counters: number }

// The wave starts at the head, then follows Gonggong's reversed order.
export const tideIndex = (turn: number) => (4 - (turn % 3)) % 3

// A light attack against an unsolved boss still makes progress. A player
// can race the counterattack or solve the terrain for a full-strength hit.
export function mirrored(s: BattleState, i: number) {
  const mirror = s.shadow[i],
    r = s.reels[i]
  return !!mirror && !!r && valid(r) && currentPart(r).id === currentPart(mirror).id
}
export const anchored = (s: BattleState) => s.reels.slice(0, 3).some((r, i) => r.locked && mirrored(s, i))
// The two mirror beats alternate. Named creations travel outside the clock.
export const offBeat = (s: BattleState, kind?: FormationKind) =>
  !!s.campaign &&
  s.enemyId === 'chaos' &&
  s.stage > 1 &&
  kind !== 'custom' &&
  (s.turn % 2 === 1 ? s.energy < 1 : s.spinsLeft > 0)
export function pressureFactor(s: BattleState, lawMet: boolean, interrupted: boolean, kind?: FormationKind) {
  if (!s.campaign) return 1
  if (s.enemyId === 'chaos' && s.stage > 1 && !interrupted && !anchored(s)) return 0.2
  if (s.enemyId === 'yulu' && s.turn === 1 && !s.spinsLeft && !s.spell.freeSpin && kind !== 'cycle')
    return 0.5
  if (s.enemyId === 'luwu' && !lawMet && s.energy < 2) return rules.bossGuard
  if (s.enemyId === 'gonggong' && !s.reels[tideIndex(s.turn)].locked && !interrupted) return rules.bossGuard
  return 1
}

// Keep early encounters and the two-spin fox machine intact. Spend one
// base spin, leaving the bonuses from items and banked cards untouched.
export function pressureTurn(s: BattleState) {
  if (!s.campaign || ['xingxing', 'lushu', 'gudiao', 'yulu'].includes(s.enemyId)) return
  if (machines[s.machineId].spins > 2) s.spinsLeft = Math.max(1, s.spinsLeft - 1)
  // The opening elite mist and this terrain cannot reduce energy twice.
  const mist = enemies[s.enemyId].rank === 'elite' && s.turn === 1
  if (!mist && (highlandEnemies.has(s.enemyId) || s.enemyId === 'chaos')) s.energy = Math.max(0, s.energy - 1)
}

// Compute the next fee separately from discounted cards. The extra energy
// vanishes at turn end, including on cards retained through 藏锋.
export const taxed = (s: BattleState) => !!s.campaign && enemies[s.enemyId].rank !== 'normal'
export const taxRate = 1
export const cardSurcharge = (s: BattleState) =>
  taxed(s) && s.machineId !== 'fox' && (s.spell.casts ?? 0) >= 3 ? taxRate : 0
export const lawGuard = (s: BattleState) =>
  s.campaign && s.enemyId === 'luwu' && (s.spell.casts ?? 0) >= 2 ? bossRules.lawGuard : 0

export const sealCost = (s: BattleState, counters: number) =>
  s.sigil && s.turn === 1 && !s.spinsLeft && !s.spell.freeSpin && counters < 2 ? 8 : 0
export function pressure(s: BattleState, strike?: Strike) {
  const field = (hint: string, recoil = 0, volleys = 0, volleyDamage: number = rules.followUp) => ({
    hint,
    recoil: recoil + sealCost(s, strike?.counters ?? 0),
    volleys,
    volleyDamage,
  })
  if (s.rival) return field(s.intent.description)
  if (s.enemyId === 'qitu') {
    const volleys = s.turn % 3 === 0 ? 3 : 2
    return field(`三鸣 · 追击${volleys}次各${rules.followUp}，锁翼少一击，双克全断`, 0, volleys)
  }
  if (s.enemyId === 'zhujian')
    return field(s.turn % 2 ? '震钉 · 锁两轴及以上，下回少一钉，双克可阻' : '衔尾 · 本回可以多锁')
  if (s.enemyId === 'fei') return field(`疫气 · 用${s.turn % 2 ? '水' : '木'}克制，免躯轴混入腐骨`)
  if (!s.campaign) return field('')
  const { enemyId, turn, reels, energy, stage } = s
  const pin = (i: number) => reels[i].locked && valid(reels[i])
  const locks = reels.filter((r) => r.locked).length
  const rolls = s.spell.respins
  const interrupted = (strike?.counters ?? 0) >= 2
  switch (enemyId) {
    case 'yulu':
      return field(turn === 1 ? '雨幕 · 首回留1转或相生，否则伤害减半' : '雨过 · 雨幕已散')
    case 'cangfeng':
      return turn % 2
        ? field(
            '收翼 · 留1转或成真灵，否则反震12',
            s.spinsLeft || s.spell.freeSpin || strike?.kind === 'spirit' || strike?.kind === 'custom'
              ? 0
              : 12,
          )
        : field('展翼 · 至少重转一次，否则追击两次', 0, rolls ? 0 : 2)
    case 'gudiao':
      return field('毒泽 · 每回合第二次起，每次重转失4气运', Math.max(0, rolls - 1) * 4)
    case 'gudiaoElite':
      return field('骨沼 · 锁躯或双克避毒，否则失8气运', pin(1) || interrupted ? 0 : 8)
    case 'fox':
      return field('狐火 · 锁魅惑目标或双克，否则失8气运', pin((turn + 1) % 3) || interrupted ? 0 : 8)
    case 'xingtian':
      return stage === 1
        ? field('干戚 · 半血换式，未锁躯出击失7气运', pin(1) ? 0 : 7)
        : field('裂地 · 留2灵气或双克，否则失15气运', energy >= 2 || interrupted ? 0 : 15)
    case 'qiongqi': {
      const reflected =
        !strike || strike.evil || strike.kind === 'mixed'
          ? 0
          : Math.min(rules.maxReflection, Math.ceil(strike.damage * rules.reflection))
      return field(
        `惩善 · 反伤${rules.reflection * 100}%至多${rules.maxReflection}，杂交或真诡异可免`,
        reflected,
      )
    }
    case 'baihu':
      return field(
        `伏击 · 追击${rules.followUp}，每重转多一击至多${rules.maxFollowUps}击，锁首免`,
        0,
        pin(0) ? 0 : Math.min(rolls + 1, rules.maxFollowUps),
      )
    case 'zheng':
      return field('五尾 · 用尽灵气追击一次，伤害9，锁翼可截', 0, energy ? 0 : 1, 9)
    case 'dijiang':
      return field('迷舞 · 每锁一轴失7气运', locks * 7)
    case 'taotie':
      if (turn % 2 === 1) return field('饥宴 · 立即吞下已锁槽，双克可免')
      return field('裂地 · 至少锁一轴，否则失12气运', locks ? 0 : 12)
    case 'luwu':
      return field('违令失14伤减半，留2气免罚 · 第三张起敌盾+18', strike?.lawMet || energy >= 2 ? 0 : 14)
    case 'xuanwu':
      return field('玄甲 · 抵六成普通伤害，锁首或克敌可破')
    case 'zhuyan':
      return field('山火 · 每重转或耗尽灵气失6气运，锁尾可免', pin(2) ? 0 : (rolls + Number(!energy)) * 6)
    case 'xiangliu': {
      const waves = Math.max(0, rules.maxFollowUps - (strike?.counters ?? 0))
      return field(`九首 · 追击${rules.maxFollowUps}次各${rules.followUp}，每有一克少一击`, 0, waves)
    }
    case 'gonggong': {
      const axis = axisNames[reels[tideIndex(turn)].axis]
      return field('逆流 · 封' + axis + '并减伤五成，锁' + axis + '或双克可破')
    }
    case 'zhuyin':
      return (s.phase === 'initial' ? !s.daylight : s.daylight)
        ? field('灼昼 · 需余1转与1灵气，否则失18气运', s.spinsLeft && energy ? 0 : 18)
        : field('霜夜 · 每锁一轴失9气运', locks * 9)
    case 'chaos': {
      if (stage === 1) return field('闭窍 · 克敌且留1灵气，否则失16气运', energy && strike?.counters ? 0 : 16)
      const copies = reels.slice(0, 3).filter((_, i) => mirrored(s, i))
      const repeated = reels.slice(0, 3).some((r, i) => r.locked && s.previousLocks?.[i] && mirrored(s, i))
      // An anchor still breaks the reflection. Change axes or double-counter
      // to avoid charging the same mirror twice in a row.
      const echo = repeated && !interrupted ? 18 : 0
      return field(
        (turn % 2 === 1 ? '阳镜 · 留1气' : '阴镜 · 用尽转数') + '，失拍伤×0.2 · 锁同形或双克破镜',
        copies.length * 10 + echo,
      )
    }
    default:
      return field('')
  }
}

export function pressureHint(s: BattleState): string {
  return pressure(s).hint
}
