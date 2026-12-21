import { tactics } from '../data/duels'
import type { TrueSpiritRecipe } from '../types/game'
import { talentBonus } from '../data/naming'
import { parts, recipes } from '../data'
import type { ElementType, GenusType, PartDefinition, ReelState } from '../types/game'
import type { BattleState, Formation } from './battleTypes'

const cycle: ElementType[] = ['wood', 'fire', 'earth', 'metal', 'water']
const genera: GenusType[] = ['beast', 'scale', 'bird', 'deity', 'eldritch']
const core = ['head', 'body', 'tail'] as const

export function currentPart(reel: ReelState): PartDefinition {
  return parts[reel.slots[reel.currentIndex].partId]
}

export function available(r: ReelState) {
  return r.unlocked && r.brokenTurns === 0 && !r.slots[r.currentIndex]?.tempDisabledTurns
}

export function valid(r: ReelState) {
  return available(r) && currentPart(r).tier !== 'junk'
}

export function hasElement(reel: ReelState, element: ElementType) {
  const part = currentPart(reel)
  return (
    reel.tempWildThisTurn ||
    reel.slots[reel.currentIndex].enchant === 'omni_pattern' ||
    part.element === 'wild' ||
    part.element === element
  )
}

export function hasGenus(reel: ReelState, genus: GenusType) {
  const part = currentPart(reel)
  return reel.tempWildThisTurn || part.genus === 'wild' || part.genus === genus || part.extraGenus === genus
}

export function signature(reels: ReelState[]): string | undefined {
  const trio = reels.slice(0, 3)
  if (trio.length === 3 && trio.every(valid)) return trio.map((r) => currentPart(r).id).join('|')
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

// Validate all three wildcard assignments together, never independently per edge.
export function evaluateFormation(state: BattleState): Formation {
  const trio = state.reels.slice(0, 3)
  const key = signature(trio)
  const matched = [0, 1, 2]
  if (key) {
    if (state.enemyId !== 'chaos' || state.stage !== 1) {
      const recipe = Object.values(recipes)
        .filter((recipe) => matchesRecipe(trio, recipe.id))
        .sort((a, b) => b.baseMult - a.baseMult)[0]
      if (recipe) {
        const level = state.spirits[recipe.id]?.level ?? 1
        const baseMult = spiritMultiplier(recipe, level)
        return {
          kind: 'spirit',
          name: recipe.name,
          recipeId: recipe.id,
          baseMult,
          matched,
          description: recipe.description,
        }
      }
    }
    const species = state.customSpecies[key]
    if (species?.isPromoted) {
      return {
        kind: 'custom',
        name: species.name,
        signature: key,
        baseMult: talentBonus.mult + (species.growth ?? 0),
        matched,
        description: '自创真灵，发动冠名天赋',
      }
    }
    const sameElement = cycle.some((e) => trio.every((reel) => hasElement(reel, e)))
    const sameGenus = genera.some((g) => trio.every((reel) => hasGenus(reel, g)))
    if (sameElement || sameGenus) {
      const bonus = trio.every((r) => hasElement(r, 'fire'))
        ? '，另加二十灼烧'
        : trio.every((r) => hasGenus(r, 'beast'))
          ? '，基础攻击提升 15%'
          : ''
      return {
        kind: 'pure',
        name: '纯血大妖',
        baseMult: 3,
        matched,
        description: (sameElement ? '五行同气' : '同科共鸣') + bonus,
      }
    }
    if (
      cycle.some((_, start) => trio.every((reel, i) => hasElement(reel, cycle[(start + i) % cycle.length])))
    ) {
      return {
        kind: 'cycle',
        name: '五行相生',
        baseMult: 2.5,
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
    const a = trio[i],
      b = trio[j]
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

// A suspense spin is possible only when an unlocked slot can actually finish
// the recipe. This scans candidate slots without consuming random numbers.
export function suspenseAxis(state: BattleState): number | null {
  if (state.reels.some((r) => r.blinded)) return null
  const trio = state.reels.slice(0, 3)
  if (trio.filter((r) => r.locked).length !== 2 || (state.enemyId === 'chaos' && state.stage === 1))
    return null
  const index = trio.findIndex((r) => !r.locked)
  const reel = trio[index]
  if (!reel || reel.brokenTurns > 0) return null
  return reel.slots.some((_, currentIndex) => {
    const simulated = trio.slice()
    simulated[index] = { ...reel, currentIndex }
    return Object.keys(recipes).some((id) => matchesRecipe(simulated, id))
  })
    ? index
    : null
}
