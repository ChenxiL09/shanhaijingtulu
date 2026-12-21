import { baseCardId, cards, recipes, enemies, initialDeck, initialSlots, machines, parts } from '../data'
import { arcanaIds } from '../data/arcana'
import { ascendedIds } from '../data/ascended'
import type { ReelAxisType } from '../types/game'
import type { JourneyState } from './journey'
import { initialReels } from './setup'
import { charms } from './roots'
export const axes = ['head', 'body', 'tail', 'wing', 'aura'] as const
export type Gear = { deck: string[]; axes: Record<ReelAxisType, string[]>; charm: string }
export type Legacy = {
  releasedBeasts?: import('./ecology').ReleasedBeastRecord[]
  treasures?: string[]
  wins: number
  elites: number
  bosses: number
  kills: string[]
  feats: number
  found: string[]
  spirits: number
  counters: number
  evolutions: number
}
export const blankLegacy = (): Legacy => ({
  wins: 0,
  elites: 0,
  bosses: 0,
  kills: [],
  feats: 0,
  found: [],
  spirits: 0,
  counters: 0,
  evolutions: 0,
})
export type Milestones = { runsCompleted?: number; firstActCleared?: boolean }
export function advancedMenus(
  stats: Milestones & { stars?: Record<number, number>; slain?: string[]; clears?: number; tower?: number },
  legacy: Legacy,
  veteran = false,
) {
  return (
    veteran ||
    Boolean(
      stats.runsCompleted ||
        stats.firstActCleared ||
        legacy.bosses ||
        stats.clears ||
        stats.tower ||
        stats.slain?.includes('xingtian') ||
        Object.keys(stats.stars ?? {}).length,
    )
  )
}
export function basicGear(machine = 'bronze'): Gear {
  const slots = structuredClone(initialSlots)
  for (const r of initialReels(machine)) slots[r.axis] = r.slots.map((t) => t.partId)
  const deck = initialDeck.slice()
  if (machine === 'fox') deck[1] = 'respin'
  if (machine === 'kunlun') deck[7] = 'lock'
  if (machine === 'abyss') deck[2] = 'gather'
  if (machine === 'sky') deck[4] = 'respin'
  return { deck, axes: slots, charm: '' }
}
export const goals = ['wins', 'elites', 'bosses', 'feats', 'spirits', 'counters', 'evolutions'] as const
type Need = [(typeof goals)[number], number]
const names = {
  wins: '游历胜场',
  elites: '降伏精英',
  bosses: '击败首领',
  feats: '达成战功',
  spirits: '真灵出击',
  counters: '双克破招',
  evolutions: '部位进化',
}
const cardNeeds: Need[] = [
  ['wins', 1],
  ['wins', 3],
  ['elites', 1],
  ['feats', 2],
  ['bosses', 1],
  ['wins', 7],
  ['wins', 9],
  ['counters', 4],
  ['evolutions', 2],
  ['bosses', 2],
  ['wins', 15],
  ['wins', 14],
  ['bosses', 3],
  ['wins', 18],
  ['wins', 3],
  ['wins', 5],
  ['wins', 7],
  ['wins', 9],
]
const partNeeds: Need[] = [
  ['wins', 2],
  ['wins', 4],
  ['elites', 1],
  ['bosses', 1],
  ['bosses', 2],
  ['feats', 3],
  ['wins', 8],
  ['counters', 3],
  ['wins', 11],
  ['spirits', 4],
  ['bosses', 3],
  ['wins', 13],
  ['elites', 4],
  ['wins', 15],
  ['bosses', 3],
  ['evolutions', 4],
  ['wins', 17],
  ['wins', 18],
  ['bosses', 4],
  ['wins', 20],
]
const charmNeeds: Need[] = [
  ['wins', 2],
  ['elites', 1],
  ['bosses', 1],
  ['wins', 14],
  ['spirits', 5],
  ['bosses', 4],
]
export const needs: Record<string, Need> = {}
arcanaIds.forEach((id, i) => (needs[id] = cardNeeds[i]))
ascendedIds.forEach((id, i) => (needs[id] = partNeeds[i]))
charms.forEach(([id], i) => (needs[id] = charmNeeds[i]))
export const heirloomPoints = (l: Legacy) => Math.min(4, Math.floor(l.bosses / 2))
const native: Record<string, Need> = {
  bind: ['wins', 1],
  remake: ['wins', 2],
  blood: ['wins', 4],
  wild: ['elites', 1],
  pick: ['bosses', 1],
  triple: ['feats', 4],
  graft: ['evolutions', 1],
}
const basics = Object.values(initialSlots).flat()
export function requirement(id: string): Need | undefined {
  if (needs[id] || native[id]) return needs[id] || native[id]
  const p = parts[id]
  if (!p) return
  if (basics.includes(id))
    return p.axis === 'wing' ? ['bosses', 1] : p.axis === 'aura' ? ['bosses', 2] : undefined
  if (p.tier === 'evolved' || p.id === 'genesis') return
  return p.act === 3 ? ['bosses', 3] : p.act === 2 ? ['bosses', 2] : ['elites', 2]
}
export function reason(id: string, l: Legacy) {
  if (l.found.includes(id)) return ''
  const req = requirement(id)
  if (!req) return parts[id]?.tier === 'evolved' || id === 'genesis' ? '战中获得后收录' : ''
  return l[req[0]] >= req[1] ? '' : names[req[0]] + ' ' + l[req[0]] + ' / ' + req[1]
}
export const catalog = () => [
  ...Object.keys(cards).filter((id) => !cards[id].upgraded && cards[id].rarity !== 'special'),
  ...Object.keys(parts).filter((id) => parts[id].tier !== 'junk'),
  ...charms.map((c) => c[0]),
]
export function getLabel(id: string) {
  return parts[id]?.name ?? cards[id]?.name ?? charms.find((c) => c[0] === id)?.[1] ?? id
}
export const cardCap = (id: string) =>
  cards[id]?.rarity === 'starter' ? 3 : cards[id]?.rarity === 'rare' ? 1 : 2
export const minSlots = (axis: ReelAxisType, machine: string) =>
  axis === 'wing' || axis === 'aura' || machine === 'kunlun' ? 3 : 4
export const maxSlots = (axis: ReelAxisType, machine: string) =>
  axis === 'wing' || axis === 'aura' ? 5 : machines[machine].slots
export function gearError(g: Gear, machine: string, l: Legacy): string {
  if (!g || !Array.isArray(g.deck) || g.deck.length < 7 || g.deck.length > 12)
    return '起始牌库需保留 7 至 12 张'
  if (
    g.deck.some(
      (id) =>
        !cards[id] ||
        cards[id].upgraded ||
        cards[id].rarity === 'special' ||
        reason(id, l) ||
        g.deck.filter((d) => d === id).length > cardCap(id),
    )
  )
    return '牌张重复或尚未领悟'
  if (g.deck.filter((id) => cards[id].rarity === 'rare').length > 3) return '珍稀牌至多三张'
  if (g.charm && (!charms.some((c) => c[0] === g.charm) || reason(g.charm, l))) return '信物尚未获得'
  for (const a of axes) {
    const row = g.axes?.[a]
    if (!Array.isArray(row) || row.length < minSlots(a, machine) || row.length > maxSlots(a, machine))
      return '该轴槽位数超出机匣限制'
    const base = basicGear(machine).axes[a]
    if (
      row.some(
        (id) =>
          parts[id]?.axis !== a ||
          parts[id].tier === 'junk' ||
          (!base.includes(id) && reason(id, l)) ||
          row.filter((i) => i === id).length > (parts[id].tier === 'common' ? 2 : 1),
      )
    )
      return '部位重复或尚未领悟'
    if (row.filter((id) => !base.includes(id) && parts[id].tier !== 'common').length > 1)
      return '每轴限带一个额外珍稀或进化部位'
  }
  return ''
}
// Only the permanent deck and fitted slots count. Shop stock, offered prizes,
// temporary spells and cursed debris must never unlock a loadout option.
export function collectOwned(j: JourneyState, restoring = false) {
  const l = j.legacy
  if (!l || j.mode !== 'campaign') return
  const { deck, reels } = j.battle
  const held = new Set([...deck.map(baseCardId), ...reels.flatMap((r) => r.slots.map((s) => s.partId))])
  const ids = catalog().filter((id) => held.has(id) && !l.found.includes(id))
  const fresh = ids.filter((id) => reason(id, l))
  // A load must stay idempotent even before the first battle, where the
  // starting set is already available without an entry in found.
  const additions = restoring ? fresh : ids
  if (!additions.length) return
  j.legacy = { ...l, found: [...l.found, ...additions] }
  if (!restoring && fresh.length)
    j.growth = {
      gained: j.growth?.gained ?? 0,
      unlocks: Array.from(new Set([...(j.growth?.unlocks ?? []), ...fresh])),
    }
}

export function award(j: JourneyState, feat = false) {
  const b = j.battle,
    l = j.legacy!
  const rank = enemies[b.enemyId].rank
  const gained = rank === 'boss' ? 3 : rank === 'elite' ? 2 : 1
  const pool = catalog()
  const locked = pool.filter((id) => reason(id, l))
  if (feat) l.feats++
  l.wins++
  if (rank === 'boss') l.bosses++
  if (rank === 'elite') l.elites++
  if (!l.kills.includes(b.enemyId)) l.kills.push(b.enemyId)
  l.spirits += j.metrics.seal ?? 0
  l.counters += j.metrics.break ?? 0
  l.evolutions += j.metrics.evolve ?? 0
  j.points = (j.points ?? 0) + gained
  const evolved = j.growth?.gained === 0 ? j.growth.unlocks : []
  j.growth = { gained, unlocks: [...evolved, ...locked.filter((id) => !reason(id, l))] }
  collectOwned(j)
}

import type { SpeciesRecord } from './battleTypes'
import { speciesLore } from './progression'
export type Memorial = SpeciesRecord & { lore: string }
export function memorials(before: Record<string, Memorial> = {}, records: Record<string, SpeciesRecord>) {
  const book = { ...before }
  for (const r of Object.values(records)) {
    if (!r.isPromoted || !r.bonusTalentId) continue
    const key = 'custom:' + JSON.stringify([r.signatureHash, r.name, r.bonusTalentId])
    const old = book[key]
    const entry = {
      ...structuredClone(r),
      maxDamageDealt: Math.max(old?.maxDamageDealt ?? 0, r.maxDamageDealt),
      strikeCount: Math.max(old?.strikeCount ?? 0, r.strikeCount),
      bosses: Array.from(new Set([...(old?.bosses ?? []), ...(r.bosses ?? [])])),
    }
    // A later, weaker reincarnation must not replace the record-setting equipment.
    if (
      old &&
      (old.maxDamageDealt > r.maxDamageDealt ||
        (old.maxDamageDealt === r.maxDamageDealt && r.originSeed === undefined))
    ) {
      for (const key of [
        'marks',
        'leadElement',
        'casingId',
        'originSeed',
        'originTrial',
        'originRelics',
      ] as const)
        Object.assign(entry, { [key]: old[key] })
    }
    if ((old?.maxKillDamage ?? 0) > (r.maxKillDamage ?? 0)) {
      entry.maxKillDamage = old.maxKillDamage
      entry.bossName = old.bossName
    }
    book[key] = { ...entry, lore: speciesLore(entry) }
  }
  return book
}

export function scanRecipes(pool: Pick<Gear['axes'], 'head' | 'body' | 'tail'>) {
  const complete: string[] = [],
    close: string[] = []
  for (const r of Object.values(recipes)) {
    const missing = (['head', 'body', 'tail'] as const).filter(
      (a) =>
        !pool[a].some((id) =>
          r.requiredPartIds[a].some((base) => id === base || parts[id]?.parentId === base),
        ),
    )
    if (!missing.length) complete.push(r.name)
    if (missing.length === 1)
      close.push(r.name + '·缺' + r.requiredPartIds[missing[0]].map((id) => parts[id].name).join('/'))
  }
  return { complete, close }
}
export type Schemes = Record<string, ({ name: string; gear: Gear } | null)[]>
export const presetKey = 'shanhai.v6.schemes'
export function storePlan(
  book: Schemes,
  machine: string,
  index: number,
  label: string,
  gear: Gear,
  l: Legacy,
) {
  if (
    !Object.hasOwn(machines, machine) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index > 2 ||
    gearError(gear, machine, l)
  )
    return book
  const row = (book[machine] ?? [null, null, null]).slice()
  row[index] = { name: label.trim().slice(0, 10) || '方案' + '壹贰叁'[index], gear: structuredClone(gear) }
  return { ...book, [machine]: row }
}
