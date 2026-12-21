import { hasEnchant, resonates } from '../data/equipment'
import { cardSurcharge, lawGuard, taxed } from './pressure'
import { foxMove } from './clash'
import { cards, parts } from '../data'
import type { BattleAction, BattleState, VisualEvent } from './battleTypes'
import { available, currentPart, suspenseAxis, evaluateFormation, valid } from './evaluator'
import { obscure, syncChain } from './hazards'
import { relay, isJunk } from './mechanics'
import { pick, random } from './rng'
import { advanceEvolution } from './progression'
import { draw, makeSlot } from './setup'

export function cardCost(s: BattleState, index: number) {
  return (s.costs[index] ?? cards[s.hand[index]]?.cost ?? Infinity) + cardSurcharge(s)
}

function movable(s: BattleState) {
  return s.reels.flatMap((r, i) =>
    r.unlocked && r.brokenTurns === 0 && !r.locked && r.slots.some((slot) => !slot.tempDisabledTurns)
      ? [i]
      : [],
  )
}

export function canSpin(s: BattleState) {
  return (
    !s.pendingSpecies &&
    (s.phase === 'initial' || s.phase === 'modify') &&
    (s.spinsLeft > 0 || s.spell.freeSpin) &&
    movable(s).length > 0
  )
}

function land(s: BattleState, reel: number, slot: number, events: VisualEvent[], slip = 0, coupled = false) {
  const r = s.reels[reel]
  if (r.slots[r.currentIndex].wildTurn) r.tempWildThisTurn = false
  r.currentIndex = slot
  if (r.slots[slot].wildTurn === s.turn) r.tempWildThisTurn = true
  const part = currentPart(r)
  if (part.tier === 'junk' && s.relics.includes('mill')) s.millMult = +(s.millMult + 0.35).toFixed(2)
  events.push({
    type: 'land',
    reel,
    partId: part.id,
    ...(slip ? { slip } : {}),
    ...(coupled ? { coupled } : {}),
  })
  if (hasEnchant(r.slots[slot], 'soul_jade') && !r.locked) {
    r.locked = true
    events.push({ type: 'lock', reel, locked: true })
  }
  for (const effect of part.effects) {
    if (effect.trigger !== 'on_spin_land') continue
    if (effect.action === 'self_damage') s.hp -= effect.value
    if (effect.action === 'free_respin' && s.spell.respins === 0) s.spell.freeSpin = true
  }
}

export function spin(s: BattleState, events: VisualEvent[], free = false) {
  const reels = movable(s)
  if (!reels.length) return
  events.push({ type: 'spin', reels, suspense: suspenseAxis(s) })
  const firstRoll = s.phase === 'initial'
  if (s.enemyId === 'zhuyin') s.daylight = !s.daylight
  if (!free && !s.spell.freeSpin) s.spinsLeft--
  const fortune = s.phase === 'modify' && !s.fortuneUsed && resonates(s.relics, 'fortune')
  if (s.phase === 'modify') {
    s.spell.respins++
    if (++s.rerollsThisTurn >= 3) s.overloadMult = +(s.overloadMult + 0.8).toFixed(1)
    if (fortune) {
      s.fortuneUsed = true
      s.spell.fortune = true
      s.energy++
      s.log.unshift('阴阳转运 · 灵气 +1')
    }
    if (s.spell.respins === 2 && s.relics.includes('sundial')) {
      s.energy++
      if (!s.reels.some((r) => r.locked)) s.freeLocks++
    }
  }
  // A spell that rolls immediately has already paid for that roll. Leave
  // an earned free pull intact for the player's next manual action.
  s.spell.freeSpin = (free && s.spell.freeSpin) || !!(firstRoll && s.openRecast)
  if (firstRoll && s.openRecast) s.openRecast = false
  s.phase = 'modify'
  for (const reel of reels) {
    const options = s.reels[reel].slots.flatMap((slot, i) => (slot.tempDisabledTurns ? [] : [i]))
    const slot = pick(s, options)
    const slip =
      s.rerollsThisTurn >= 3 && !s.relics.includes('oil') && options.length > 1 && random(s) < 0.25
        ? pick(s, [-1, 1])
        : 0
    land(
      s,
      reel,
      slip ? options[(options.indexOf(slot) + slip + options.length) % options.length] : slot,
      events,
      slip,
    )
  }
  if (s.chain) for (const i of reels) if (s.reels[i].locked) syncChain(s, i, events)
  // Keep spin and land/lock events contiguous for the suspense reel.
  if (fortune) events.push({ type: 'seal', text: '阴阳转运 +1 气' })
  // 御风再起 is an extra pull. Let landing rewards and 星移斗转 fill
  // the ordinary free-pull slot first, then spend the reserve independently.
  if (s.spell.crownSpin && !s.spell.freeSpin) {
    s.spell.freeSpin = true
    delete s.spell.crownSpin
  }
  // One draw after all mechanical stops keeps redraw shuffles out of this spin.
  if (
    !s.spell.plumeDrawn &&
    reels.some((i) => {
      const r = s.reels[i]
      return (
        valid(r) && (hasEnchant(r.slots[r.currentIndex], 'azure_plume') || relay(s, r, 'azure_plume', true))
      )
    })
  ) {
    s.spell.plumeDrawn = true
    draw(s, 1)
    s.log.unshift('青冥羽 · 落槽抽牌')
  }
}

export function charm(s: BattleState, events: VisualEvent[]) {
  const { reel, slot, prevented } = foxMove(s)
  if (prevented || evaluateFormation(s).recipeId === 'baize') return
  events.push({ type: 'charm', reel })
  land(s, reel, slot, events)
}

export const freeFirstLock = (s: BattleState) =>
  !!(s.campaign || s.tower || s.machineArts) && s.machineId === 'bronze' && s.turn === 1 && !s.spell.giftedPin

export function toggleLock(s: BattleState, reel: number, events: VisualEvent[]) {
  const r = s.reels[reel]
  if (!r || !available(r)) return false
  if (r.locked) {
    if (s.pins.includes(reel)) {
      s.pins.splice(s.pins.indexOf(reel), 1)
      s.freeLocks++
    }
  } else if (freeFirstLock(s)) {
    s.spell.giftedPin = true
    s.log.unshift('青铜古轮 · 首锁免钉')
  } else {
    if (!s.freeLocks) return false
    s.freeLocks--
    s.pins.push(reel)
  }
  r.locked = !r.locked
  events.push({ type: 'lock', reel, locked: r.locked })
  return true
}

function discard(s: BattleState, count: number) {
  if (count > 0 && !s.spell.discards && s.relics.includes('ash')) s.energy++
  s.spell.discards += count
  for (const r of s.reels) {
    for (const slot of r.slots) {
      for (const effect of parts[slot.partId].effects) {
        if (effect.action === 'add_perm_attack_on_discard') slot.permAttackBonus += effect.value * count
      }
    }
  }
}

function bank(s: BattleState, key: keyof NonNullable<BattleState['spell']['bank']>, amount: number) {
  const future = (s.spell.bank ??= {})
  future[key] = (future[key] ?? 0) + amount
}

// Removing a captive or a reel's last live face would strand the next spin.
// Prefer a temporary rotten bone to the stones restored on entering a new battle.
export function findOffering(s: BattleState) {
  for (const id of ['rot', 'rock']) {
    for (const reel of s.reels) {
      const slot = reel.slots.find((x) => x.partId === id && !x.tempDisabledTurns)
      if (slot && reel.slots.length > 3 && reel.slots.some((x) => x !== slot && !x.tempDisabledTurns))
        return { reel, slot }
    }
  }
}

export function playCard(s: BattleState, a: Extract<BattleAction, { type: 'card' }>, events: VisualEvent[]) {
  const { index, choice, direction, slot } = a
  const id = s.hand[index]
  const card = cards[id]
  const cost = cardCost(s, index)
  const reel = a.reel ?? -1
  const r = s.reels[reel]
  if (!card || s.energy < cost || !Number.isInteger(index)) return false
  if (card.targetType === 'single_reel' && (!r || !available(r))) return false
  s.energy -= cost
  s.hand.splice(index, 1)
  obscure(s, index)
  s.costs.splice(index, 1)
  events.push({ type: 'card', cardId: id })
  // Apply the law before resolving the card: an immediately played
  // 敲山夺甲 can turn this very shield into attack. Invalid actions roll
  // back the entire draft in combatReducer, including the enemy reaction.
  const guard = lawGuard(s)
  if (guard) {
    s.enemyShield += guard
    s.log.unshift('陆吾 · 天律护身，护盾 +' + guard)
    events.push({ type: 'seal', text: '天律 +' + guard + '盾' })
  }
  const val = (key: string) => Number(card.params![key])
  switch (card.scriptKey) {
    case 'hibernate':
      if (s.spell.hold) return false
      s.spell.hold = val('ratio')
      s.spell.reserveShield = val('guard') || 0
      break
    case 'unseal':
      if (!s.crossTurn.storedMult) return false
      s.crossTurn.storedMult = +(s.crossTurn.storedMult * val('boost')).toFixed(6)
      draw(s, 1)
      break
    case 'alchemy': {
      const junk = s.reels.filter(isJunk)
      if (!junk.length) return false
      for (const rr of junk) {
        rr.tempWildThisTurn = true
        rr.slots[rr.currentIndex].wildTurn = s.turn
      }
      draw(s, val('draw'))
      break
    }
    case 'pebble': {
      const body = s.reels[1]
      body.slots.push({ ...makeSlot('pebble-' + s.turn + '-' + body.slots.length, 'rock'), temporary: true })
      s.energy += val('energy')
      s.spinsLeft++
      break
    }
    case 'nudge': {
      if (direction !== -1 && direction !== 1 && !(card.upgraded && (direction === 2 || direction === -2)))
        return false
      const dest = (r.currentIndex + (direction % r.slots.length) + r.slots.length) % r.slots.length
      if (r.slots[dest].tempDisabledTurns) return false
      land(s, reel, dest, events)
      if ((reel === 0 || reel === 2) && s.relics.includes('gears')) {
        const other = s.reels[2 - reel]
        if (available(other)) {
          const next = (other.currentIndex - direction + other.slots.length * 2) % other.slots.length
          if (!other.slots[next].tempDisabledTurns) land(s, 2 - reel, next, events, 0, true)
        }
      }
      break
    }
    case 'pick':
      if (slot == null || !r.slots[slot] || r.slots[slot].tempDisabledTurns) return false
      land(s, reel, slot, events)
      break
    case 'lock':
      if (r.locked) return false
      r.locked = true
      events.push({ type: 'lock', reel, locked: true })
      if (card.upgraded) draw(s, val('draw'))
      break
    case 'gather':
      if (choice !== 'attack' && choice !== 'shield') return false
      s.spell[choice] += val('bonus')
      break
    case 'wild':
      if (r.tempWildThisTurn) return false
      r.tempWildThisTurn = true
      break
    case 'bind':
      s.freeLocks += val('locks')
      s.spell.bind = true
      break
    case 'triple':
      if (s.spell.triple) return false
      s.spell.triple = true
      break
    case 'graft':
      if (!available(s.reels[0]) || !available(s.reels[2]) || s.reels[2].copiedEffectsFrom) return false
      s.reels[2].copiedEffectsFrom = 'head'
      break
    case 'remake':
      discard(s, s.hand.length)
      s.spell.mult += val('perCard') * s.hand.length
      s.discardPile.push(...s.hand)
      delete s.blot
      s.hand = []
      s.costs = []
      spin(s, events, true)
      break
    case 'blood':
      s.hp -= val('damage')
      s.energy += val('energy')
      draw(s, val('draw'))
      break
    case 'respin':
      s.spinsLeft += val('spins')
      draw(s, val('draw'))
      break
    case 'marrow': {
      if (!valid(r) || r.locked) return false
      const face = r.slots[r.currentIndex]
      face.permAttackBonus += val('attack')
      face.permShieldBonus += val('shield')
      s.hp -= val('blood')
      r.locked = true
      events.push({ type: 'lock', reel, locked: true })
      break
    }
    case 'ransom': {
      const take = Math.min(s.enemyShield, val('cap'))
      const promised = Math.min(val('cap') - take, s.intent.shield)
      if (!take && !promised) return false
      s.enemyShield -= take
      s.intent.shield -= promised
      s.spell.attack += Math.ceil((take + promised) / 2)
      break
    }
    case 'furnace': {
      obscure(s, s.hand.length - 1)
      const burned = s.hand.pop()
      if (!burned) return false
      s.costs.pop()
      s.exhaustPile.push(burned)
      discard(s, 1)
      s.energy += cards[burned].cost + val('bonus')
      break
    }
    case 'escrow': {
      const n = Math.min(val('limit'), s.spinsLeft)
      if (n < 1) return false
      s.spinsLeft -= n
      bank(s, 'energy', n)
      bank(s, 'draws', n)
      break
    }
    case 'tempest': {
      if (!movable(s).length) return false
      for (let turn = 0; turn < val('count') && s.hp > 0 && movable(s).length; turn++) {
        spin(s, events, true)
        s.hp -= val('blood')
        s.spell.mult += val('mult')
      }
      bank(s, 'spins', -val('debt'))
      break
    }
    case 'abdicate': {
      const shifted = Math.ceil((s.intent.attack * val('part')) / val('total'))
      if (shifted <= 0) return false
      s.intent.attack -= shifted
      s.enemyShield += shifted
      break
    }
    case 'spoil': {
      if (!valid(r) || s.reels.filter(available).length <= 1) return false
      const p = currentPart(r)
      const face = r.slots[r.currentIndex]
      const attack = p.baseAttack + p.baseShield + face.permAttackBonus + face.permShieldBonus
      if (!attack) return false
      s.spell.attack += attack * val('factor')
      if (r.locked) {
        r.locked = false
        s.pins = s.pins.filter((i) => i !== reel)
        events.push({ type: 'lock', reel, locked: false })
      }
      r.brokenTurns = 1
      break
    }
    case 'almanac':
      if (r.locked) return false
      r.locked = true
      syncChain(s, reel, events)
      if (!movable(s).length) return false
      events.push({ type: 'lock', reel, locked: true })
      spin(s, events, true)
      break
    case 'ransomStone': {
      if (!valid(r)) return false
      const recipient = r.slots[r.currentIndex]
      const source = findOffering(s)
      if (source) {
        const { reel: donor, slot: meal } = source
        const current = donor.slots[donor.currentIndex]
        donor.slots.splice(donor.slots.indexOf(meal), 1)
        donor.currentIndex = donor.slots.indexOf(current)
        if (donor.currentIndex < 0)
          donor.currentIndex = donor.slots.findIndex((slot) => !slot.tempDisabledTurns)
      } else {
        const meal = s.discardPile.pop()
        if (!meal) return false
        s.exhaustPile.push(meal)
        discard(s, 1)
      }
      const bonus = val(source ? 'full' : 'small')
      recipient.permAttackBonus += bonus
      recipient.permShieldBonus += bonus
      events.push({ type: 'seal', text: source ? '嚼石' : '焚祭' })
      break
    }
    case 'pledge':
      if ((s.spell.bank?.energy ?? 0) < 0) return false
      s.energy += val('energy')
      draw(s, val('draw'))
      bank(s, 'energy', -val('debt'))
      break
    case 'eclipse': {
      const intent = s.intent
      if (intent.attack === intent.shield) return false
      const old = intent.attack
      intent.attack = intent.shield
      intent.shield = old
      break
    }
    case 'gamble': {
      if (s.spinsLeft > 0 || s.spell.freeSpin || !movable(s).length) return false
      spin(s, events, true)
      const win = ['pure', 'spirit', 'custom'].includes(evaluateFormation(s).kind)
      if (win) s.spell.mult += val('mult')
      else s.hp -= val('blood')
      events.push({ type: 'seal', text: win ? '天命在我' : '天命难违' })
      break
    }
    case 'mirage': {
      const reclaimed = s.discardPile.pop()
      if (!reclaimed) return false
      s.hand.push(reclaimed)
      s.costs.push(0)
      break
    }
    case 'tide': {
      const locked = s.reels.flatMap((r, i) => (r.locked ? [i] : []))
      if (!locked.length) return false
      for (const i of locked) {
        s.reels[i].locked = false
        events.push({ type: 'lock', reel: i, locked: false })
      }
      s.pins = []
      draw(s, locked.length)
      s.spell.shield += locked.length * val('shield')
      break
    }
    case 'bellCast':
      if (!r.locked || !valid(r) || s.spell.bellAxis) return false
      s.spell.bellAxis = r.axis
      break
    case 'foxGuide': {
      if (!valid(r)) return false
      const partId = advanceEvolution(s, r.slots[r.currentIndex], val('steps'))
      if (partId) events.push({ type: 'evolve', reel, partId })
      draw(s, val('draw'))
      break
    }
    case 'etch':
      if (!valid(r) || s.spell.etchedUid) return false
      if (!r.locked) events.push({ type: 'lock', reel, locked: true })
      r.locked = true
      s.spell.etchedUid = r.slots[r.currentIndex].uid
      break
    case 'kinVow': {
      const kin = s.reels.slice(0, 3).filter(valid)
      if (!kin.length) return false
      s.hp -= val('blood')
      for (const reel of kin) reel.slots[reel.currentIndex].permAttackBonus += val('attack')
      break
    }
    case 'starMap':
      if (s.spell.invert) return false
      s.spell.invert = true
      s.freeLocks += val('locks')
      break
    case 'repair':
      if (!s.reels[0].brokenTurns) return false
      s.reels[0].brokenTurns = 0
      break
    default:
      return false
  }
  if (taxed(s) || s.relics.includes('inkPot')) s.spell.casts = (s.spell.casts ?? 0) + 1
  if (card.exhaust || (s.campaign && card.scriptKey === 'wild')) {
    s.exhaustPile.push(id)
    discard(s, 1)
  } else s.discardPile.push(id)
  return true
}
