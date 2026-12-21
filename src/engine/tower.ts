import { arcanaIds } from '../data/arcana'
import { cards, enchants, isUpgradeable, upgradeId, baseCardId } from '../data'
import { canLearn, nodes } from './roots'
import type { ReelSlotInstance, SlotEnchantType } from '../types/game'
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
  enchant?: SlotEnchantType
  consumeUid?: string
  card?: string
  deckIndex?: number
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
      (p) =>
        p.axis === parts[id].axis &&
        (p.tier === 'rare' || p.tier === 'evolved') &&
        (p.act ?? 1) <= tier + 1 &&
        p.id !== id,
    )
  const convertible = slots.filter((slot) => replacements(slot.partId).length)
  const pool: Stairway[] = ['spring', 'snow']
  if (convertible.length) pool.push('river')
  if (b.hp > rules.gateWound) pool.push('ash')
  if (plain.length) pool.push('sun')
  const pairRows = b.reels
    .map((r) => r.slots.filter((slot) => parts[slot.partId].tier !== 'junk'))
    .filter((row) => row.length > 3)
  const upgrades = b.deck.flatMap((id, i) => (isUpgradeable(id) ? [i] : []))
  if (b.deck.length < rules.deckLimit) pool.push('fog')
  if (upgrades.length) pool.push('moon')
  if (pairRows.length) pool.push('fuse')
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
      if (key === 'sun') {
        gate.enchant = pick(rng, Object.values(enchants)).id
        gate.detail += ' · ' + enchants[gate.enchant as keyof typeof enchants].name
      }
      if (key === 'river') {
        gate.partId = pick(rng, replacements(old.id)).id
        gate.detail += ' → ' + parts[gate.partId].name
      }
    }
    if (key === 'fog') {
      const ids = [...arcanaIds, 'pick', 'wild', 'triple', 'graft', 'bind', 'remake', 'blood']
      const fresh = ids.filter((id) => !b.deck.some((d) => baseCardId(d) === id))
      gate.card = pick(rng, fresh.length ? fresh : ids)
      gate.detail = cards[gate.card].name + ' · ' + cards[gate.card].cost + ' 灵气'
    }
    if (key === 'moon') {
      gate.deckIndex = pick(rng, upgrades)
      gate.card = upgradeId(b.deck[gate.deckIndex])
      gate.detail = cards[gate.card].name
    }
    if (key === 'fuse') {
      const [keep, feed] = shuffle(rng, pick(rng, pairRows))
      gate.uid = keep.uid
      gate.consumeUid = feed.uid
      const p = parts[feed.partId]
      gate.detail =
        parts[keep.partId].name +
        ' 吞 ' +
        p.name +
        ' · 攻+' +
        (p.baseAttack + feed.permAttackBonus) +
        ' 盾+' +
        (p.baseShield + feed.permShieldBonus)
    }
    return gate
  })
}

export function towerRelic(j: JourneyState) {
  return shuffle({ seed: (j.initialSeed ^ 0x391eb34) >>> 0 }, rules.guardRelics).find(
    (id) => !j.battle.relics.includes(id),
  )
}

// Three choices remain available after exhausting the finite tree. These
// constellations invest directly in a permanent slot, so no pick is a blank.
export const stars = [
  ...nodes.map(([id, name, desc]) => ({ id, name, desc })),
  { id: 'fang', name: '碎金', desc: '首轴所有有效槽永久加 6 攻。' },
  { id: 'shell', name: '玄甲', desc: '躯轴所有有效槽永久加 7 盾。' },
  { id: 'comet', name: '流火', desc: '尾轴所有有效槽永久加 0.4 倍率。' },
]
export function towerOffers(j: JourneyState) {
  const rng = { seed: (j.initialSeed ^ Math.imul(0x217b, j.floor)) >>> 0 }
  const arts = j.battle.arts ?? []
  const bank = nodes.flatMap(([id], i) => (id !== 'barter' && canLearn(arts, i) ? [id] : []))
  return [...shuffle(rng, bank), ...shuffle(rng, ['fang', 'shell', 'comet'])].slice(0, 3)
}
export function learnStar(j: JourneyState, index: number) {
  const id = j.starOffer?.[index]
  if (!id || !Number.isInteger(index)) return false
  const star = stars.find((item) => item.id === id)
  if (!star) return false
  const axis = ['fang', 'shell', 'comet'].indexOf(id)
  if (axis < 0) (j.battle.arts ??= []).push(id)
  else
    for (const slot of j.battle.reels[axis].slots) {
      if (parts[slot.partId].tier === 'junk') continue
      if (axis === 0) slot.permAttackBonus += 6
      if (axis === 1) slot.permShieldBonus += 7
      if (axis === 2) slot.permMultBonus = +(slot.permMultBonus + 0.4).toFixed(3)
    }
  delete j.starOffer
  j.notice = '命星 · ' + star.name
  return true
}
export function fuseSlots(keep: ReelSlotInstance, feed: ReelSlotInstance) {
  const p = parts[feed.partId]
  keep.permAttackBonus += p.baseAttack + feed.permAttackBonus
  keep.permShieldBonus += p.baseShield + feed.permShieldBonus
  keep.permMultBonus = +(keep.permMultBonus + p.addMult + feed.permMultBonus).toFixed(3)
  if (keep.enchant === 'none') {
    keep.enchant = feed.enchant
    if (feed.extraEnchant) keep.extraEnchant = feed.extraEnchant
  }
}
export function towerReward(j: JourneyState) {
  const b = j.battle
  const gifts = []
  if (guardian(j.floor)) {
    const id = towerRelic(j)
    j.starOffer = towerOffers(j)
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
  if (!gate || j.starOffer) return false
  const b = j.battle
  const { key, enemyId, cost } = gate
  if (key === 'sun' || key === 'river') {
    const slot = b.reels.flatMap((r) => r.slots).find((s) => s.uid === gate.uid)!
    if (key === 'sun') slot.enchant = gate.enchant!
    else {
      slot.partId = gate.partId!
      slot.evolutionProgress = {}
    }
  } else if (key === 'rain') b.hp = Math.min(b.maxHp, b.hp + rules.gateHealing)
  else if (key === 'fog') b.deck.push(gate.card!)
  else if (key === 'moon') b.deck[gate.deckIndex!] = gate.card!
  else if (key === 'fuse') {
    const r = b.reels.find((row) => row.slots.some((slot) => slot.uid === gate.uid))!
    fuseSlots(
      r.slots.find((slot) => slot.uid === gate.uid)!,
      r.slots.find((slot) => slot.uid === gate.consumeUid)!,
    )
    r.slots = r.slots.filter((slot) => slot.uid !== gate.consumeUid)
    r.currentIndex = Math.min(r.currentIndex, r.slots.length - 1)
    b.severed = (b.severed ?? 0) + 1
  } else if (key === 'ash') {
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
  if (cost === 'spring' || cost === 'snow' || cost === 'fuse') next.enemyShield += rules.sealPrice
  if (key === 'snow') next.energy += rules.spirit
  next.enemyHp = next.enemyMaxHp = towerHP(j.floor, enemyId)
  j.battle = next
  j.metrics = {}
  j.notice = ''
  j.map = [[{ kind: enemies[enemyId].rank, enemyId, path: null }]]
  j.scene = 'battle'
  return true
}
