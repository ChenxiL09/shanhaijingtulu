import { pressureTurn } from './pressure'
import { openingArmor } from '../data/duels'
import { awakenTurn } from './roots'
import type { ExpeditionTraits } from './battleTypes'
import { assignHazard } from './hazards'
import { rivalIntent } from './duels'
import { intentIndex, intentScale } from './clash'
import { cards, baseCardId, machineCard, enemies, initialDeck, initialSlots, machines, rules } from '../data'
import type { ReelAxisType, ReelSlotInstance, ReelState } from '../types/game'
import type { BattleConfig, BattleState } from './battleTypes'
import { pick, randInt, shuffle } from './rng'

export function makeSlot(uid: string, partId: string): ReelSlotInstance {
  return {
    uid,
    partId,
    enchant: 'none',
    permAttackBonus: 0,
    permShieldBonus: 0,
    permMultBonus: 0,
    evolutionProgress: {},
  }
}

export function startReel(axis: ReelAxisType, ids: readonly string[]): ReelState {
  return {
    axis,
    unlocked: true,
    slots: ids.map((id, i) => makeSlot(axis + '-' + i, id)),
    currentIndex: 0,
    locked: false,
    consecutiveLockTurns: 0,
    brokenTurns: 0,
    blinded: false,
    tempWildThisTurn: false,
  }
}

export function initialReels(machineId: string): ReelState[] {
  const axes = ['head', 'body', 'tail'] as const
  return axes.map((axis) => {
    const ids =
      machineId === 'kunlun'
        ? {
            head: ['tiger', 'fox', 'deer', 'face'],
            body: ['sheep', 'serpent', 'turtle', 'horse'],
            tail: ['claw', 'fish', 'brush', 'feather'],
          }[axis]
        : initialSlots[axis].slice()
    if (machineId === 'abyss' && axis === 'head') ids[0] = 'ghost'
    return startReel(axis, ids)
  })
}

export const noBonus = (): BattleState['next'] => ({
  energy: 0,
  draws: 0,
  discount: 0,
  spins: 0,
  locks: 0,
  weak: false,
  singleDiscount: 0,
})
const noSpells = () => ({
  attack: 0,
  shield: 0,
  mult: 0,
  triple: false,
  bind: false,
  respins: 0,
  discards: 0,
  freeSpin: false,
  discount: 0,
})

export function clearReels(reels: ReelState[]) {
  for (const reel of reels) {
    const slot = reel.slots[reel.currentIndex]
    reel.slots = reel.slots.filter((s) => s.partId !== 'rot' && !s.temporary)
    for (const s of reel.slots) {
      delete s.tempDisabledTurns
      delete s.wildTurn
    }
    reel.currentIndex = Math.max(0, reel.slots.indexOf(slot))
    reel.locked = reel.tempWildThisTurn = reel.blinded = false
    reel.brokenTurns = reel.consecutiveLockTurns = 0
    delete reel.copiedEffectsFrom
  }
}

export function createBattle(config: BattleConfig & ExpeditionTraits, opening = true): BattleState {
  const { seed, enemyId, machineId = 'bronze', trial = 0 } = config
  const maxHp = config.maxHp ?? machines[machineId].hp
  const enemyMaxHp = Math.round(enemies[enemyId].hp * (trial >= 5 ? 1.2 : 1))
  const deck = config.deck?.slice() ?? initialDeck.slice()
  const machineArts = config.machineArts ?? (!!config.tower || (!!config.campaign && !config.deck))
  const signature = machineCard(machineId)
  // The personal scroll is a single starting copy. A removed copy stays
  // removed, and a refined copy survives transitions without duplicating.
  if (opening && machineArts && !deck.some((id) => baseCardId(id) === signature)) deck.push(signature)
  const reels = config.reels ? structuredClone(config.reels) : initialReels(machineId)
  clearReels(reels)
  if (trial >= 4) {
    for (const reel of reels) {
      if (!reel.slots.some((s) => s.partId === 'rock')) reel.slots.push(makeSlot(reel.axis + '-rock', 'rock'))
    }
  }
  const state: BattleState = {
    seed,
    crossTurn: { storedMult: 0, storedShieldBonus: 0, elementChain: [] },
    rerollsThisTurn: 0,
    overloadMult: 0,
    millMult: 0,
    ...(config.sharedParts ? { sharedParts: [...config.sharedParts] } : {}),
    ...(config.pinDebt ? { pinDebt: config.pinDebt } : {}),
    ...(config.bloodPrice ? { bloodPrice: config.bloodPrice } : {}),
    ...(config.melted ? { melted: config.melted } : {}),
    ...(machineArts ? { machineArts: true } : {}),
    ...(config.campaign || config.tower
      ? {
          ...(config.campaign ? { campaign: true } : { tower: true }),
          ...(config.doubleCycle ? { doubleCycle: true } : {}),
          ...(config.lamp ? { lamp: true } : {}),
          arts: config.arts?.slice() ?? [],
          charm: config.charm ?? '',
          severed: config.severed ?? 0,
        }
      : {}),
    enemyId,
    machineId,
    trial,
    hp: Math.max(1, (config.hp ?? maxHp) - (config.bloodPrice ?? 0)),
    maxHp,
    deck,
    reels,
    path: config.path ?? null,
    bonusMult: config.bonusMult ?? (machineId === 'sky' ? 1 : 0),
    relics: config.relics?.slice() ?? [],
    customSpecies: structuredClone(config.customSpecies ?? {}),
    spirits: structuredClone(config.spirits ?? {}),
    phase: 'initial',
    turn: 0,
    shield: 0,
    energy: 0,
    spinsLeft: 0,
    freeLocks: 0,
    hand: [],
    drawPile: [],
    discardPile: [],
    exhaustPile: [],
    costs: [],
    enemyHp: enemyMaxHp,
    enemyMaxHp,
    enemyShield: (trial >= 2 ? 20 : 0) + (config.campaign ? (openingArmor[enemyId] ?? 0) : 0),
    intent: { name: '', attack: 0, shield: 0, description: '' },
    pendingSpecies: null,
    daylight: false,
    reversed: false,
    stage: 1,
    shadow: [],
    log: [],
    next: noBonus(),
    spell: noSpells(),
    pins: [],
    revived: false,
    curse: 0,
    previousLocks: [],
    captive: {},
    swallowed: 0,
    law: null,
  }
  const battleDeck = deck.slice()
  if (enemyId === 'xingtian') {
    reels[0].brokenTurns = 2
    battleDeck.push('repair')
  }
  state.drawPile = shuffle(state, battleDeck)
  beginTurn(state)
  assignHazard(state)
  return state
}

export function nextBattle(previous: BattleState, enemyId: string) {
  const fresh = createBattle({ ...previous, enemyId }, false)
  if (previous.campaign && previous.phase === 'won') {
    const due = Math.max(0, -(previous.spell.bank?.energy ?? 0))
    if (due) {
      fresh.energy = Math.max(0, fresh.energy - due)
      fresh.log.unshift('偿还透支 · 灵气 −' + due)
    }
  }
  return fresh
}

export function draw(state: BattleState, count: number, discount = state.spell.discount) {
  for (let i = 0; i < count; i++) {
    if (!state.drawPile.length) {
      state.drawPile = shuffle(state, state.discardPile)
      state.discardPile = []
    }
    const id = state.drawPile.pop()
    if (!id) break
    state.drawsMade = (state.drawsMade ?? 0) + 1
    state.hand.push(id)
    state.costs.push(Math.max(0, cards[id].cost - discount))
  }
}

export function setIntent(state: BattleState) {
  if (state.rival) {
    state.intent = rivalIntent(state.rival, state.turn)
    if (state.next.weak) state.intent.attack = Math.floor(state.intent.attack / 2)
    return
  }
  const { enemyId: id, turn, stage, next } = state
  const enemy = enemies[id]
  const { intents } = enemy
  const intent = intents[intentIndex(id, turn, stage)]
  state.intent = {
    name: intent.name,
    attack: Math.round(intent.damage * intentScale(state, next.weak)),
    shield: intent.shield,
    description: enemy.description,
  }
}

export function beginTurn(state: BattleState) {
  const { machineId, trial, next, reels } = state
  const machine = machines[machineId]
  const etched = state.spell.etchedUid
  state.turn++
  const first = state.turn === 1
  state.phase = 'initial'
  state.pins = []
  state.spell = noSpells()
  if (next.crownSpin) state.spell.crownSpin = true
  state.rerollsThisTurn = state.overloadMult = 0
  state.shield = state.crossTurn.storedShieldBonus
  state.energy = rules.energy + next.energy - Number(first && trial >= 6)
  const extra = state.relics.includes('staff') ? 2 : 0
  state.spinsLeft = Math.max(1, machine.spins + next.spins + extra - Number(trial >= 11))
  state.freeLocks = Math.max(0, (trial >= 7 ? 0 : machine.locks) - (state.pinDebt ?? 0)) + next.locks
  if (trial >= 8 && state.climate !== 'metal') state.enemyShield += 10
  for (const r of reels) {
    r.locked = false
    r.tempWildThisTurn = false
    r.blinded = state.enemyId === 'dijiang' && state.turn % 2 === 0
    delete r.copiedEffectsFrom
  }
  // 留影 survives a nudge but cannot dislodge a seal or make the
  // mandatory opening spin impossible when the other axes are broken.
  if (etched) {
    const reel = reels.find(
      (r) => !r.brokenTurns && r.unlocked && r.slots.some((x) => x.uid === etched && !x.tempDisabledTurns),
    )
    if (
      reel &&
      reels.some(
        (r) => r !== reel && r.unlocked && !r.brokenTurns && r.slots.some((x) => !x.tempDisabledTurns),
      )
    ) {
      reel.currentIndex = reel.slots.findIndex((x) => x.uid === etched)
      reel.locked = true
    }
  }
  if (state.enemyId === 'luwu') state.law = pick(state, ['cycle', 'shield'] as const)
  if (state.enemyId === 'gonggong' && state.turn >= 2) state.reversed = true
  setIntent(state)
  state.spell.discount = next.discount
  draw(state, machine.draw + next.draws - Number(first && trial >= 3))
  for (let n = 0; n < next.singleDiscount && state.costs.length; n++) {
    const i = randInt(state, state.costs.length)
    state.costs[i] = Math.max(0, state.costs[i] - 1)
  }
  if (state.campaign) pressureTurn(state)
  if (state.campaign || state.tower) awakenTurn(state, draw)
  state.next = noBonus()
}
