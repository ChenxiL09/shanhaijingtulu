import {ascendedIds} from '../data/ascended'
import { axisNames, enemies, initialSlots, parts, relics, machines } from '../data'
import { terraces, towerRules as rules, type Stairway } from '../data/tower'
import { nextBattle, startReel } from './combatReducer'
import type { JourneyState } from './journey'
import { pick, shuffle } from './rng'

export interface Gate {
  key: Stairway
  cost: Stairway
  enemyId: string
  partId?: string
  uid?: string
  detail?: string
}

export function towerTier(floor: number) {
  return Math.min(terraces.length - 1, Math.floor((floor - 1) / rules.period))
}
export function guardian(floor: number) {
  return floor % rules.period === 0
}
function scale(floor: number) {
  return Math.max(0, floor - rules.period * terraces.length)
}
export function towerTrial(floor: number) {
  return Math.min(12, Math.floor(scale(floor) / rules.trialInterval))
}
export function towerHP(floor: number, enemyId: string) {
  return Math.round(
    enemies[enemyId].hp * (towerTrial(floor) >= 5 ? 1.2 : 1) * (1 + scale(floor) * rules.postPeakScale),
  )
}

// A floor's three passages are seeded independently of battle. Their price,
// foe and exact upgrade are visible before committing, even after a reload.
export function gates(j: JourneyState): Gate[] {
  const floor = j.floor + 1
  const rng = { seed: (Math.imul(floor, 0x517cc1b7) ^ j.initialSeed) >>> 0 }
  const b = j.battle
  const tier = towerTier(floor)
  const band = terraces[tier]
  const enemies = shuffle(rng, guardian(floor) ? band.guards : band.foes)
  const slots = b.reels.flatMap((r) => r.slots).filter((s) => parts[s.partId].tier !== 'junk')
  const plain = slots.filter((s) => s.enchant === 'none')
  const replacements = (id: string) =>
    Object.values(parts).filter(
      (p) => !ascendedIds.includes(p.id) && p.axis === parts[id].axis && p.tier === 'rare' && (p.act ?? 1) <= tier + 1 && p.id !== id,
    )
  const convertible = slots.filter((slot) => replacements(slot.partId).length)
  const pool: Stairway[] = ['spring', 'snow']
  if (convertible.length) pool.push('river')
  if (b.hp > rules.gateWound) pool.push('ash')
  if (plain.length) pool.push('sun')
  if (b.deck.length < rules.deckLimit) pool.push('fog', 'moon')
  const keys = shuffle(rng, pool).slice(0, b.hp < b.maxHp ? 2 : 3)
  if (b.hp < b.maxHp) keys.push('rain')
  return keys.map((key, i) => {
    // A late trial can remove the free lock or the last re-spin. In that
    // case collect energy instead, and show that same price before entry.
    const noLocks = towerTrial(floor) >= 7 && (key === 'sun' || key === 'moon')
    const noSpins =
      towerTrial(floor) >= 11 && machines[b.machineId].spins <= 2 && (key === 'river' || key === 'fog')
    const gate: Gate = { key, cost: noLocks || noSpins ? 'rain' : key, enemyId: enemies[i % enemies.length] }
    if (key === 'sun' || key === 'river') {
      const slot = pick(rng, key === 'sun' ? plain : convertible)
      const r = b.reels.find((reel) => reel.slots.includes(slot))!
      gate.uid = slot.uid
      const old = parts[slot.partId]
      gate.detail = axisNames[r.axis] + '轴 ' + (r.slots.indexOf(slot) + 1) + ' · ' + old.name
      if (key === 'river') {
        gate.partId = pick(rng, replacements(old.id)).id
        gate.detail += ' → ' + parts[gate.partId].name
      }
    }
    return gate
  })
}

export function towerReward(j: JourneyState) {
  const b = j.battle
  const gifts = []
  if (guardian(j.floor)) {
    const id = rules.guardRelics.find((r) => !b.relics.includes(r))
    if (id) {
      b.relics.push(id)
      gifts.push(relics[id].name)
    }
    const amount = Math.min(rules.guardHeal, b.maxHp - b.hp)
    b.hp += amount
    if (amount) gifts.push('气运 +' + amount)
    if (j.floor === rules.period || j.floor === 2 * rules.period) {
      const axis = j.floor === rules.period ? 'wing' : 'aura'
      b.reels.push(startReel(axis, initialSlots[axis]))
      gifts.push(axis === 'wing' ? '展开翼轴' : '展开天象轴')
    }
  }
  j.notice = gifts.join('　·　')
  j.scene = 'tower'
}

export function enterGate(j: JourneyState, index: number) {
  const gate = gates(j)[index]
  if (!gate) return false
  const b = j.battle
  const { key, enemyId, cost } = gate
  if (key === 'sun' || key === 'river') {
    const slot = b.reels.flatMap((r) => r.slots).find((s) => s.uid === gate.uid)!
    if (key === 'sun') slot.enchant = 'crimson_gold'
    else {
      slot.partId = gate.partId!
      slot.evolutionProgress = {}
    }
  } else if (key === 'rain') b.hp = Math.min(b.maxHp, b.hp + rules.gateHealing)
  else if (key === 'fog' || key === 'moon') b.deck.push(key === 'fog' ? 'wild' : 'pick')
  else if (key === 'ash') {
    b.hp -= rules.gateWound
    for (const s of b.reels[0].slots) if (parts[s.partId].tier !== 'junk') s.permAttackBonus += rules.attack
  } else if (key === 'spring') {
    for (const s of b.reels[1].slots) if (parts[s.partId].tier !== 'junk') s.permShieldBonus += rules.shell
  }
  j.floor++
  j.act = 1 + towerTier(j.floor)
  const next = nextBattle({ ...b, trial: towerTrial(j.floor) }, enemyId)
  if (cost === 'rain') next.energy = Math.max(0, next.energy - rules.cost)
  if (cost === 'fog' || cost === 'river') next.spinsLeft = Math.max(1, next.spinsLeft - 1)
  if (cost === 'sun' || cost === 'moon') next.freeLocks = 0
  if (cost === 'spring' || cost === 'snow') next.enemyShield += rules.sealPrice
  if (key === 'snow') next.energy += rules.spirit
  next.enemyHp = next.enemyMaxHp = towerHP(j.floor, enemyId)
  j.battle = next
  j.metrics = {}
  j.notice = ''
  j.map = [[{ kind: enemies[enemyId].rank, enemyId, path: null }]]
  j.scene = 'battle'
  return true
}
