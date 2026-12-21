import type { VisualEvent } from './battleTypes'
import type { JourneyState, RouteNode } from './journey'

export type StopRecord = Pick<
  RouteNode,
  'kind' | 'story' | 'enemyId' | 'lane' | 'path' | 'sigil' | 'reunion'
> & { step?: number }
type Volume = { act: number; stops: StopRecord[] }
type BestStrike = {
  marks?: import('./shareCode').Trio<import('../types/game').SlotEnchantType>
  ids: string[]
  broken: boolean
  name: string
  damage: number
  enemyId: string
  spirit?: string
  act: number
  step: number
  relics: string[]
}

export type RunScroll = {
  turns: number
  last?: BestStrike
  best?: BestStrike
  volumes: Volume[]
  unlocks: string[]
}
const scroll = (j: JourneyState): RunScroll => j.scroll ?? { turns: 0, unlocks: [], volumes: [] }

// Store only the selected stops when a volume closes. Never replay the
// generator, which may have different return events or future route rules.
export function traversed(j: JourneyState): Volume[] {
  const stops = j.map.slice(0, j.step).flatMap((row, i) => {
    const chosen = row[j.trail?.[i] ?? -1] ?? (row.length === 1 ? row[0] : undefined)
    if (!chosen) return []
    const { next, ...visited } = chosen
    return [{ ...visited, step: i + 1 }]
  })
  return [...scroll(j).volumes, { act: j.act, stops }]
}
export function closeVolume(j: JourneyState) {
  j.scroll = { ...scroll(j), volumes: traversed(j) }
}

export function inscribeStrike(j: JourneyState, hit: Extract<VisualEvent, { type: 'strike' }>) {
  if (j.mode !== 'campaign' && j.mode !== 'sandbox') return
  const record = scroll(j)
  const { battle: b } = j
  const { hpDamage, formation } = hit.result
  // Capture the physical lineup *before* evolution, resurrection and cleanup.
  // An old event without the snapshot can still render the active equipment.
  const last = {
    ...(hit.lineup?.marks ? { marks: hit.lineup.marks } : {}),
    ids: hit.lineup?.ids ?? b.reels.map((r) => r.slots[r.currentIndex].partId),
    broken: hit.lineup?.broken ?? b.reels[0].brokenTurns > 0,
    name: formation.name,
    damage: hpDamage,
    enemyId: b.enemyId,
    spirit: formation.recipeId,
    act: j.act,
    step: j.step,
    relics: hit.lineup?.relics ?? b.relics.slice(),
  }
  const best = record.best && record.best.damage >= hpDamage ? record.best : last
  j.scroll = { ...record, turns: record.turns + 1, best, last }
}

export function inscribeNew(j: JourneyState, ids: string[]) {
  if (!ids.length || !['campaign', 'sandbox'].includes(j.mode)) return
  const record = scroll(j)
  j.scroll = { ...record, unlocks: Array.from(new Set([...record.unlocks, ...ids])) }
}

// Growth banners expire on travel. Copy each actual unlock to the run before
// that happens, including choices in shops, mutations and the last boss loot.
export function inscribeFinds(j: JourneyState) {
  if (!j.legacy || j.mode !== 'campaign') return
  const fresh = j.growth?.unlocks ?? []
  const held = j.legacy.treasures ?? []
  const treasures = j.battle.relics.filter((id) => !held.includes(id))
  if (!fresh.length && !treasures.length) return
  if (treasures.length) j.legacy = { ...j.legacy, treasures: [...held, ...treasures] }
  inscribeNew(j, [...fresh, ...treasures.map((id) => 'relic:' + id)])
}
