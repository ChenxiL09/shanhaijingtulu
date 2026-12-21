import { relay } from './mechanics'
import { hasEnchant } from '../data/equipment'
import { epithets, gazetteer, spiritGoal, talentBonus, talents, type TalentId } from '../data/naming'
import { shuffle } from './rng'
export { spiritGoal, talents, speciesNameLimit } from '../data/naming'
import { enemies, machines, parts, recipes } from '../data'
import type { BattleState, Preview, VisualEvent, SpeciesRecord } from './battleTypes'
import { currentPart, hasElement, hasGenus, matchesRecipe, signature, valid } from './evaluator'
import type { ElementType, GenusType, EvolutionBranch, ReelSlotInstance } from '../types/game'

export function evolutionGoal(state: BattleState, branch: EvolutionBranch) {
  return Math.max(
    1,
    branch.requiredCount -
      Number(state.arts?.includes('molt') ?? false) -
      machines[state.machineId].evolutionDiscount +
      Number(state.trial >= 10),
  )
}

export function nearestBranch(state: BattleState, slot: ReelSlotInstance) {
  return parts[slot.partId].evolutions
    ?.map((branch) => {
      const goal = evolutionGoal(state, branch)
      const count = slot.evolutionProgress[branch.targetPartId] ?? 0
      return { branch, count, goal }
    })
    .sort((a, b) => b.count / b.goal - a.count / a.goal)[0]
}

export function advanceEvolution(state: BattleState, slot: ReelSlotInstance, steps: number) {
  const target = nearestBranch(state, slot)
  if (!target || !(steps > 0)) return
  const id = target.branch.targetPartId
  slot.evolutionProgress[id] = target.count + steps
  if (slot.evolutionProgress[id] >= target.goal) {
    slot.partId = id
    return id
  }
}

function speciesName(ids: string[]) {
  return ids.map((id) => epithets[id] ?? parts[id].name.replace(/[首身躯尾]$/, '')).join('')
}

export function speciesLore(record: SpeciesRecord): string {
  // A stable place for each species without consuming any game randomness.
  let hash = 0
  for (const char of record.signatureHash) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  const { directions, distances, mountains } = gazetteer
  const origin =
    '又' +
    directions[hash % directions.length] +
    distances[hash % distances.length] +
    '里，曰' +
    mountains[hash % mountains.length] +
    '，有兽焉，'
  const features = record.partIds.map((id) => parts[id].loreFragment).join('，')
  const kill = record.bossName
    ? '，曾以' + (record.maxKillDamage ?? record.maxDamageDealt) + '之威败' + record.bossName
    : ''
  return origin + features + '，名曰【' + record.name + '】' + kill + '。'
}

const legacyTalents = ['soul', 'blood', 'armor'] as const
const talentPool = Object.keys(talents) as TalentId[]

// A separate random stream keeps rolls and loot stable. Store the exact
// offer when the creature earns its name, including on a victory strike.
function drawTalents(seed: number, key: string) {
  for (const glyph of key) seed = Math.imul(seed ^ glyph.charCodeAt(0), 16777619) >>> 0
  return shuffle({ seed }, talentPool).slice(0, 3)
}

export function offeredTalents(state: BattleState): readonly TalentId[] {
  if (!state.pendingSpecies) return []
  // A save made at the naming altar before v1 still offers its original three choices.
  return state.pendingTalents ?? legacyTalents
}

function recordSpecies(state: BattleState, result: Preview) {
  const { recipeId } = result.formation
  const victory = state.enemyHp <= 0
  if (recipeId) {
    const spirit = (state.spirits[recipeId] ??= { level: 1, uses: 0 })
    spirit.uses++
    if (victory || spirit.uses >= spiritGoal) {
      spirit.level++
      spirit.uses = 0
    }
    return
  }
  const key = signature(state.reels)
  if (!key || Object.keys(recipes).some((id) => matchesRecipe(state.reels, id))) return
  const partIds = key.split('|') as [string, string, string]
  const record = (state.customSpecies[key] ??= {
    signatureHash: key,
    name: speciesName(partIds),
    partIds,
    strikeCount: 0,
    isPromoted: false,
    maxDamageDealt: 0,
  })
  if (result.damage >= record.maxDamageDealt) {
    record.marks = state.reels
      .slice(0, 3)
      .map((r) => r.slots[r.currentIndex].enchant) as import('./shareCode').Gene['enchants']
    record.leadElement = result.flow.element
    record.casingId = state.machineId
    record.originTrial = state.trial
    record.originRelics = [...state.relics]
  }
  record.strikeCount++
  if (victory && enemies[state.enemyId].rank === 'boss')
    record.bosses = Array.from(new Set([...(record.bosses ?? []), state.enemyId]))
  if (victory && result.damage >= (record.maxKillDamage ?? 0)) {
    record.bossName = enemies[state.enemyId].name
    record.maxKillDamage = result.damage
  }
  record.maxDamageDealt = Math.max(record.maxDamageDealt, result.damage)
  if (record.bonusTalentId === 'blood') record.growth = (record.growth ?? 0) + talentBonus.growth
  if (record.bonusTalentId === 'ash' && state.spell.discards) {
    const gain = state.spell.discards * talentBonus.ash
    record.ashAttack = (record.ashAttack ?? 0) + gain
    state.log.unshift(record.name + ' · 焚简饲灵，永久攻 +' + gain)
  }
  if (
    !record.isPromoted &&
    record.strikeCount >=
      Math.max(2, machines[state.machineId].promotionCount - Number(state.arts?.includes('kin') ?? false))
  ) {
    state.pendingSpecies = key
    state.pendingTalents = drawTalents(state.seed, key)
  }
}

export function recordStrike(state: BattleState, result: Preview, events: VisualEvent[]) {
  recordSpecies(state, result)
  const { reels } = state
  // Compute every condition against the original line-up before changing any part.
  const changes: { index: number; id: string }[] = []
  reels.forEach((r, index) => {
    if (!valid(r)) return
    const part = currentPart(r)
    const slot = r.slots[r.currentIndex]
    if (relay(state, r, 'taichu_ink')) {
      slot.permAttackBonus++
      slot.permShieldBonus += 0.5
    }
    if (hasEnchant(slot, 'taichu_ink')) {
      slot.permAttackBonus += 2
      slot.permShieldBonus += 1
    }
    if (result.formation.recipeId === 'qilin') {
      slot.permAttackBonus += 3
      slot.permShieldBonus += 2
    }
    const others = reels.filter((other) => other !== r && valid(other))
    for (const branch of part.evolutions ?? []) {
      const { targetPartId: id, conditionType, conditionParam } = branch
      const values = Array.isArray(conditionParam) ? conditionParam : []
      let n = 0
      switch (conditionType) {
        case 'pure_beast':
          n = +(result.formation.kind === 'pure' && reels.slice(0, 3).every((s) => hasGenus(s, 'beast')))
          break
        case 'kill':
          n = +(state.enemyHp <= 0)
          break
        case 'combo_pure_or_cycle':
          n = +['pure', 'cycle'].includes(result.formation.kind)
          break
        case 'single_hit_over':
          n = +(result.damage > Number(conditionParam))
          break
        case 'single_shield_over':
          n = +(result.shield >= Number(conditionParam))
          break
        case 'synergy_with_elements':
          n = +others.some((s) => values.some((e) => hasElement(s, e as ElementType)))
          break
        case 'synergy_with_genus':
          n = +others.some((s) => values.some((g) => hasGenus(s, g as GenusType)))
          break
        case 'discard_or_exhaust_count':
          n = state.spell.discards
          break
      }
      if (n === 0) continue
      const progress = slot.evolutionProgress
      progress[id] =
        (progress[id] ?? 0) +
        n *
          (state.path === part.element ||
          (state.climate === 'water' &&
            (part.element === 'water' || part.genus === 'scale' || part.extraGenus === 'scale'))
            ? 2
            : 1) +
        Number(state.turn === 1 && state.relics.includes('cocoon'))
      if (progress[id] >= evolutionGoal(state, branch)) {
        changes.push({ index, id })
        break
      }
    }
  })
  for (const { index, id } of changes) {
    const reel = reels[index]
    reel.slots[reel.currentIndex].partId = id
    events.push({ type: 'evolve', reel: index, partId: id }, { type: 'seal', text: parts[id].name })
  }
}
