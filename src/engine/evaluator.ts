import { relay } from './mechanics'
import { hasEnchant } from '../data/equipment'
import { preview } from './resolution'
import { tactics } from '../data/duels'
import type { TrueSpiritRecipe } from '../types/game'
import { talentBonus, talents, type TalentId } from '../data/naming'
import { parts, recipes } from '../data'
import type { ElementType, GenusType, PartDefinition, ReelState } from '../types/game'
import type { BattleState, Formation } from './battleTypes'

export const cycle: Exclude<ElementType, 'wild'>[] = ['wood', 'fire', 'earth', 'metal', 'water']
const genera: Exclude<GenusType, 'wild'>[] = ['beast', 'scale', 'bird', 'deity', 'eldritch']
const core = ['head', 'body', 'tail'] as const

export function currentPart(reel: ReelState): PartDefinition {
  return parts[reel.slots[reel.currentIndex].partId]
}

export function available(r: ReelState) {
  return r.unlocked && r.brokenTurns === 0 && !r.slots[r.currentIndex]?.tempDisabledTurns
}

export function valid(r: ReelState) {
  return available(r) && (currentPart(r).tier !== 'junk' || r.tempWildThisTurn)
}

export function hasElement(reel: ReelState, element: ElementType) {
  const part = currentPart(reel)
  return (
    reel.tempWildThisTurn ||
    hasEnchant(reel.slots[reel.currentIndex], 'omni_pattern') ||
    part.element === 'wild' ||
    part.element === element
  )
}

export function hasGenus(reel: ReelState, genus: GenusType) {
  const part = currentPart(reel)
  return reel.tempWildThisTurn || part.genus === 'wild' || part.genus === genus || part.extraGenus === genus
}

// Scan reachable faces, not just the current stops. A blind turn hides
// stop positions, while a seal or a swallowed face removes a recipe option.
export function recipePool(state: BattleState) {
  const pool: Record<(typeof core)[number], string[]> = { head: [], body: [], tail: [] }
  for (const [i, axis] of core.entries()) {
    const r = state.reels[i]
    if (!r?.unlocked || r.brokenTurns) continue
    pool[axis] = r.slots.filter((slot) => !slot.tempDisabledTurns).map((slot) => slot.partId)
  }
  return pool
}

export function signature(reels: ReelState[]): string | undefined {
  const trio = reels.slice(0, 3)
  if (trio.length === 3 && trio.every((r) => valid(r) && currentPart(r).tier !== 'junk'))
    return trio.map((r) => currentPart(r).id).join('|')
}

export function matchesRecipe(trio: ReelState[], id: string) {
  let missing = 0
  return core.every((axis, index) => {
    const reel = trio[index]
    if (!reel || !valid(reel)) return false
    const accepted = recipes[id].requiredPartIds[axis]
    const part = currentPart(reel)
    if (accepted.includes(part.id) || (part.parentId && accepted.includes(part.parentId))) return true
    return reel.tempWildThisTurn && ++missing === 1
  })
}

export function spiritMultiplier(recipe: TrueSpiritRecipe, level: number) {
  const early = Math.min(level, tactics.fullGrowth)
  return (
    recipe.baseMult +
    (early - 1) * recipe.multPerLevel +
    Math.max(0, level - tactics.fullGrowth) * tactics.lateGrowth
  )
}

export type PureTrait = Exclude<ElementType | GenusType, 'wild'>
export const pureTraits: Record<PureTrait, { name: string; description: string }> = {
  metal: { name: '纯金', description: '无视半盾，基础攻 15% 穿盾' },
  wood: { name: '纯木', description: '下回多抽 1 张，随机 1 张减 1 费' },
  water: { name: '纯水', description: '总盾 ×1.35，全挡回 3 气运' },
  fire: { name: '纯火', description: '基础攻 80% 穿盾灼烧' },
  earth: { name: '纯土', description: '盾倍率上限 +1，漏伤减 25%' },
  beast: { name: '纯走兽', description: '基础攻 ×1.15' },
  scale: { name: '纯鳞虫', description: '基础盾 ×1.25，每 20 盾倍率 +0.1' },
  bird: { name: '纯羽禽', description: '下回多转 1 次' },
  deity: { name: '纯神魔', description: '下回灵气 +1' },
  eldritch: { name: '纯诡异', description: '独立 ×1.25，自损 4 气运' },
}

// The dominant affinity requires a natural majority. A tie or a broken
// core cannot invent a majority from a borrowed wildcard.
export function attuned(reels: ReelState[]) {
  const aura = reels[4]
  if (aura?.axis !== 'aura' || !valid(aura)) return false
  const core = reels
    .slice(0, 3)
    .filter(valid)
    .map((r) => currentPart(r).element)
  const i = cycle.findIndex((e) => core.filter((f) => f === e).length >= 2)
  if (i < 0) return false
  const element = cycle[i]
  const sky = currentPart(aura).element
  return (
    hasElement(aura, element) ||
    cycle[(i + 1) % cycle.length] === sky ||
    cycle[(i + cycle.length - 1) % cycle.length] === sky
  )
}

// Validate all three wildcard assignments together, never independently per edge.
export function evaluateFormation(state: BattleState): Formation {
  const trio = state.reels.slice(0, 3).map((r) => {
    if (!relay(state, r, 'omni_pattern', true)) return r
    const slots = r.slots.slice()
    slots[r.currentIndex] = { ...slots[r.currentIndex], extraEnchant: 'omni_pattern' }
    return { ...r, slots }
  })
  const key = signature(trio)
  const matched = [0, 1, 2]
  const lotus = state.relics.includes('lotus')
  const kin = trio.map((r) =>
    lotus && available(r) && currentPart(r).tier === 'junk' ? { ...r, tempWildThisTurn: true } : r,
  )
  if (trio.every(valid)) {
    const chaos = state.enemyId === 'chaos'
    const recipe = Object.values(recipes)
      .filter((recipe) => matchesRecipe(trio, recipe.id))
      .sort((a, b) => b.baseMult - a.baseMult)[0]
    if (recipe) {
      const level = state.spirits[recipe.id]?.level ?? 1
      const seal = chaos && state.stage === 1
      const baseMult = spiritMultiplier(recipe, level) * (seal ? 0.5 : 1)
      return {
        kind: 'spirit',
        name: recipe.name,
        recipeId: recipe.id,
        baseMult,
        matched,
        description: (seal ? '闭窍 · 古方基础倍率减半。' : '') + recipe.description,
      }
    }
    const species = key ? state.customSpecies[key] : undefined
    if (species?.isPromoted) {
      const gift = talents[species.bonusTalentId as TalentId]
      return {
        kind: 'custom',
        name: species.name,
        signature: key,
        baseMult: talentBonus.mult + (species.growth ?? 0),
        matched,
        description: (chaos ? '自创破沌 ×1.3' : '自创真灵') + ' · ' + (gift?.name ?? '冠名天赋'),
      }
    }
  }
  if (kin.every(valid)) {
    // A dual lineage can claim one elemental and one genus trait at once.
    const pure: PureTrait[] = []
    const element = cycle.find((e) => kin.every((reel) => hasElement(reel, e)))
    const genus = genera.find((g) => kin.every((reel) => hasGenus(reel, g)))
    if (element) pure.push(element)
    if (genus) pure.push(genus)
    if (pure.length)
      return {
        kind: 'pure',
        name: '纯血大妖',
        pure,
        baseMult: 3,
        matched,
        description: pure.map((id) => pureTraits[id].name + ' · ' + pureTraits[id].description).join('。'),
      }
    if (
      trio.every(valid) &&
      cycle.some((_, start) => trio.every((reel, i) => hasElement(reel, cycle[(start + i) % cycle.length])))
    ) {
      return {
        kind: 'cycle',
        name: '五行相生',
        baseMult: state.doubleCycle ? 5 : 2.5,
        matched,
        description: '五行递生，下回合多抽两张牌',
      }
    }
  }
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ]) {
    const a = kin[i],
      b = kin[j]
    if (!a || !b || !valid(a) || !valid(b)) continue
    if (
      cycle.some((e) => hasElement(a, e) && hasElement(b, e)) ||
      genera.some((g) => hasGenus(a, g) && hasGenus(b, g))
    ) {
      return {
        kind: 'pair',
        name: '同源异种',
        baseMult: 1.5,
        matched: [i, j],
        description: '相合两轴基础攻防提升 25%',
      }
    }
  }
  return {
    kind: 'mixed',
    name: '杂交凡种',
    baseMult: 1,
    matched: [],
    description: '同五行或同科属可提升倍率',
  }
}

// Inspect possible faces only. No PRNG calls or knowledge of the next draw.
function suspense(state: BattleState) {
  if (state.phase !== 'modify' || state.reels.some((r) => r.blinded)) return null
  const trio = state.reels.slice(0, 3)
  const candidates = trio.flatMap((r, i) =>
    r.unlocked && !r.locked && !r.brokenTurns && r.slots.some((slot) => !slot.tempDisabledTurns) ? [i] : [],
  )
  if (!candidates.length) return null
  if (trio.filter((r) => r.locked).length === 2) {
    const index = candidates[0],
      reel = trio[index]
    for (const [currentIndex, slot] of reel.slots.entries()) {
      if (slot.tempDisabledTurns) continue
      const simulated = trio.slice()
      simulated[index] = { ...reel, currentIndex }
      if (Object.keys(recipes).some((id) => matchesRecipe(simulated, id)))
        return { index, kind: 'recipe' } as const
      const key = signature(simulated)
      if (key && state.customSpecies[key]?.isPromoted) return { index, kind: 'custom' } as const
    }
  }
  const now = preview(state)
  if (
    (!now.clash.lethal && state.hp * 10 >= state.maxHp * 3) ||
    !now.clash.incoming ||
    now.clash.advantage.length !== 1
  )
    return null
  for (const index of candidates) {
    const reel = trio[index]
    for (const [currentIndex, slot] of reel.slots.entries()) {
      if (slot.tempDisabledTurns || currentIndex === reel.currentIndex) continue
      const reels = state.reels.slice()
      reels[index] = { ...reel, currentIndex }
      if (state.enemyId !== 'fox' && !hasElement(reels[index], now.clash.weakTo)) continue
      const result = preview({ ...state, reels })
      if (result.clash.interrupted && !result.clash.lethal) return { index, kind: 'counter' } as const
    }
  }
  return null
}

export function suspenseAxis(state: BattleState): number | null {
  return suspense(state)?.index ?? null
}
export function suspenseKind(state: BattleState) {
  return suspense(state)?.kind ?? null
}
