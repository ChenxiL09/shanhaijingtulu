import { towerRules } from '../data/tower'
import { baseCardId, parts } from '../data'
import {
  challenges,
  feats,
  objectiveText,
  type Objective,
  type Bonus,
  type Challenge,
} from '../data/challenges'
import type { BattleState, VisualEvent } from './battleTypes'
import { createBattle, startReel } from './combatReducer'
import { evolutionGoal } from './progression'
import type { JourneyState } from './journey'

type Stat = Objective | Bonus
export type Metrics = Partial<Record<Stat, number>>

export function trialBattle(c: Challenge) {
  const reels = c.reels.map((ids) => startReel(parts[ids[0]].axis, ids))
  const battle = createBattle({
    seed: c.seed,
    enemyId: c.enemyId,
    machineId: c.machineId,
    deck: c.deck,
    reels,
    relics: c.relics,
    maxHp: c.vitality,
  })
  battle.enemyMaxHp = battle.enemyHp = c.hp
  battle.enemyShield = c.shield
  for (const r of battle.reels)
    for (const slot of r.slots) {
      if (c.doubled.includes(slot.partId)) slot.enchant = 'crimson_gold'
      if (c.primed.includes(slot.partId))
        for (const branch of parts[slot.partId].evolutions ?? [])
          slot.evolutionProgress[branch.targetPartId] = evolutionGoal(battle, branch) - 1
    }
  return battle
}

const specialCards: Record<string, Objective> = {
  triple: 'relic',
  blood: 'bleed',
  remake: 'discard',
  repair: 'repair',
  lock: 'trapped',
}
const kinds = ['mixed', 'pair', 'cycle', 'pure', 'seal', 'custom'] as const

// Only committed visual events count. Hover previews, undoable selections,
// and settlement animations must never award a goal twice.
export function track(b: BattleState, metrics: Metrics, events: VisualEvent[], outer = false): Metrics {
  const m = { ...metrics, hp: b.hp }
  const inc = (key: Stat, v = 1) => (m[key] = (m[key] ?? 0) + v)
  const high = (key: Stat, v: number) => (m[key] = Math.max(m[key] ?? 0, v))
  // Only the leading event represents the player's decision. An almanac
  // locks and spins, but is still one play. Unpinning is a decision too.
  const command = events[0]?.type
  if (outer && (command === 'card' || command === 'lock' || (command === 'spin' && b.spell.respins > 0)))
    inc('changes')
  for (const e of events) {
    if (e.type === 'card') {
      inc('cards')
      const objective = specialCards[baseCardId(e.cardId)]
      if (objective) inc(objective)
    }
    if (e.type === 'spin') {
      inc('spins')
      if (e.reels.length <= b.reels.filter((r) => r.brokenTurns === 0 && r.unlocked).length - 2)
        inc('doubleLock')
    }
    if (e.type === 'evolve') inc('evolve')
    if (e.type !== 'strike') continue
    inc('strike')
    inc('turns')
    const p = e.result
    const f = p.formation
    inc('locks', Number(p.clash.headGuard) + Number(p.clash.bodyGuard) + Number(p.clash.tailGuard))
    high('damage', p.damage)
    high('guard', p.shield)
    high('devour', p.devoured)
    high('mult', p.mult)
    if (p.clash.advantage.length) inc('counter')
    if (p.clash.interrupted) inc('break')
    if (b.enemyId === 'luwu' && p.lawMet) inc('stun')
    if (b.enemyId === 'dijiang' && (m.turns ?? 0) % 2 === 0 && p.clash.advantage.length) inc('unseen')
    if (b.enemyId === 'gonggong' && (m.turns ?? 0) >= 2) inc('reverse')
    if (b.enemyId === 'zhuyin') inc(b.daylight ? 'day' : 'night')
    if (f.kind === 'spirit') {
      inc('seal')
      if (f.recipeId && Object.hasOwn(objectiveText, f.recipeId)) inc(f.recipeId as Objective)
    } else inc(f.kind)
    m.variety = kinds.filter((k) => m[k]).length
  }
  return m
}

export function earned(c: Challenge, m: Metrics) {
  const value = m[c.bonus] ?? 0
  return [
    (m[c.objective] ?? 0) >= c.target,
    (m.turns ?? 0) <= c.par,
    ['cards', 'spins', 'changes'].includes(c.bonus) ? value <= c.amount : value >= c.amount,
  ]
}

export function settleChallenge(j: JourneyState): JourneyState {
  const c = challenges[j.level - 1],
    b = j.battle
  const exhausted = (j.metrics.turns ?? 0) >= c.limit
  if (!exhausted && b.phase !== 'lost' && b.phase !== 'won') return j
  const flags = earned(c, j.metrics)
  const won = b.phase === 'won' && flags[0]
  const notice =
    b.phase === 'lost'
      ? '气运耗尽'
      : b.phase === 'won'
        ? won
          ? '试炼达成'
          : '降伏过早，尚未达成目标'
        : '超过限定回合'
  return {
    ...j,
    scene: 'ending',
    battle: won ? b : { ...b, phase: 'lost' },
    wins: won ? 1 : 0,
    stars: won ? flags.filter(Boolean).length : 0,
    notice,
  }
}

export function featEarned(j: JourneyState) {
  const feat = feats[j.battle.enemyId]
  return j.mode === 'campaign' && !!feat && (j.metrics[feat.objective] ?? 0) >= feat.target
}

export function challengeGoal(j: JourneyState): string {
  if (j.mode === 'campaign') {
    const f = feats[j.battle.enemyId]
    if (!f) return ''
    const count = Math.min(f.target, j.metrics[f.objective] ?? 0)
    return '战功 · ' + objectiveText[f.objective] + ' ' + count + '/' + f.target
  }
  if (j.mode === 'tower') {
    const milestone = Math.ceil(j.floor / towerRules.period) * towerRules.period
    const prize =
      milestone === 4 ? '展开翼轴' : milestone === 8 ? '展开天象' : milestone <= 16 ? '斩获法宝' : '战胜混沌'
    return '第 ' + j.floor + ' 层 · ' + milestone + ' 层' + prize
  }
  const c = challenges[j.level - 1]
  if (j.mode !== 'challenge' || !c) return ''
  const count = j.metrics[c.objective] ?? 0
  const label =
    c.objective === 'strike'
      ? '击败敌人'
      : objectiveText[c.objective] + ' ' + Math.min(count, c.target) + '/' + c.target
  if (c.bonus === 'changes')
    return label + ' · 改命 ' + (j.metrics.changes ?? 0) + '/' + c.amount + ' · 限' + c.limit + '回合'
  return label + ' · 限 ' + c.limit + ' 回合'
}
