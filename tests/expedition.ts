/**
 * End-to-end exerciser for actual reducer actions. No scripted rolls, HP
 * writes, or reroll lookahead. The pilot compares deterministic card targets
 * against the current preview. Blind turns are played without inspecting it.
 * Run with: npx tsx tests/expedition.ts [seed] [machineId] [trial] [talents] [autoBless]
 */
import { pathToFileURL } from 'node:url'
import { baseCardId, cards, enchants, enemies, parts } from '../src/data'
import { prices, offerings } from '../src/data/journey'
import { offeredTalents } from '../src/engine/progression'
import { offBeat } from '../src/engine/pressure'
import { freeFirstLock } from '../src/engine/controls'
import { canLearn, nodes } from '../src/engine/roots'
import {
  canSpin,
  cardCost,
  combatReducer,
  preview,
  type BattleAction,
  type BattleState,
} from '../src/engine/combatReducer'
import {
  priceOf,
  createJourney,
  afterBattle,
  journeyReducer,
  options,
  type JourneyAction,
  type JourneyConfig,
  type JourneyState,
} from '../src/engine/journey'

function value(b: BattleState, legacy: boolean) {
  const p = preview(b)
  if (!legacy) {
    if (p.clash.lethal) return -1e6
    if (p.hpDamage >= b.enemyHp) return 1e6 + p.clash.hpAfter
    const risk = b.hp - p.clash.hpAfter
    const disarm = p.clash.interrupted && b.intent.shield ? b.intent.shield : 0
    // A mirror floor cannot be skipped by burst. Double the ordinary
    // survival weight, and preserve the entire bar for the third phase.
    const reserve =
      b.enemyId === 'chaos' ? (b.trial >= 12 ? (3 * b.enemyMaxHp) / b.maxHp : 4 * b.reels.length) : 0
    return p.hpDamage + disarm - Math.max(5, b.reels.length * 2, reserve) * risk
  }
  const netLoss = Math.max(0, (p.stunned ? 0 : b.intent.attack) - p.shield) + p.selfDamage - p.healing
  if (p.hpDamage >= b.enemyHp) return 1e6 + p.hpDamage
  return p.hpDamage - netLoss * 4
}

function* targets(b: BattleState, legacy: boolean): Generator<BattleAction> {
  if (!legacy && (b.freeLocks || freeFirstLock(b))) {
    for (const [reel, r] of b.reels.entries()) if (!r.locked) yield { type: 'lock', reel }
  }
  for (const [index, copy] of b.hand.entries()) {
    const id = baseCardId(copy)
    if (cardCost(b, index) > b.energy) continue
    // These would roll the wheel in a hypothetical child state. Neither
    // pilot is allowed to compare that future result to the current hand.
    if (['remake', 'almanac', 'tempest', 'gamble'].includes(id)) continue
    if (['blood', 'marrow'].includes(id) && b.hp <= 5) continue
    if (cards[id].targetType !== 'single_reel') {
      if (id === 'gather') {
        yield { type: 'card', index, choice: 'shield' }
        yield { type: 'card', index, choice: 'attack' }
      } else yield { type: 'card', index }
      continue
    }
    for (const [reel, r] of b.reels.entries()) {
      if (id === 'pick') {
        for (let slot = 0; slot < r.slots.length; slot++) yield { type: 'card', index, reel, slot }
      } else if (id === 'nudge') {
        yield { type: 'card', index, reel, direction: -1 }
        yield { type: 'card', index, reel, direction: 1 }
        if (cards[copy].upgraded) {
          yield { type: 'card', index, reel, direction: -2 }
          yield { type: 'card', index, reel, direction: 2 }
        }
      } else yield { type: 'card', index, reel }
    }
  }
}

export function fight(b: BattleState, legacy = false, tempo = false): BattleAction {
  if (b.pendingSpecies) {
    const choices = offeredTalents(b)
    return { type: 'promote', name: '', talent: choices.includes('armor') ? 'armor' : choices[0] }
  }
  if (b.phase === 'initial') return { type: 'spin' }
  if (b.reels[0].blinded) return { type: 'attack' }
  // Against the mirror, use the last reroll before paying for target
  // changes if a missed beat would already cost half the life bar.
  if (tempo && b.enemyId === 'chaos' && b.turn % 2 === 0 && canSpin(b)) {
    const p = preview(b)
    if (offBeat(b, p.formation.kind) && p.hpDamage < b.enemyHp && (b.hp - p.clash.hpAfter) * 2 >= b.maxHp)
      return { type: 'spin' }
  }
  let best: BattleAction = { type: 'attack' }
  let score = value(b, legacy)
  for (const a of targets(b, legacy)) {
    const [candidate, events] = combatReducer(b, a)
    if (events.some((event) => event.type === 'spin')) continue
    if (candidate === b || candidate.phase === 'lost') continue
    const n = value(candidate, legacy)
    if (n > score) {
      score = n
      best = a
    }
  }
  if (best.type === 'attack' && canSpin(b)) {
    if (score < 45) return { type: 'spin' }
    if (tempo && b.enemyId === 'chaos' && b.turn % 2 === 0) {
      // At ordinary difficulties, only risk a blind reroll to avoid a hit
      // costing half the whole life bar. The twelfth trial has a third
      // phase, so always try to beat the clock there.
      const p = preview(b)
      if (
        offBeat(b, p.formation.kind) &&
        p.hpDamage < b.enemyHp &&
        ((b.hp - p.clash.hpAfter) * 2 >= b.maxHp || b.trial >= 12)
      )
        return { type: 'spin' }
    }
  }
  return best
}

// The talent pilot spends only earned points, with an order fixed in advance.
// It uses the same attacks, shops and rewards as the plain locking pilot.
export function plan(
  j: JourneyState,
  branch: number,
  hidden: boolean,
  talents = false,
  skip = '',
): JourneyAction {
  const b = j.battle
  if (j.mutations?.length) return { type: 'mutate', index: 0 }
  if (talents && j.points && b.campaign) {
    const arts = b.arts ?? []
    const order = [
      'draft',
      'needle',
      'reserve',
      'molt',
      'pulse',
      'inherit',
      'echo',
      'carry',
      'spring',
      'pivot',
    ]
    const next = order.find((name) => name !== skip && !arts.includes(name))
    const index = nodes.findIndex(([name]) => name === next)
    const omitted = nodes.find(([name]) => name === skip)
    const reserved = omitted && next && order.indexOf(next) > order.indexOf(skip) ? omitted[3] : 0
    if (canLearn(arts, index) && j.points >= nodes[index][3] + reserved) return { type: 'learn', index }
  }
  const wantWild = skip !== 'wild'
  switch (j.scene) {
    case 'reward': {
      const id =
        j.loot!.stage === 'card'
          ? j.loot!.cards.find((id) => (id === 'wild' && wantWild) || id === 'triple' || id === 'pick')
          : undefined
      return { type: 'reward', id }
    }
    case 'map':
      return {
        type: 'travel',
        branch: Math.max(
          0,
          options(j).findIndex((node) => node.lane === branch),
        ),
      }
    case 'altar': {
      if (talents && hidden && b.trial >= 12 && j.act === 4 && j.gold >= offerings.lampPrice)
        return { type: 'lamp' }
      if (hidden && !j.marks?.includes('altar')) return { type: 'seal' }
      if (b.hp < b.maxHp) return { type: 'rest' }
      const reel = b.reels.find((r) => r.slots.length > 3)
      return reel ? { type: 'remove', uid: reel.slots[0].uid } : { type: 'continue' }
    }
    case 'blessing':
      return { type: 'choose', index: j.act === 1 && !wantWild ? 1 : 2 }
    case 'event':
      return { type: 'choose', index: 1 }
    case 'forge': {
      if (hidden && !j.marks?.includes('craft') && j.gold >= prices.craft) return { type: 'craft' }
      // On the double mirror route, start saving half the lantern's
      // price after the first volume. The craft seal still takes priority.
      const reserve = talents && hidden && b.trial >= 12 && j.act >= 2 ? offerings.lampPrice / 2 : 0
      if (j.stock!.relic && j.gold - reserve >= priceOf('relic', j.stock!.relic, j))
        return { type: 'buy', item: 'relic', id: j.stock!.relic }
      const slot = b.reels
        .flatMap((r) => r.slots)
        .find((s) => s.enchant === 'none' && parts[s.partId].tier !== 'junk')
      if (slot && j.gold - reserve >= enchants.crimson_gold.price)
        return { type: 'enchant', uid: slot.uid, id: 'crimson_gold' }
      return { type: 'continue' }
    }
    case 'secret':
    case 'expand':
      return { type: 'continue' }
    default:
      throw new Error('Unexpected scene ' + j.scene)
  }
}

export function expedition(config: JourneyConfig, branch: number, hidden = true, talents = false) {
  let j = createJourney(config)
  const stages = new Set<number>()
  const encounters: string[] = []
  const actions: (BattleAction | JourneyAction)[] = []
  while (j.scene !== 'ending') {
    if (actions.length > 1500) throw new Error('Action budget exceeded')
    if (j.scene === 'battle') {
      const b = j.battle
      if (b.phase === 'initial' && b.turn === 1) encounters.push(b.enemyId)
      if (b.enemyId === 'chaos') stages.add(b.stage)
      const action = fight(b, false, talents)
      const [battle, events] = combatReducer(b, action)
      if (battle === b) throw new Error('Invalid battle action ' + JSON.stringify(action))
      j = afterBattle({ ...j, battle }, events)
      actions.push(action)
    } else {
      const action = plan(j, branch, hidden, talents)
      const next = journeyReducer(j, action)
      if (next === j) throw new Error('Invalid journey action ' + JSON.stringify(action))
      j = next
      actions.push(action)
    }
  }
  return { j, actions, encounters, stages: [...stages] }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , key = '2026', machineId = 'bronze', level = '0'] = process.argv
  const config = {
    seed: Number(key),
    machineId,
    trial: Number(level),
    autoBless: process.argv.includes('autoBless'),
  }
  for (const branch of [0, 1, 2]) {
    const { j, actions, stages, encounters } = expedition(
      config,
      branch,
      true,
      process.argv.includes('talents'),
    )
    console.log(['火脉道', '昆山道', '水脉道'][branch], encounters.map((id) => enemies[id].name).join(' → '))
    console.log({
      seed: j.initialSeed,
      machineId,
      trial: j.battle.trial,
      phase: j.battle.phase,
      wins: j.wins,
      chaosStages: stages,
      hp: j.battle.hp,
      actions: actions.length,
      seals: j.seals,
    })
  }
}
