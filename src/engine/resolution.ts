import { rootFactor, rootHealing } from './roots'
import { matchup, project } from './clash'
import { anchored, pressure, pressureFactor } from './pressure'
import { charm } from './controls'
import { bossRules } from '../data/bossRules'
import { talentBonus } from '../data/naming'
import { cards, relics } from '../data'
import type { BattleState, Preview } from './battleTypes'
import { available, currentPart, evaluateFormation, hasElement, hasGenus, valid } from './evaluator'
import { noBonus } from './setup'

// A single strike cannot bypass a new phase of the hidden boss.
export function phaseFloor(state: BattleState): number {
  if (state.enemyId !== 'chaos') return 0
  const factor = state.trial >= 5 ? 1.2 : 1
  if (state.stage === 1) return Math.round(bossRules.mirrorHealth * factor)
  if (state.stage === 2 && state.trial >= bossRules.thirdStageTrial)
    return Math.round(bossRules.finalHealth * factor)
  return 0
}

// Calculates a receipt without touching combat state. Effects that last into
// the next turn are committed only by the reducer, never by hovering a card.
export function resolveAttack(state: BattleState, shadow = false) {
  const { reels, enemyId, spell } = state
  const formation = evaluateFormation(state)
  const { kind, recipeId } = formation
  const duel = matchup(state, kind)
  const trio = reels.slice(0, 3)
  const axes = reels.filter(available)
  const next = noBonus()
  if (!shadow && spell.bank) {
    for (const key of ['energy', 'draws', 'spins', 'locks'] as const) next[key] += spell.bank[key] ?? 0
  }
  if (state.reversed) axes.reverse()
  const devoured = recipeId === 'taotie' ? state.enemyShield : 0
  let baseAttack = spell.attack + devoured
  let baseShield = spell.shield
  let mult = formation.baseMult + state.bonusMult + spell.mult
  let xMult = 1,
    shieldX = 1,
    healing = 0,
    selfDamage = 0,
    curse = 0,
    pierce = false
  const counts: Record<string, number> = {}
  if (spell.triple) counts.head = Number(cards.triple.params!.extra)
  const repeats = (r: (typeof axes)[number]) => (r.slots[r.currentIndex].enchant === 'crimson_gold' ? 2 : 1)
  for (const r of axes) {
    for (const effect of currentPart(r).effects) {
      if (effect.action === 'retrigger_axis' && effect.targetAxis) {
        const target = effect.targetAxis
        counts[target] = (counts[target] ?? 0) + effect.value * repeats(r)
      }
    }
  }

  if (recipeId === 'fuzhu') {
    next.weak = true
    healing += state.campaign ? 4 : 8
  }
  if (recipeId === 'fox') {
    next.spins += 2
    next.discount++
  }
  if (kind === 'cycle') next.draws += 2
  const talent = formation.signature && state.customSpecies[formation.signature]?.bonusTalentId
  if (talent === 'soul') {
    next.energy += talentBonus.energy
    next.draws += talentBonus.cards
  }
  for (const reel of axes) {
    const part = currentPart(reel)
    const slot = reel.slots[reel.currentIndex]
    let factor = kind === 'pair' && formation.matched.includes(reels.indexOf(reel)) ? 1.25 : 1
    if (reel.locked && spell.bind) factor *= Number(cards.bind.params!.factor)
    if (enemyId === 'xingtian' && reels[0].brokenTurns && reel.axis === 'body') factor *= 2
    const pathBonus =
      state.path === 'fire' ? (part.element === 'fire' ? 1.2 : part.element === 'water' ? 0.7 : 1) : 1
    const taiji = state.relics.includes('taiji') && part.tier !== 'junk' ? 5 * spell.respins : 0
    const copy = axes.find((r) => r.axis === reel.copiedEffectsFrom)
    const effects = copy ? part.effects.concat(currentPart(copy).effects) : part.effects
    const triggers = repeats(reel) + (counts[reel.axis] ?? 0)
    for (let n = 0; n < triggers; n++) {
      // Slot investments, temporary attack and independent factors are paid once.
      // Extra triggers replay the creature, not the whole forge.
      const slotActive = !state.campaign || n === 0
      baseAttack += Math.floor(
        (part.baseAttack + (slotActive ? slot.permAttackBonus + taiji : 0)) * factor * pathBonus,
      )
      baseShield += Math.floor((part.baseShield + (slotActive ? slot.permShieldBonus : 0)) * factor)
      mult += part.addMult + (slotActive ? slot.permMultBonus : 0)
      if (slotActive) xMult *= part.xMult ?? 1
      for (const { action, value, trigger } of effects) {
        if (trigger !== 'on_resolve') continue
        switch (action) {
          case 'draw_card':
            next.draws += value
            break
          case 'gain_energy_next_turn':
            next.energy += value
            break
          case 'discount_card':
            next.singleDiscount += value
            break
          case 'extra_lock':
            next.locks += value
            break
          case 'self_damage':
            selfDamage += value
            break
          case 'heal_hp':
            healing += value
            break
          case 'convert_shield_to_mult':
            mult += baseShield * value
            break
          case 'consume_all_shield_for_mult':
            mult += baseShield * value
            baseShield = 0
            break
          case 'weaken_enemy_and_curse':
            next.weak = true
            curse += value
            break
          case 'eldritch_mult':
            mult += value * axes.filter((r) => valid(r) && hasGenus(r, 'eldritch')).length
            break
          case 'pierce':
            pierce = true
            break
        }
      }
    }
  }
  if (!shadow) {
    xMult *= rootFactor(state, formation)
    healing += rootHealing(state)
  }
  const fire = kind === 'pure' && trio.every((r) => hasElement(r, 'fire'))
  if (kind === 'pure' && !fire && trio.every((r) => hasGenus(r, 'beast')))
    baseAttack = Math.floor((baseAttack * 115) / 100)
  const spirit = kind === 'spirit' || kind === 'custom'
  for (const id of state.relics) {
    if ((id === 'xuanyuan' && (spirit || kind === 'pure')) || (id === 'scroll' && spirit)) {
      xMult *= relics[id].xMult ?? 1
    }
  }
  // In the campaign Qiongqi can see through a painted disguise. An
  // actual eldritch body part (including a dual-genus mutation) still works.
  const evil = axes.some((r) => {
    if (!valid(r)) return false
    if (!state.campaign || enemyId !== 'qiongqi') return hasGenus(r, 'eldritch')
    const part = currentPart(r)
    return part.genus === 'eldritch' || part.extraGenus === 'eldritch'
  })
  if (enemyId === 'qiongqi' && (evil || kind === 'mixed')) xMult *= 1.8
  const time = enemyId !== 'zhuyin' ? 1 : state.daylight ? bossRules.dayDamage : bossRules.nightDamage
  xMult *= time * (shadow ? 1 : duel.factor)
  if (enemyId === 'zhuyin') shieldX = state.daylight ? 0 : bossRules.nightShield
  mult = Number(mult.toFixed(6))
  xMult = Number(xMult.toFixed(6))
  const trueDamage = Math.round(
    ((recipeId === 'yinglong' ? Math.round(baseAttack * 0.4) * 2 : 0) + (fire ? 20 : 0) + state.curse) * time,
  )
  // Round final damage to the nearest integer: 122 × 5.8 × 1.3 → 920.
  const hit = () => Math.round(baseAttack * mult * xMult + 1e-8) + trueDamage
  const shieldMult = shadow ? mult : Math.min(mult, duel.shieldCap ?? mult)
  const guard = (hit: number) =>
    Math.floor(
      (baseShield * shieldMult + (talent === 'armor' ? Math.floor(hit * talentBonus.armor) : 0)) * shieldX +
        1e-8,
    )
  const lawMet =
    state.law === 'shield' ? guard(hit()) >= bossRules.lawShield : state.law === 'cycle' && kind === 'cycle'
  if (!shadow && state.campaign && enemyId === 'luwu' && state.turn === 1) {
    duel.ward = lawMet ? 0 : Math.floor(state.enemyMaxHp / 2)
  }
  if (lawMet) xMult *= 2
  if (!shadow) xMult *= pressureFactor(state, lawMet, duel.interrupted, kind)
  const grounded = !shadow && state.campaign && enemyId === 'chaos' && state.stage > 1 && anchored(state)
  const stunned = grounded || lawMet || (!shadow && duel.interrupted)
  const damage = hit()
  const shield = guard(damage)
  const added =
    enemyId === 'qiongqi' && !evil && (kind === 'pure' || recipeId === 'fuzhu' || recipeId === 'yinglong')
      ? Math.floor(damage * 0.4)
      : 0
  const enemyShield = state.enemyShield - devoured + added
  const blocked = pierce ? 0 : Math.min(enemyShield, damage - trueDamage)
  const pivot =
    state.campaign && enemyId === 'xingtian' && state.stage === 1 ? Math.floor(state.enemyMaxHp / 2) : 0
  const floor = shadow ? 0 : Math.max(phaseFloor(state), duel.ward, pivot)
  const terrain = shadow
    ? { recoil: 0, volleys: 0 }
    : pressure(state, { damage, kind, evil, lawMet, counters: duel.advantage.length })
  selfDamage += terrain.recoil
  const receipt: Omit<Preview, 'clash'> = {
    formation,
    baseAttack,
    baseShield,
    mult,
    xMult,
    damage,
    shield,
    healing,
    selfDamage,
    devoured,
    trueDamage,
    hpDamage: floor ? Math.min(damage - blocked, Math.max(0, state.enemyHp - floor)) : damage - blocked,
    enemyShieldAfter: enemyShield - blocked,
    stunned,
    lawMet,
  }
  const result: Preview = { ...receipt, clash: project(state, duel, receipt, next.weak, floor, terrain) }
  return { result, next, curse }
}

export function preview(state: BattleState): Preview {
  if (state.enemyId === 'fox') {
    const projected = structuredClone(state)
    charm(projected, [])
    return resolveAttack(projected).result
  }
  return resolveAttack(state).result
}
