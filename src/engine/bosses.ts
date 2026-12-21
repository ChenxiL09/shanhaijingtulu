import { bossRules } from '../data/bossRules'
import { parts, recipes } from '../data'
import type { BattleState, VisualEvent } from './battleTypes'
import { resolveAttack } from './resolution'
import { intentScale } from './clash'
import { pick } from './rng'

// Captures are per physical slot. A second capture never resets the damage
// already accumulated toward freeing another slot.
export function finishLocks(s: BattleState, damage: number, events: VisualEvent[], interrupted = false) {
  const taotie = s.enemyId === 'taotie'
  const feast = s.campaign && s.turn % 2 === 1
  const previous = s.previousLocks ?? []
  s.previousLocks = []
  s.captive ??= {}
  for (const [i, r] of s.reels.entries()) {
    const slot = r.slots[r.currentIndex]
    if (taotie) {
      for (const captured of r.slots) {
        if (!s.captive[captured.uid]) continue
        s.captive[captured.uid] -= damage
        if (s.captive[captured.uid] <= 0) {
          delete captured.tempDisabledTurns
          delete s.captive[captured.uid]
          events.push({ type: 'seal', text: '归还' })
          s.log.unshift('饕餮吐回' + parts[captured.partId].name)
        }
      }
    }
    r.consecutiveLockTurns = !r.locked ? 0 : previous[i] === slot.uid ? r.consecutiveLockTurns + 1 : 1
    s.previousLocks[i] = r.locked ? slot.uid : ''
    if (!taotie || !r.locked) continue
    if (feast ? interrupted : r.consecutiveLockTurns < bossRules.consecutiveLocks) continue
    // Keep at least one face rollable on each reel, even in a low-damage run.
    if (!r.slots.some((other) => other !== slot && !other.tempDisabledTurns)) continue
    s.captive[slot.uid] = bossRules.releaseDamage
    slot.tempDisabledTurns = 99
    events.push({ type: 'seal', text: '吞槽' })
    s.log.unshift('饕餮吞下' + parts[slot.partId].name)
  }
  const left = Object.values(s.captive)
  s.swallowed = left.length ? Math.min(...left) : 0
}

// Use the same evaluator without player-only modifiers. The first mirror keeps
// the exact five faces on the transition strike. Later turns roll the copied
// slot pools without affecting the player's slots or indexes.
export function shadowIntent(s: BattleState, first: boolean, weak: boolean) {
  const roll = () => {
    const reels = s.shadow.map((r) => ({
      ...r,
      locked: false,
      tempWildThisTurn: false,
      copiedEffectsFrom: undefined,
      currentIndex: first
        ? r.currentIndex
        : pick(
            s,
            r.slots.flatMap((slot, index) => (slot.tempDisabledTurns ? [] : [index])),
          ),
    }))
    const { result: value } = resolveAttack(
      {
        ...s,
        reels,
        path: null,
        bonusMult: 0,
        enemyShield: 0,
        relics: [],
        customSpecies: {},
        spirits: {},
        curse: 0,
      },
      true,
    )
    return { reels, value }
  }
  let outcome = roll()
  if (s.stage === 3) {
    const alternative = roll()
    if (alternative.value.damage > outcome.value.damage) outcome = alternative
  }
  s.shadow = outcome.reels
  const factor = intentScale(s, weak)
  const remembered = (s.memorized ?? []).map((id) => recipes[id]?.name).filter(Boolean)
  s.intent = {
    name: s.stage === 3 ? '双镜' : '暗影',
    attack: Math.round(outcome.value.damage * factor),
    shield: outcome.value.shield,
    description:
      outcome.value.formation.name +
      ' · ' +
      (s.stage === 3 ? '双镜取强' : '镜映造化') +
      (remembered.length ? ' · 记 ' + remembered.join('、') : ''),
  }
}
