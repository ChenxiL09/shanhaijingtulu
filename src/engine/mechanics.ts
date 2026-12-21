import { hasEnchant } from '../data/equipment'
import type { ElementType, ReelState } from '../types/game'
import type { BattleState, Formation, VisualEvent } from './battleTypes'
import { available, currentPart, cycle, valid, hasElement, hasGenus } from './evaluator'

export const emptyBank = () => ({ storedMult: 0, storedShieldBonus: 0, elementChain: [] as ElementType[] })
export const following = (e?: ElementType) => cycle[(cycle.findIndex((x) => x === e) + 1) % 5]
export function dominant(s: BattleState, f: Formation): ElementType | undefined {
  const trio = s.reels.slice(0, 3)
  const pure = cycle.find((x) => f.pure?.includes(x))
  if (pure) return pure
  if (f.kind === 'cycle') {
    const i = cycle.findIndex((_, n) => trio.every((r, j) => hasElement(r, cycle[(n + j) % 5])))
    if (i >= 0) return cycle[(i + 2) % 5]
  }
  const power = (r: ReelState) => currentPart(r).baseAttack + r.slots[r.currentIndex].permAttackBonus
  const face = trio
    .filter((r) => valid(r) && currentPart(r).element !== 'wild')
    .sort((a, b) => power(b) - power(a))[0]
  if (face) return currentPart(face).element
}
// Continuous values split evenly. Indivisible triggers alternate sides, so
// inspecting a recipe or replaying a card can never roll a second chance.
export function relay(s: BattleState, r: ReelState, id: string, whole = false) {
  const hub = s.reels[1]
  return (
    s.relics.includes('hub') &&
    !!hub?.locked &&
    valid(hub) &&
    available(r) &&
    (r === s.reels[0] || r === s.reels[2]) &&
    hasEnchant(hub.slots[hub.currentIndex], id) &&
    (!whole || r === s.reels[s.turn % 2 ? 0 : 2])
  )
}
export const isJunk = (r: ReelState) => available(r) && currentPart(r).tier === 'junk'
export function planFlow(s: BattleState, f: Formation, shadow: boolean) {
  const [head, body, tail] = s.reels
  const bank = s.crossTurn ?? emptyBank()
  const element = shadow ? undefined : dominant(s, f)
  const prev = bank.elementChain
  const chain = element ? [...(prev.length && following(prev.at(-1)) === element ? prev : []), element] : []
  const storm =
    chain.length === 5
      ? Math.min(s.enemyId === 'chaos' ? 1200 : Infinity, Math.max(180, Math.floor(s.enemyMaxHp / 4)))
      : 0
  const eat =
    !shadow &&
    valid(head) &&
    currentPart(head).id === 'carrion' &&
    isJunk(body) &&
    body.slots.some((x, i) => i !== body.currentIndex && !x.tempDisabledTurns)
  const weaken =
    !shadow && valid(tail) && currentPart(tail).id === 'scorpion' ? 10 * s.reels.filter(isJunk).length : 0
  const fuel = s.reels.reduce(
    (sum, r) => sum + 5 * r.slots.filter((x) => x.partId === 'rock' || x.partId === 'rot').length,
    0,
  )
  const gears =
    !shadow &&
    s.relics.includes('gears') &&
    valid(head) &&
    valid(tail) &&
    (cycle.some((e) => hasElement(head, e) && hasElement(tail, e)) ||
      ['beast', 'scale', 'deity', 'bird', 'eldritch'].some(
        (g) =>
          hasGenus(head, g as ReturnType<typeof currentPart>['genus']) &&
          hasGenus(tail, g as ReturnType<typeof currentPart>['genus']),
      ))
  const hold = !shadow && !!s.spell.hold
  const bonus = shadow
    ? 0
    : (hold ? 0 : bank.storedMult) + (eat ? 1.2 : 0) + (s.overloadMult ?? 0) + (s.millMult ?? 0)
  return { element, chain, storm, eat, weaken, fuel, gears, hold, bonus: +bonus.toFixed(6), stored: 0 }
}
export type Flow = ReturnType<typeof planFlow>
export function commitFlow(s: BattleState, flow: Flow, events: VisualEvent[]) {
  s.lastElement = flow.element
  s.crossTurn = {
    elementChain: flow.storm ? [] : flow.chain,
    storedMult: flow.stored,
    storedShieldBonus: s.spell.reserveShield ?? 0,
  }
  if (flow.eat) {
    const [head, body] = s.reels
    head.slots[head.currentIndex].permAttackBonus += 6
    body.slots.splice(body.currentIndex, 1)
    body.currentIndex = body.slots.findIndex((x) => !x.tempDisabledTurns)
    events.push({ type: 'seal', text: '饕口吞污 +6' })
  }
  if (flow.chain.length === 3) events.push({ type: 'seal', text: '三德 · 气转各一' })
  if (flow.hold) events.push({ type: 'seal', text: '封气 +' + flow.stored })
}
