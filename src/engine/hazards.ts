import { enemies } from '../data'
import type { BattleState, VisualEvent } from './battleTypes'
import { pick, randInt, shuffle } from './rng'
import { available } from './evaluator'

export type Hazard = 'blot' | 'chain' | 'theft'
export const hazardNames = { blot: '泼墨糊牌', chain: '铁索连轴', theft: '借运对赌' }
export function assignHazard(b: BattleState, act = 0) {
  if ((!b.campaign && !b.tower) || enemies[b.enemyId].rank === 'normal' || b.rival) return
  const rng = { seed: b.seed ^ 0x391d2 }
  const pool: Hazard[] = []
  if (b.trial >= 5) pool.push('blot')
  if (b.trial >= 8) pool.push('chain')
  if (b.trial >= 11) pool.push('theft')
  if (!pool.length && (act === 2 || act === 3) && randInt(rng, 4) === 0) pool.push('blot', 'chain', 'theft')
  if (pool.length) {
    // The fox already controls a reel through charm. Do not chain its neighbour twice.
    b.hazard = pick(rng, b.enemyId === 'fox' ? pool.filter((x) => x !== 'chain') : pool)
    b.log.unshift('机匣劫 · ' + hazardNames[b.hazard])
  }
}
export function partner(b: BattleState, index: number) {
  const c = b.chain
  return c && c.until >= b.turn && c.pair.includes(index) ? c.pair.find((i) => i !== index) : undefined
}
export function syncChain(b: BattleState, i: number, events: VisualEvent[]) {
  const other = partner(b, i)
  if (other == null || !available(b.reels[other])) return
  const locked = b.reels[i].locked
  if (b.reels[other].locked === locked) return
  if (!locked && b.pins.includes(other)) {
    b.pins = b.pins.filter((x) => x !== other)
    b.freeLocks++
  }
  b.reels[other].locked = locked
  events.push({ type: 'lock', reel: other, locked })
}
export function obscure(b: BattleState, i: number) {
  if (b.blot) b.blot = b.blot.filter((n) => n !== i).map((n) => (n > i ? n - 1 : n))
}
export function disrupt(b: BattleState, remaining: number, events: VisualEvent[]) {
  delete b.blot
  if (b.chain && b.turn > b.chain.until) delete b.chain
  if (b.chain) {
    const pair = b.chain.pair
    const fixed = pair.find((i) => b.reels[i].locked)
    if (pair.some((i) => !available(b.reels[i]))) delete b.chain
    else if (fixed !== undefined) {
      if (b.reels.some((r, i) => !pair.includes(i) && available(r) && !r.locked)) syncChain(b, fixed, events)
      else b.reels[fixed].locked = false
    }
  }
  const rng = { seed: b.seed ^ Math.imul(0xb1a124, b.turn) }
  switch (b.hazard) {
    case 'blot':
      b.blot = shuffle(
        rng,
        b.hand.map((_, i) => i),
      ).slice(0, 2)
      break
    case 'chain': {
      if (b.chain || b.turn % 3 !== 2) return
      const pairs = b.reels.flatMap((r, i) =>
        i > 0 && available(b.reels[i - 1]) && available(r) && !r.locked && !b.reels[i - 1].locked ? [i] : [],
      )
      if (!pairs.length) return
      const right = pick(rng, pairs)
      b.chain = { pair: [right - 1, right], until: b.turn + 1 }
      break
    }
    case 'theft': {
      if (!remaining) return
      const extra = randInt(rng, 2) === 0
      if (extra) b.intent.attack += remaining * 12
      else b.enemyShield += remaining * 20
      const text = extra ? '借运 · 攻 +' + remaining * 12 : '借运 · 盾 +' + remaining * 20
      b.log.unshift(text)
      events.push({ type: 'seal', text })
      return
    }
    default:
      return
  }
  events.push({ type: 'seal', text: hazardNames[b.hazard] })
}
