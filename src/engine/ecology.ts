import { parts, relics } from '../data'
import type { ElementType, SlotEnchantType } from '../types/game'
import { speciesLore } from './progression'
import type { SpeciesRecord } from './battleTypes'
import type { Legacy } from './legacy'
import type { JourneyState, RouteNode } from './journey'
import type { Trio } from './shareCode'
import { pick, randInt } from './rng'

export type ReleasedBeastRecord = {
  id: string
  name: string
  partIds: Trio<string>
  enchants: Trio<SlotEnchantType>
  talentId: string
  leadElement: ElementType
  maxDamage: number
  loreText: string
  createdAt: number
  defeatedCount: number
  enabled: boolean
}
export function releasable(j: JourneyState) {
  const allowed =
    (j.mode === 'campaign' &&
      !j.daily &&
      j.scene === 'ending' &&
      j.battle.phase === 'won' &&
      j.battle.rival?.kind !== 'duel') ||
    (j.mode === 'tower' && Math.max(j.wins, j.floor) >= 8 && (j.scene === 'tower' || j.scene === 'ending'))
  return allowed ? Object.values(j.battle.customSpecies).filter((r) => r.isPromoted && r.bonusTalentId) : []
}
export function release(l: Legacy, j: JourneyState, r: SpeciesRecord, createdAt: number): Legacy {
  if (!releasable(j).includes(r)) return l
  const id = j.initialSeed + '-' + r.signatureHash + '-' + r.name
  const list = l.releasedBeasts ?? []
  if (list.some((x) => x.id === id)) return l
  const record: ReleasedBeastRecord = {
    id,
    name: r.name,
    partIds: [...r.partIds],
    enchants: r.marks ?? ['none', 'none', 'none'],
    talentId: r.bonusTalentId!,
    leadElement: r.leadElement ?? parts[r.partIds[0]].element,
    maxDamage: r.maxDamageDealt,
    loreText: speciesLore(r),
    createdAt,
    defeatedCount: 0,
    enabled: true,
  }
  return { ...l, releasedBeasts: [record, ...list].slice(0, 12) }
}
export function selectBeast(j: JourneyState) {
  const active = j.legacy?.releasedBeasts?.filter((x) => x.enabled)
  if (j.daily || !active?.length) return
  const rng = { seed: j.initialSeed ^ 0x6c0927 }
  j.wanderer = structuredClone(pick(rng, active))
  if (j.battle.trial >= 1 && randInt(rng, 5) === 0) j.invasionAct = 2 + randInt(rng, 2)
}
export function populate(j: JourneyState) {
  const w = j.wanderer
  if (!w) return
  const rng = { seed: j.initialSeed ^ Math.imul(j.act, 0x15bfac1) }
  const rows = j.map.flat()
  if (j.invasionAct === j.act) {
    const targets = rows.filter((n) => n.kind === 'elite')
    if (targets.length) {
      const n = pick(rng, targets)
      n.invasion = w.name
      n.enemyId = 'gudiaoElite'
    }
  }
  for (const n of rows)
    if (n.kind === 'event' && !n.reunion && !j.echoes?.includes(n.story!) && randInt(rng, 4) === 0)
      n.friendly = w.name
}
export const climates = {
  fire: ['焦土火脉', '火部位基础攻 +30%，水部位基础盾 −30%'],
  water: ['大泽水脉', '水与鳞虫蜕变进度翻倍，全挡回春 3'],
  metal: ['金石肃杀', '铸炉市价八折，精英护甲与护体解除'],
  wood: ['枯木逢春', '奇遇回春 12，入战首回多抽一张'],
} as const
export type Climate = keyof typeof climates
export function spread(j: JourneyState, element?: ElementType) {
  if (!element || j.mode !== 'campaign') return
  j.recentDominantElements = [...(j.recentDominantElements ?? []).slice(-1), element]
  if (
    !(element in climates) ||
    j.recentDominantElements[0] !== element ||
    j.recentDominantElements.length < 2
  )
    return
  const type = element as Climate
  const rng = { seed: j.initialSeed ^ Math.imul(j.wins, 0x213def) }
  const upcoming = j.map.slice(j.step).flat()
  const eligible = upcoming.filter((n) =>
    type === 'metal'
      ? n.kind === 'forge' || n.kind === 'elite'
      : type === 'wood'
        ? n.kind === 'event' || n.kind === 'normal'
        : n.kind === 'normal' || (n.path === 'water' && n.kind === 'elite'),
  )
  if (type === 'wood') eligible.sort((a, b) => Number(b.kind === 'event') - Number(a.kind === 'event'))
  for (const node of eligible.slice(0, 2)) node.climate = type
  const event = upcoming.find(
    (n) => n.kind === 'event' && !n.reunion && !n.friendly && !j.echoes?.includes(n.story!),
  )
  if (event && (type === 'fire' || type === 'water') && randInt(rng, 2) === 0) event.hidden = type
  if (eligible.length || event?.hidden) j.ecoPulse = { type, wins: j.wins }
}
export function landTitle(n: RouteNode) {
  if (n.invasion) return '宿业拦路 · ' + n.invasion
  if (n.friendly) return '旧灵重逢'
  if (n.hidden) return n.hidden === 'fire' ? '旱魃求雨' : '归墟潮汐'
  if (n.climate) return climates[n.climate][0]
}
export function sacrifices(j: JourneyState) {
  return j.battle.reels.flatMap((r) =>
    r.slots.filter(
      (t) =>
        parts[t.partId].element === 'fire' && r.slots.some((x) => x !== t && parts[x.partId].tier !== 'junk'),
    ),
  )
}
export const artifacts = (j: JourneyState) =>
  Object.keys(relics).filter(
    (id) => ['boss', 'elite'].includes(relics[id].rarity) && !j.battle.relics.includes(id),
  )
