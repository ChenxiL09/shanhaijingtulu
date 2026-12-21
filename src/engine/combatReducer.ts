import { disrupt, syncChain } from './hazards'
import { commitFlow, emptyBank, relay } from './mechanics'
import { valid } from './evaluator'
import { reapStrike, saveHand } from './roots'
import { finishLocks, shadowIntent } from './bosses'
import { reviveHp } from './clash'
import { tideIndex } from './pressure'
import { axisNames, recipes } from '../data'
import type { BattleAction, BattleState, VisualEvent } from './battleTypes'
import { canSpin, charm, playCard, spin, toggleLock } from './controls'
import { recordStrike, speciesNameLimit, offeredTalents, talents } from './progression'
import { spinHighlights } from './highlights'
import { resolveAttack, phaseFloor, preview } from './resolution'
import { beginTurn, clearReels, makeSlot } from './setup'

export { createBattle, nextBattle, startReel } from './setup'
export { canSpin, cardCost } from './controls'
export { preview, resolveAttack } from './resolution'
export type { BattleAction, BattleState, BattleConfig, VisualEvent, Preview } from './battleTypes'

function survive(s: BattleState, events: VisualEvent[]) {
  if (s.hp > 0) return true
  if (s.relics.includes('stone') && !s.revived) {
    s.revived = true
    if (s.campaign) {
      s.relics.splice(s.relics.indexOf('stone'), 1)
      s.log.unshift('女娲补天石碎裂，护住一命')
    }
    s.freeLocks += s.pins.length
    s.pins = []
    for (const r of s.reels) r.locked = false
    events.push({ type: 'revive' })
    spin(s, events, true)
    // Finish the rescue at the advertised HP, even if its free spin landed
    // on a cursed bone. A preview must not have to inspect a future roll.
    s.hp = reviveHp(s)
    if (s.hp > 0) return true
  }
  s.hp = 0
  s.phase = 'lost'
  s.pendingSpecies = null
  delete s.pendingTalents
  events.push({ type: 'lost' })
  return false
}

function attack(s: BattleState, events: VisualEvent[]) {
  if (s.enemyId === 'fox') {
    charm(s, events)
    if (!survive(s, events)) return
  }
  const { result, next, curse } = resolveAttack(s)
  const { formation, hpDamage, shield, enemyShieldAfter, healing, selfDamage, devoured } = result
  s.next = next
  reapStrike(s, result)
  s.curse = curse
  if (
    s.enemyId === 'chaos' &&
    s.stage === 1 &&
    formation.recipeId &&
    !s.memorized?.includes(formation.recipeId)
  ) {
    s.memorized ??= []
    s.memorized.push(formation.recipeId)
    s.log.unshift('混沌记下古方 · ' + formation.name + '，二阶再用将遭镜反')
  }
  if (result.reflected) events.push({ type: 'seal', text: '镜反' })
  if (formation.recipeId) events.push({ type: 'seal', text: recipes[formation.recipeId].sealText })
  else if (formation.kind === 'custom') events.push({ type: 'seal', text: formation.name })
  if (result.clash.interrupted && hpDamage < s.enemyHp) events.push({ type: 'seal', text: '破招' })
  if (devoured) events.push({ type: 'devour', amount: devoured })
  const floor = phaseFloor(s)
  s.enemyHp = Math.max(0, s.enemyHp - hpDamage)
  const mirror = floor > 0 && s.enemyHp === floor
  if (mirror) {
    s.stage++
    if (s.stage === 2) s.shadow = structuredClone(s.reels)
  }
  s.enemyShield = enemyShieldAfter
  s.shield = shield
  s.hp = Math.min(s.maxHp, s.hp + healing - result.waterHealing - selfDamage)
  events.push({
    type: 'strike',
    result,
    lineup: {
      marks: s.reels
        .slice(0, 3)
        .map((r) => r.slots[r.currentIndex].enchant) as import('./shareCode').Gene['enchants'],
      ids: s.reels.map((r) => r.slots[r.currentIndex].partId),
      broken: s.reels[0].brokenTurns > 0,
      relics: s.relics.slice(),
    },
  })
  s.log.unshift('第' + s.turn + '回合 · ' + formation.name + ' · 伤害 ' + hpDamage + ' · 护盾 ' + shield)
  if (
    s.machineId === 'kunlun' &&
    !s.forged &&
    (s.campaign || s.tower || s.machineArts) &&
    (formation.kind === 'spirit' || formation.kind === 'pure')
  ) {
    const participating = s.reels.filter(valid)
    const reel = participating.find((r) => r.locked) ?? participating[0]
    const slot = reel.slots[reel.currentIndex]
    slot.permAttackBonus += 3
    slot.permShieldBonus += 2
    s.forged = true
    const text = '昆仑精铸 · ' + axisNames[reel.axis] + '轴'
    s.log.unshift(text + '永久攻 +3、盾 +2')
    events.push({ type: 'seal', text })
  }
  recordStrike(s, result, events)
  commitFlow(s, result.flow, events)
  if (!survive(s, events)) return
  if (s.enemyHp === 0) {
    s.captive = {}
    s.swallowed = 0
    clearReels(s.reels)
    s.phase = 'won'
    events.push({ type: 'won' })
    return
  }
  const { intent, enemyId: id } = s
  if (id === 'xingtian' && s.stage === 1 && s.enemyHp <= s.enemyMaxHp / 2) {
    s.stage = 2
    s.enemyShield += 80
    events.push({ type: 'stage' })
  }
  for (const hit of result.clash.hits) {
    s.hp -= hit.damage
    s.shield -= hit.blocked
    events.push({ type: 'enemy', ...hit })
  }
  if (result.waterHealing) s.hp = Math.min(s.maxHp, s.hp + result.waterHealing)
  if (!result.stunned) s.enemyShield += intent.shield
  if (id === 'xingxing' && result.clash.loss) next.spins--
  const crack =
    id === 'zhujian' && !result.stunned && s.turn % 2 === 1 && s.reels.filter((r) => r.locked).length >= 2
  if (id === 'fei' && !result.stunned && !result.clash.advantage.length) {
    s.reels[1].slots.push(makeSlot('rot-fei-' + s.turn, 'rot'))
    events.push({ type: 'seal', text: '染疫' })
    s.log.unshift('蜚 · 疫气入躯，混入腐骨')
  }
  if (!result.stunned && (id === 'gudiao' || id === 'gudiaoElite') && s.turn % 2 === 0) {
    s.reels[1].slots.push(makeSlot('rot-' + s.turn, 'rot'))
  }
  saveHand(s)
  for (const r of s.reels) {
    if (r.brokenTurns) r.brokenTurns--
  }
  finishLocks(s, hpDamage, events, result.stunned)
  if (s.campaign && id === 'gonggong' && !result.stunned) {
    const axis = s.reels[tideIndex(s.turn)]
    if (!axis.locked) {
      axis.brokenTurns = 1
      events.push({ type: 'seal', text: '封' + axisNames[axis.axis] })
    }
  }
  if (!result.stunned && id === 'xingtian' && s.stage === 1 && s.turn % 4 === 0) s.reels[0].brokenTurns = 1
  if (s.hp <= 0 && (s.revived || !s.relics.includes('stone'))) {
    survive(s, events)
    return
  }
  const remaining = s.spinsLeft
  beginTurn(s)
  if (crack && s.freeLocks > 0) {
    s.freeLocks--
    events.push({ type: 'seal', text: '震钉' })
    s.log.unshift('诸犍裂吼 · 本回锁魂钉 −1')
  }
  if (result.clash.loss && s.relics.includes('bellTree') && s.costs.length) {
    const at = s.costs.indexOf(Math.max(...s.costs))
    s.costs[at] = Math.max(0, s.costs[at] - 2)
  }
  if (mirror) events.push({ type: 'stage' }, { type: 'seal', text: s.stage === 2 ? '七窍开' : '重镜' })
  if (mirror && s.stage === 2 && s.lamp) {
    s.lamp = false
    s.hand.push('pick')
    s.costs.push(0)
    s.freeLocks++
    s.log.unshift('照影灯 · 获得零费偷天换日、锁魂钉 +1')
    events.push({ type: 'seal', text: '照影' })
  }
  if (s.shadow.length) shadowIntent(s, mirror && s.stage === 2, next.weak)
  disrupt(s, remaining, events)
  if (s.reversed && s.turn === 2) events.push({ type: 'seal', text: '天倾' })
  events.push({ type: 'turn' })
  survive(s, events)
}

export function combatReducer(state: BattleState, action: BattleAction): [BattleState, VisualEvent[]] {
  const unchanged: [BattleState, VisualEvent[]] = [state, []]
  if (state.pendingSpecies) {
    if (
      action.type !== 'promote' ||
      !Object.hasOwn(talents, action.talent) ||
      !offeredTalents(state).includes(action.talent)
    )
      return unchanged
    const s = structuredClone(state)
    const record = s.customSpecies[state.pendingSpecies]
    record.bonusTalentId = action.talent
    record.isPromoted = true
    record.name = action.name.trim().slice(0, speciesNameLimit) || record.name
    s.pendingSpecies = null
    delete s.pendingTalents
    return [s, [{ type: 'seal', text: record.name }]]
  }
  if (action.type === 'undo') {
    const prior = state.undo
    if (
      !prior ||
      state.undoUsed ||
      prior.turn !== state.turn ||
      prior.seed !== state.seed ||
      prior.drawsMade !== state.drawsMade ||
      prior.phase !== state.phase ||
      !['initial', 'modify'].includes(state.phase)
    )
      return unchanged
    return [{ ...structuredClone(prior), undoUsed: true }, [{ type: 'undo' }]]
  }
  const stitching =
    action.type === 'card' &&
    state.phase === 'initial' &&
    state.enemyId === 'xingtian' &&
    state.hand[action.index] === 'repair' &&
    state.reels[0].brokenTurns > 0
  if (action.type === 'promote' || (!stitching && action.type !== 'spin' && state.phase !== 'modify'))
    return unchanged
  // Keep one independent checkpoint. A new valid action discards the previous one.
  const { undo: _previous, ...before } = state
  const s: BattleState = structuredClone(before)
  s.crossTurn ??= emptyBank()
  s.rerollsThisTurn ??= s.spell.respins
  s.overloadMult ??= 0
  s.millMult ??= 0
  const events: VisualEvent[] = []
  switch (action.type) {
    case 'spin':
      if (!canSpin(s)) return unchanged
      spin(s, events)
      break
    case 'lock':
      if (!toggleLock(s, action.reel, events)) return unchanged
      break
    case 'card':
      if (!playCard(s, action, events)) return unchanged
      break
    case 'attack':
      attack(s, events)
      return [s, events]
    default:
      return unchanged
  }
  for (const [i, r] of s.reels.entries())
    if (!r.locked && relay(s, r, 'soul_jade', true)) {
      r.locked = true
      events.push({ type: 'lock', reel: i, locked: true })
    }
  if (s.chain) for (const e of events.slice()) if (e.type === 'lock') syncChain(s, e.reel, events)
  survive(s, events)
  if (
    action.type === 'card' &&
    !s.undoUsed &&
    s.seed === state.seed &&
    s.phase === state.phase &&
    s.drawsMade === state.drawsMade &&
    !events.some((e) => e.type === 'spin' || e.type === 'revive' || e.type === 'evolve')
  )
    s.undo = structuredClone(before)
  const lands = events.flatMap((e) => (e.type === 'land' ? [e.reel] : []))
  if (
    s.phase === 'modify' &&
    (lands.length ||
      s.reels.some(
        (r, i) =>
          r.tempWildThisTurn !== state.reels[i].tempWildThisTurn ||
          r.brokenTurns !== state.reels[i].brokenTurns,
      ))
  ) {
    const items = spinHighlights(s, preview(s), lands)
    if (items.length) events.push({ type: 'highlight', items })
  }
  return [s, events]
}

// The number next to the swords is always the gross attack. hpDamage is
// the separate loss after armor, wards and phase gates.
export function projectCard(state: BattleState, action: Extract<BattleAction, { type: 'card' }>) {
  const [after] = combatReducer(state, action)
  return { after, result: preview(after) }
}

export interface AttackWarning {
  state: BattleState
  until: number
}
export function confirmAttack(
  s: BattleState,
  warning: AttackWarning | null,
  now: number,
): AttackWarning | null {
  if (s.phase !== 'modify' || !preview(s).clash.lethal) return null
  if (warning?.state === s && now < warning.until) return null
  return { state: s, until: now + 1900 }
}
