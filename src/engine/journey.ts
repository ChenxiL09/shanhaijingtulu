import {
  selectBeast,
  populate,
  spread,
  artifacts,
  sacrifices,
  type Climate,
  type ReleasedBeastRecord,
} from './ecology'
import { assignHazard } from './hazards'
import { summon } from './duels'
import { draw } from './setup'
import { hasEnchant, setPrimary } from '../data/equipment'
import { placeVisitor, meeting, type Visitor } from './reunion'
import { dailyFor, grantDaily, type Daily } from './daily'
import {
  award,
  blankLegacy,
  collectOwned,
  gearError,
  heirloomPoints,
  needs,
  reason,
  type Legacy,
  type Gear,
} from './legacy'
import { canLearn, nodes } from './roots'
import { closeVolume, inscribeFinds, inscribeNew, inscribeStrike, type RunScroll } from './scroll'
import type { BattleState, VisualEvent } from './battleTypes'
import { trialBattle, track, settleChallenge, featEarned, type Metrics } from './challenges'
import { enterGate, towerReward, learnStar } from './tower'
import { challenges } from '../data/challenges'
export { challengeGoal } from './challenges'
import type { SlotEnchantType, ReelState, ReelSlotInstance } from '../types/game'
import { basicGear } from './legacy'
import {
  baseCardId,
  upgradeId,
  isUpgradeable,
  cards,
  enemies,
  parts,
  rules,
  initialSlots,
  enchants,
  relics,
} from '../data'
import {
  blessings,
  boonsFor,
  gauntlet,
  offerings,
  spoils,
  wildlife,
  chapters,
  pathRules,
  stories,
  returningStories,
  originalStories,
  prices,
  type Boon,
} from '../data/journey'
import { createBattle, nextBattle, startReel } from './combatReducer'
import { evolutionGoal } from './progression'
import { pick, shuffle, randInt } from './rng'

export interface JourneyConfig {
  daily?: boolean
  visitor?: Visitor
  legacy?: Legacy
  gear?: Gear
  seed: number
  mode?: 'campaign' | 'sandbox' | 'challenge' | 'tower'
  level?: number
  autoBless?: boolean
  machineId?: string
  trial?: number
}

type Scene =
  | 'battle'
  | 'reward'
  | 'map'
  | 'blessing'
  | 'forge'
  | 'altar'
  | 'event'
  | 'secret'
  | 'expand'
  | 'tower'
  | 'ending'
type Stop = 'normal' | 'elite' | 'boss' | 'blessing' | 'forge' | 'altar' | 'event'
export interface RouteNode {
  climate?: Climate
  friendly?: string
  invasion?: string
  hidden?: 'fire' | 'water'
  kind: Stop
  enemyId?: string
  path: BattleState['path']
  sigil?: boolean
  story?: number
  reunion?: boolean
  lane?: number
  next?: number[]
}

interface Stock {
  parts: string[]
  cards: string[]
  relic?: string
  secondRelic?: string
  sold?: boolean
  enchants?: Enchant[]
  inlay?: Enchant
}
interface Loot extends Stock {
  gold: number
  mutation?: string
  reforged?: boolean
  favor?: boolean
  stage: 'part' | 'card'
}

export const marks = ['war', 'craft', 'altar'] as const
export type Mark = (typeof marks)[number]
export const owns = (j: JourneyState, mark: Mark) =>
  j.marks?.includes(mark) ?? marks.slice(0, j.seals).includes(mark)
export const markLine = (j: JourneyState, guide = false) =>
  marks
    .map(
      (m, i) =>
        (owns(j, m) ? '◆' : '◇') +
        ['战', '工', '坛'][i] +
        (guide && !owns(j, m) ? [' · 劫印精英', ' · 铸炉', ' · 造物坛'][i] : ''),
    )
    .join('　')
function claimMark(j: JourneyState, mark: Mark) {
  if (owns(j, mark)) return false
  j.marks = [...(j.marks ?? marks.slice(0, j.seals)), mark]
  j.seals = j.marks.length
  return true
}
export interface JourneyState {
  recentDominantElements?: import('../types/game').ElementType[]
  ecoPulse?: { type: Climate; wins: number }
  wanderer?: ReleasedBeastRecord
  invasionAct?: number
  drawGrace?: number
  rareSpent?: boolean
  undoMetrics?: Metrics
  daily?: Daily
  visitor?: Visitor
  scroll?: RunScroll
  starOffer?: string[]
  retrained?: boolean
  marks?: Mark[]
  seenEventIds?: number[]
  rested?: boolean
  echoes?: number[]
  trail?: number[]
  mutations?: Mutation[]
  legacy?: Legacy
  gear?: Gear
  points?: number
  growth?: { gained: number; unlocks: string[] }
  initialSeed: number
  mode: NonNullable<JourneyConfig['mode']>
  level: number
  floor: number
  stars: number
  metrics: Metrics
  lastStrike?: {
    formation: string
    damage: number
    devoured: number
    interrupted: boolean
    pierce: number
    enemyId: string
  }
  feats: number
  act: number
  step: number
  battle: BattleState
  scene: Scene
  gold: number
  seals: number
  wins: number
  map: RouteNode[][]
  secretStep: number
  notice: string
  loot?: Loot
  stock?: Stock
}

export type Purchase = 'part' | 'card' | 'relic'
type Enchant = Exclude<SlotEnchantType, 'none'>
export type JourneyAction =
  | { type: 'retry' | 'nextChallenge' }
  | { type: 'imprint'; index: number }
  | { type: 'craft'; sacrifice?: string }
  | { type: 'temper' | 'mutate'; index: number }
  | { type: 'sell'; uid: string }
  | { type: 'learn'; index: number }
  | { type: 'towerStar'; index: number }
  | { type: 'retrain' }
  | import('./trades').Contract
  | { type: 'edit'; drop: number; id?: string }
  | { type: 'travel'; branch: number }
  | { type: 'choose'; index: number; uid?: string }
  | { type: 'reward'; id?: string; uid?: string }
  | { type: 'buy'; item: Purchase; id: string; uid?: string }
  | { type: 'enchant'; id: Enchant; uid: string }
  | { type: 'lamp' | 'reroll' | 'rest' | 'seal' | 'wager' }
  | { type: 'continue'; uid?: string }
  | { type: 'remove'; uid: string }
  | { type: 'evolve'; uid: string; target: string }
  | { type: 'melt'; uid: string; consumeUid: string }

// Derive a separate deterministic stream for each scroll. Uncovering a route
// must never advance a pending hand or change the result of a spin.
function survey(seed: number, act: number, tutorial = false, seen: number[] = [], echoes: number[] = []) {
  const rng = { seed: (seed ^ Math.imul(act, 0x9e3779b9)) >>> 0 }
  const chapter = chapters[act - 1]
  const boss = tutorial ? chapter.bosses[0] : pick(rng, chapter.bosses)
  const encounters = shuffle(
    rng,
    originalStories
      .filter((i) => !('trade' in stories[i]) && !seen.includes(i))
      .slice(seen.filter((i) => stories[i] && 'trade' in stories[i]).length),
  )
  const pending = echoes.filter((i) => !seen.includes(i))
  const takeStory = (common: boolean) => {
    if (pending.length && (common || pending.length > 1)) return pending.shift()!
    // Introduce at least one of the four travellers on the first scroll.
    if (act === 1 && encounters.length === originalStories.filter((i) => !('trade' in stories[i])).length) {
      const at = encounters.findIndex((id) => id in returningStories)
      if (at >= 0) return encounters.splice(at, 1)[0]
    }
    return encounters.pop()
  }
  let stretch = 0
  // Keep track of all possible previous enemies per incoming edge, including
  // noncombat stops between fights. Neighbouring routes must really differ.
  let prior: Set<string>[] = []
  let exits: number[][] = []
  const map = chapter.layers.map((layer, step) => {
    stretch = layer.length === 3 ? stretch + 1 : 0
    const following = chapter.layers[step + 1] ?? []
    const split = layer.length === 3 && following.length === 3
    const crossing = split && stretch % 2 === 0
    const last: Set<string>[] = []
    const incoming = layer.map(
      (_, i) => new Set(prior.flatMap((ids, k) => (exits[k].includes(i) ? [...ids] : []))),
    )
    const row = layer.map((entry, i): RouteNode => {
      const lane = layer.length === 3 ? i : undefined
      const path = lane === 0 ? 'fire' : lane === 2 ? 'water' : null
      const next = following.flatMap((_, k) =>
        !split || k === i || (crossing && Math.abs(k - i) === 1) ? [k] : [],
      )
      const route = { path, next, ...(lane == null ? {} : { lane }) } as const
      const avoid = incoming[i]
      last[i] = avoid
      if (entry === 'event') return { ...route, kind: entry, story: takeStory(lane == null) }
      if (entry === 'altar' || entry === 'forge' || entry === 'blessing') return { ...route, kind: entry }
      let enemyId = entry === 'boss' ? boss : entry
      if (entry === 'normal' || entry === 'elite') {
        const pool = wildlife[act - 1][entry]
        const legal = pool.filter((id) => !avoid.has(id))
        const unique = legal.filter((id) => !last.slice(0, i).some((prev) => prev.size === 1 && prev.has(id)))
        // A later lane with a single remaining legal foe has priority for it.
        const reserved = layer.flatMap((kind, k) => {
          if (kind !== entry || k <= i) return []
          const possible = new Set(pool.filter((id) => !incoming[k].has(id)))
          return possible.size === 1 ? [...possible] : []
        })
        const choices = unique.filter((id) => !reserved.includes(id))
        enemyId = pick(rng, choices.length ? choices : unique.length ? unique : legal.length ? legal : pool)
      }
      last[i] = new Set([enemyId])
      const sigil = entry === 'elite' && layer.every((id) => id === 'elite')
      return { ...route, kind: enemies[enemyId].rank, enemyId, ...(sigil ? { sigil } : {}) }
    })
    prior = last
    exits = row.map((n) => n.next!)
    return row
  })
  // Trade placements use a separate stream, keeping the survey and its bosses stable.
  const bazaar = { seed: seed ^ Math.imul(act, 0x6a1793) }
  const offers = shuffle(
    bazaar,
    originalStories.filter((i) => 'trade' in stories[i] && !seen.includes(i)),
  )
  for (const node of map.flat())
    if (
      node.story != null &&
      !(node.story in returningStories) &&
      !pending.includes(node.story) &&
      !echoes.includes(node.story) &&
      offers.length &&
      randInt(bazaar, 4) === 0
    )
      node.story = offers.pop()
  const secretStep = map.length > 3 ? 3 + randInt(rng, map.length - 3) : 1
  return { map, secretStep, trail: [0] }
}
export function createJourney(config: JourneyConfig): JourneyState {
  if (config.daily)
    config = { seed: config.seed, mode: 'campaign', machineId: 'bronze', trial: 0, daily: true }
  const { seed, mode = 'campaign', machineId, trial, autoBless } = config
  const c = mode === 'challenge' ? (challenges[(config.level ?? 1) - 1] ?? challenges[0]) : undefined
  const legacy = mode === 'campaign' ? structuredClone(config.legacy ?? blankLegacy()) : undefined
  const gear =
    legacy && config.gear && !gearError(config.gear, machineId ?? 'bronze', legacy)
      ? structuredClone(config.gear)
      : undefined
  const battle = c
    ? trialBattle(c)
    : createBattle({
        seed,
        machineId,
        deck: gear?.deck ?? (legacy ? basicGear(machineId).deck : undefined),
        charm: gear?.charm,
        reels: gear && (['head', 'body', 'tail'] as const).map((a) => startReel(a, gear.axes[a])),
        campaign: mode === 'campaign',
        tower: mode === 'tower',
        machineArts: mode === 'campaign' || mode === 'tower',
        trial: mode === 'tower' ? 0 : trial,
        enemyId: gauntlet[0],
      })
  const j: JourneyState = {
    ...(legacy ? { legacy, points: heirloomPoints(legacy), ...(gear ? { gear } : {}) } : {}),
    initialSeed: c?.seed ?? seed,
    level: c?.level ?? 0,
    stars: 0,
    floor: mode === 'tower' ? 1 : 0,
    metrics: {},
    feats: 0,
    mode,
    act: 1,
    step: 1,
    battle,
    scene: 'battle',
    map: [],
    gold: rules.coins,
    wins: 0,
    seals: 0,
    marks: [],
    seenEventIds: [],
    echoes: [],
    secretStep: -1,
    notice: '',
  }
  if (mode === 'challenge' || mode === 'tower') {
    j.gold = 0
    j.act = Math.max(1, battle.reels.length - 2)
    j.map = [[{ kind: enemies[battle.enemyId].rank, enemyId: battle.enemyId, path: null }]]
    return j
  }
  if (mode === 'sandbox') {
    j.map = gauntlet.map((enemyId) => [{ kind: enemies[enemyId].rank, enemyId, path: null }])
    return j
  }
  if (config.daily) {
    j.daily = dailyFor(seed)
    grantDaily(j.battle, j.daily)
    collectOwned(j)
  }
  Object.assign(j, survey(seed, 1, autoBless))
  if (config.visitor) {
    j.visitor = structuredClone(config.visitor)
    placeVisitor(j)
  }
  selectBeast(j)
  populate(j)
  if (autoBless) {
    j.gold += blessings[0].amount
    j.step = 2
    j.trail = [0, 0]
  } else j.scene = 'blessing'
  return j
}

// Retain the current hand, RNG position and route in pre-mode browser saves.
export function restoreJourney(j: JourneyState): JourneyState {
  const restored: JourneyState = {
    ...j,
    ...(j.mode === 'tower' ? { battle: { ...j.battle, tower: true, arts: j.battle.arts ?? [] } } : {}),
    marks: j.marks ?? marks.slice(0, j.seals),
    seenEventIds:
      j.seenEventIds ??
      j.map.slice(0, j.step).flatMap((row) => row.flatMap((n) => (n.story == null ? [] : [n.story]))),
    map: j.map.map((row) =>
      row.map((n) =>
        j.mode === 'campaign' && n.kind === 'elite' && n.sigil == null && row.every((x) => x.kind === 'elite')
          ? { ...n, sigil: true }
          : n,
      ),
    ),
    ...(j.mode === 'campaign' && !j.legacy
      ? {
          legacy: {
            ...blankLegacy(),
            wins: j.wins,
            feats: j.feats ?? 0,
          },
          points: j.wins,
          battle: { ...j.battle, campaign: true, arts: [] },
        }
      : {}),
    level: j.level ?? 0,
    stars: j.stars ?? 0,
    floor: j.floor ?? 0,
    metrics: j.metrics ?? {},
    feats: j.feats ?? 0,
  }
  collectOwned(restored, true)
  if (!restored.battle.crossTurn)
    restored.battle = {
      ...restored.battle,
      crossTurn: { storedMult: 0, storedShieldBonus: 0, elementChain: [] },
      rerollsThisTurn: restored.battle.spell.respins,
      overloadMult: 0,
      millMult: 0,
    }
  return restored
}

function changePart(battle: BattleState, uid: string | undefined, id: string) {
  const reel = battle.reels.find((r) => r.axis === parts[id].axis)
  const slot = reel?.slots.find((s) => s.uid === uid)
  if (!slot || parts[slot.partId].tier === 'junk' || slot.partId === id) return false
  slot.partId = id
  slot.evolutionProgress = {}
  return true
}

function partPool(j: JourneyState) {
  return Object.values(parts).filter(
    (p) =>
      (!needs[p.id] || (!!j.legacy && !reason(p.id, j.legacy))) &&
      (p.act ?? 1) <= j.act &&
      (p.tier === 'common' || p.tier === 'rare') &&
      j.battle.reels.some(
        (r) => r.axis === p.axis && r.slots.some((s) => s.partId !== p.id && parts[s.partId].tier !== 'junk'),
      ),
  )
}

// Independent fortune rolls keep extra reward slots and rarity upgrades
// from altering the seed of future hands.
export function fortune(trial: number) {
  const step = Math.min(4, Math.floor(trial / 3))
  return { rare: 12 + 16 * step, inlay: 22 + 8 * step, high: 25 + 15 * step }
}
const primeEnchants: Enchant[] = ['taichu_ink', 'azure_plume', 'thunder_seal']
const baseEnchants: Enchant[] = ['crimson_gold', 'soul_jade', 'omni_pattern']

function rollStock(j: JourneyState, rare: boolean, count = 3): Stock {
  const draw = { seed: j.battle.seed ^ 0x49a92e16 }
  const odds = fortune(j.battle.trial)
  // Draw new schools independently, without consuming spins from existing seeds.
  const recent = ['carrion', 'smelter', 'scorpion', 'hibernate', 'unseal', 'alchemy', 'pebble']
  function draft<T extends { id: string }>(list: T[]) {
    const old = shuffle(
      j.battle,
      list.filter((x) => !recent.includes(x.id)),
    )
    const extra = shuffle(
      draw,
      list.filter((x) => recent.includes(x.id)),
    )
    // Reserve one offer for a new school, preserving the original lead options.
    if (extra.length && randInt(draw, 3) === 0) {
      const limit = j.scene === 'forge' ? 2 : count
      // A new common scroll may displace a common, never a rare.
      let index = Math.min(old.length, limit) - 1
      while (index >= 0 && cards[old[index].id]?.rarity === 'rare') index--
      if (index >= 0 || old.length < limit) old.splice(index >= 0 ? index : old.length, 1, extra[0])
    }
    return old
  }
  const pool = draft(partPool(j))
  if (rare || (j.mode === 'campaign' && randInt(draw, 100) < odds.rare))
    pool.sort((a, b) => Number(b.tier === 'rare') - Number(a.tier === 'rare'))
  // Keep draft odds meaningful when a very small pack would otherwise turn
  // every future hand into a collection of direct slot selectors.
  const spells = Object.values(cards).filter(
    (c) =>
      !c.upgraded &&
      (!needs[c.id] || (!!j.legacy && !reason(c.id, j.legacy))) &&
      (c.rarity === 'common' ||
        (c.rarity === 'rare' &&
          j.battle.deck.filter((id) => baseCardId(id) === c.id).length <
            (j.legacy && c.id === 'wild' ? 1 : offerings.rareCardLimit))),
  )
  return {
    parts: pool.slice(0, count).map((p) => p.id),
    cards: draft(spells)
      .slice(0, count)
      .map((c) => c.id),
  }
}

type Mutation = { uid: string; partId?: string; enchant?: Enchant }

function offerMutations(j: JourneyState) {
  const b = j.battle
  if (b.machineId !== 'sky' || j.scene === 'ending') return
  const rng = { seed: b.seed ^ Math.imul(j.wins, 0x89f45be9) }
  const pool = partPool(j).filter((p) => p.tier === 'rare')
  const slots = shuffle(
    rng,
    b.reels.flatMap((r) => r.slots.filter((s) => !junk(s))),
  )
  const options: Mutation[] = []
  const partsSeen = new Set<string>()
  for (const slot of slots) {
    const current = parts[slot.partId]
    if (current.tier !== 'common' && current.tier !== 'cursed') continue
    const upgrades = pool.filter((p) => p.axis === current.axis && !partsSeen.has(p.id))
    if (!upgrades.length) continue
    const to = pick(rng, upgrades)
    options.push({ uid: slot.uid, partId: to.id })
    partsSeen.add(to.id)
    if (options.length === 2) break
  }
  const marks = shuffle(rng, [...primeEnchants, ...baseEnchants])
  for (const slot of slots.sort((a, b) => Number(a.enchant !== 'none') - Number(b.enchant !== 'none'))) {
    if (options.some((o) => o.uid === slot.uid)) continue
    const enchant = marks.find((id) => !hasEnchant(slot, id) && !options.some((o) => o.enchant === id))
    if (enchant) options.push({ uid: slot.uid, enchant })
    if (options.length === 3) break
  }
  if (options.length === 3) j.mutations = options
}

function applyMutation(j: JourneyState, index: number) {
  const choice = j.mutations?.[index]
  if (!choice || !Number.isInteger(index)) return false
  const slot = j.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === choice.uid)
  if (!slot || junk(slot)) return false
  const from = parts[slot.partId].name
  if (choice.partId) {
    if (parts[choice.partId]?.tier !== 'rare' || !changePart(j.battle, slot.uid, choice.partId)) return false
  } else if (choice.enchant && enchants[choice.enchant]) {
    setPrimary(slot, choice.enchant)
  } else return false
  const label = from + ' → ' + (choice.partId ? parts[choice.partId].name : enchants[choice.enchant!].name)
  if (j.loot) j.loot.mutation = label
  else j.notice = [j.notice, label].filter(Boolean).join('　·　')
  delete j.mutations
  collectOwned(j)
  inscribeFinds(j)
  return true
}

// Called once the visual queue and any naming prompt have finished.
export function afterBattle(
  state: JourneyState,
  events: VisualEvent[] = [],
  archivedSpirits: readonly string[] = [],
): JourneyState {
  if (state.scene !== 'battle') return state
  if (events.length) {
    const outer = state.mode === 'challenge' && challenges[state.level - 1]?.bonus === 'changes'
    const undoMetrics = state.battle.undo && events[0].type === 'card' ? state.metrics : undefined
    state = {
      ...state,
      undoMetrics,
      metrics:
        events[0].type === 'undo' && state.undoMetrics
          ? state.undoMetrics
          : track(state.battle, state.metrics, events, outer),
    }
    if (events.some((e) => e.type === 'evolve')) {
      collectOwned(state)
      inscribeFinds(state)
    }
    const strike = events.find((e) => e.type === 'strike')
    if (strike) {
      inscribeStrike(state, strike)

      const spirit = strike.result.formation.recipeId
      if (spirit && !archivedSpirits.includes(spirit)) inscribeNew(state, ['spirit:' + spirit])
    }
    const hit = strike?.result
    if (hit)
      state.lastStrike = {
        formation: hit.formation.name,
        damage: hit.hpDamage,
        devoured: hit.devoured,
        interrupted: hit.clash.interrupted,
        pierce: hit.clash.pierce,
        enemyId: state.battle.enemyId,
      }
  }
  if (state.battle.pendingSpecies) return state
  if (state.battle.rival?.kind === 'duel')
    return ['won', 'lost'].includes(state.battle.phase) ? { ...state, scene: 'ending' } : state
  if (state.mode === 'challenge') return settleChallenge(state)
  if (state.battle.phase === 'lost') return { ...state, scene: 'ending' }
  if (state.battle.phase !== 'won') return state
  const j = structuredClone(state)
  const b = j.battle
  j.wins++
  spread(j, b.lastElement)
  if (b.rival?.kind === 'invasion') {
    b.sharedParts = [...b.rival.partIds]
    const foe = j.legacy?.releasedBeasts?.find((x) => x.id === b.rival?.id)
    if (foe) foe.defeatedCount++
  }
  if (j.mode === 'tower') {
    towerReward(j)
    offerMutations(j)
    return j
  }
  if (j.legacy) {
    award(j, featEarned(j))
  }
  const rank = enemies[b.enemyId].rank
  if (j.mode === 'campaign' && rank === 'elite' && currentNode(j).sigil) claimMark(j, 'war')
  // Optional elites hide their relic behind a feat. Sigil guardians and bosses
  // always pay out, so a failed feat cannot block the three-seal route.
  const earnsRelic = j.mode !== 'campaign' || rank !== 'elite' || currentNode(j).sigil || featEarned(j)
  const pool = earnsRelic ? spoils[rank].relics : []
  const gold =
    j.mode === 'campaign'
      ? Math.floor(spoils[rank].gold * 0.7) + (currentNode(j).lane === 1 ? pathRules.ridge.gold : 0)
      : spoils[rank].gold
  const relic =
    b.rival?.kind === 'invasion'
      ? 'remnant'
      : b.rival?.kind === 'drought'
        ? (artifacts(j)[0] ?? 'xuanyuan')
        : (pool.find((id) => !b.relics.includes(id)) ?? pool[0])
  const reforged = !!relic && b.relics.includes(relic)
  if (reforged) b.bonusMult += offerings.duplicateRelicMult
  else if (relic) b.relics.push(relic)
  j.gold += gold
  inscribeFinds(j)
  if (b.path === 'water') b.hp = Math.min(b.maxHp, b.hp + pathRules.water.heal)
  if (rank === 'boss') {
    j.scene = 'ending'
    if (j.mode === 'campaign' && j.act < 3) {
      const axis = j.act === 1 ? 'wing' : 'aura'
      b.reels.push(startReel(axis, j.gear?.axes[axis] ?? initialSlots[axis]))
      j.scene = 'expand'
      j.notice = [
        '妖丹 +' + gold,
        relic && relics[relic].name,
        reforged && '重铸倍率 +' + offerings.duplicateRelicMult,
      ]
        .filter(Boolean)
        .join('　·　')
    } else if (j.act === 3 && j.seals >= offerings.sealsRequired) {
      j.scene = 'expand'
      j.notice = '三印归一。北山尽处，混沌之门已开。'
    }
    offerMutations(j)
    return j
  }
  if (j.mode === 'sandbox') b.hp = Math.min(b.maxHp, b.hp + offerings.sandboxHeal)
  const favor = featEarned(j)
  if (favor) j.feats++
  j.loot = {
    ...rollStock(j, rank === 'elite', favor ? 4 : 3),
    favor,
    stage: 'part',
    gold,
    relic,
    reforged,
  }
  // A newly earned discipline is offered immediately without another random draw.
  const fresh = (j.growth?.unlocks ?? []).filter((id) => needs[id])
  // Keep one random choice and fill the rest with newly unlocked items.
  const offer = (stock: string[], match: (id: string) => boolean) => {
    const news = fresh.filter(match)
    if (!news.length) return stock
    const rest = stock.filter((id) => !news.includes(id))
    return rest.slice(0, 1).concat(news, rest.slice(1)).slice(0, stock.length)
  }
  j.loot.cards = offer(j.loot.cards, (id) => !!cards[id])
  j.loot.parts = offer(j.loot.parts, (id) => partPool(j).some((p) => p.id === id))
  if (j.mode === 'campaign') {
    const draw = { seed: b.seed ^ 0x5cb7f832 }
    const odds = fortune(b.trial)
    if (randInt(draw, 100) < odds.inlay + (rank === 'elite' ? 18 : 0))
      j.loot.inlay = pick(draw, randInt(draw, 100) < odds.high ? primeEnchants : baseEnchants)
  }
  j.scene = 'reward'
  offerMutations(j)
  return j
}

function claim(j: JourneyState, action: Extract<JourneyAction, { type: 'reward' }>) {
  const { id, uid } = action
  const loot = j.loot
  if (!loot) return false
  if (loot.stage === 'part') {
    if (id !== undefined && (!loot.parts.includes(id) || !changePart(j.battle, uid, id))) return false
    if (id && loot.inlay) {
      const slot = j.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === uid)
      if (slot?.enchant === 'none') slot.enchant = loot.inlay
    }
    loot.stage = 'card'
  } else {
    if (id !== undefined) {
      if (!loot.cards.includes(id)) return false
      j.battle.deck.push(id)
    }
    delete j.loot
    if (j.mode === 'sandbox') {
      const enemyId = gauntlet[j.step++]
      j.metrics = {}
      j.battle = nextBattle(j.battle, enemyId)
      j.scene = 'battle'
    } else finish(j)
  }
  return true
}

function finish(j: JourneyState, notice = '') {
  delete j.stock
  j.scene = j.step === j.secretStep ? 'secret' : 'map'
  j.notice = notice
}

export function currentNode(j: JourneyState) {
  const steps = j.map[j.step - 1]
  return steps[j.trail?.[j.step - 1] ?? -1] ?? steps.find((node) => node.path === j.battle.path) ?? steps[0]
}

export function options(j: JourneyState) {
  const next = j.map[j.step] ?? []
  if (!next.length) return []
  const open = currentNode(j).next
  return next.filter((node, index) =>
    open ? open.includes(index) : !node.path || !j.battle.path || j.battle.path === node.path,
  )
}

function wares(j: JourneyState) {
  return Object.keys(relics).filter((id) => relics[id].rarity !== 'event' && !j.battle.relics.includes(id))
}
const newSchools = ['cauldron', 'hub', 'gears', 'mill', 'lotus', 'oil']
function supplement(j: JourneyState, main?: string) {
  const pool = wares(j).filter((id) => newSchools.includes(id) && id !== main)
  if (pool.length) return pick({ seed: j.battle.seed ^ 0x2fd126 }, pool)
}
function sell(j: JourneyState, old?: string) {
  const pool = wares(j)
  const fresh = pool.filter((id) => id !== old)
  const stock = fresh.length ? fresh : pool
  if (!stock.length) return
  const usual = stock.filter((id) => !newSchools.includes(id))
  return pick(j.battle, usual.length ? usual : stock)
}
function stockForge(j: JourneyState) {
  const stock = rollStock(j, false)
  stock.cards = stock.cards.slice(0, 2)
  stock.parts = stock.parts.slice(0, 2)
  stock.relic = sell(j, j.stock?.relic)
  stock.secondRelic = supplement(j, stock.relic)
  const draw = { seed: j.battle.seed ^ 0x7c00ae01 }
  const high = shuffle(draw, primeEnchants)
  const minor = shuffle(draw, baseEnchants.slice(1))
  stock.enchants = [
    'crimson_gold',
    minor[0],
    high[0],
    randInt(draw, 100) < fortune(j.battle.trial).high ? high[1] : minor[1],
  ]
  j.stock = stock
}

function travel(j: JourneyState, branch: number) {
  const node = options(j)[branch]
  if (!node) return false
  delete j.growth
  delete j.ecoPulse
  if (j.trail) j.trail[j.step] = j.map[j.step].indexOf(node)
  j.step++
  j.notice = ''
  if (node.lane != null || node.path) j.battle.path = node.path
  switch (node.kind) {
    case 'blessing':
    case 'altar':
    case 'event':
    case 'forge':
      j.scene = node.kind
      if (node.kind === 'event' && !node.reunion && node.story != null)
        (j.seenEventIds ??= []).push(node.story)
      if (node.climate === 'wood') {
        j.battle.hp = Math.min(j.battle.maxHp, j.battle.hp + 12)
        j.drawGrace = 1
      }
      if (node.kind === 'forge') stockForge(j)
      break
    default: {
      if (j.act === 1 && j.step === 2) j.battle.seed = j.initialSeed
      j.metrics = {}
      j.battle = nextBattle(j.battle, node.enemyId!)
      if (!j.battle.hazard) assignHazard(j.battle, j.act)
      if (node.invasion && j.wanderer) {
        const { id, name, partIds, enchants, talentId } = j.wanderer
        delete j.battle.hazard
        summon(j.battle, { kind: 'invasion', id, name, partIds, enchants, talentId })
      }
      if (node.climate) {
        j.battle.climate = node.climate
        if (node.climate === 'metal') j.battle.enemyShield = 0
      }
      if (node.climate === 'wood' || j.drawGrace) {
        draw(j.battle, 1)
        delete j.drawGrace
      }
      if (node.kind === 'elite') {
        if (node.sigil) {
          j.battle.sigil = true
          j.battle.log.push('劫印 · 首回若用尽转动且未双克，失 8 气运')
        }
        j.battle.energy = Math.max(0, j.battle.energy - offerings.eliteMist)
        j.battle.log.push('劫云 · 首回合灵气 −' + offerings.eliteMist)
      }
      j.scene = 'battle'
    }
  }
  return true
}

function removeSlot(reel: ReelState, slot: ReelSlotInstance) {
  const current = reel.slots[reel.currentIndex]
  reel.slots.splice(reel.slots.indexOf(slot), 1)
  reel.currentIndex = Math.max(0, reel.slots.indexOf(current))
}

type Effect = Extract<Boon, { id: 'omen' }>['effect']
const junk = (slot: ReelSlotInstance) => parts[slot.partId].tier === 'junk'
function fodder(b: BattleState) {
  const candidates = b.reels
    .filter((r) => r.slots.length > rules.minSlots)
    .sort((a, b) => b.slots.length - a.slots.length)
  return candidates.find((r) => r.slots.some(junk)) ?? candidates[0]
}
export function risk(j: JourneyState, e: Effect) {
  const b = j.battle
  switch (e) {
    case 'patch':
      return b.hp > 6 ? '' : '气运不足'
    case 'copy':
      return junk(b.reels[0].slots[0]) ? '首槽已废' : ''
    case 'curse':
      return !wares(j).length
        ? '法宝已齐'
        : b.reels[1].slots.filter((s) => !junk(s)).length < 2
          ? '躯槽不足'
          : ''
    case 'melt':
      return fodder(b) ? '' : '已至三槽下限'
    case 'vow':
      return b.maxHp <= 15 ? '气运上限不足' : ''
    case 'cleanse':
      return j.gold < 22
        ? '妖丹不足'
        : b.reels.some((r) => r.slots.some((s) => parts[s.partId].evolutions?.length))
          ? ''
          : '无可进化部位'
    case 'forge':
      return j.gold < 28 ? '妖丹不足' : ''
    case 'sun':
      return b.hp > 8 ? '' : '气运不足'
    case 'fish':
      return b.deck.length > 6 ? '' : '须留六张牌'
    default:
      return ''
  }
}
function omen(j: JourneyState, e: Effect): string {
  const b = j.battle,
    [head, body, tail] = b.reels
  function rewrite(s: ReelSlotInstance, id: string) {
    s.partId = id
    s.evolutionProgress = {}
  }
  switch (e) {
    case 'patch': {
      b.hp -= 6
      let n = 0
      for (const r of b.reels)
        for (const s of r.slots)
          if (junk(s)) {
            rewrite(s, initialSlots[r.axis][0])
            n++
          }
      if (!n) setPrimary(body.slots[0], 'omni_pattern')
      return n ? '修补 ' + n + ' 枚废槽' : '躯轴首槽 · 万象纹'
    }
    case 'copy': {
      const a = head.slots[0],
        z = head.slots.at(-1)!
      rewrite(z, a.partId)
      z.permAttackBonus = Math.max(a.permAttackBonus, z.permAttackBonus)
      z.permShieldBonus = Math.max(a.permShieldBonus, z.permShieldBonus)
      return '双生 · ' + parts[a.partId].name
    }
    case 'curse': {
      const id = sell(j)!
      b.relics.push(id)
      rewrite(body.slots.filter((s) => !junk(s)).at(-1)!, 'rock')
      return '典骨换得 · ' + relics[id].name
    }
    case 'melt': {
      const r = fodder(b)!,
        slot = r.slots.find(junk) ?? r.slots.at(-1)!
      removeSlot(r, slot)
      b.severed = (b.severed ?? 0) + 1
      if (b.arts?.includes('barter')) j.gold += 30
      b.bonusMult += 0.35
      return '炼去' + parts[slot.partId].name + ' · 倍率 +0.35'
    }
    case 'vow':
      b.maxHp -= 10
      b.hp = Math.min(b.maxHp, b.hp)
      j.points = (j.points ?? 0) + 2
      return '碑文入骨 · 悟点 +2'
    case 'cleanse': {
      j.gold -= 22
      const names: string[] = []
      for (const r of b.reels) {
        const s = r.slots.find((t) => parts[t.partId].evolutions?.length)
        if (!s) continue
        const target = parts[s.partId].evolutions![0],
          id = target.targetPartId
        s.evolutionProgress[id] = (s.evolutionProgress[id] ?? 0) + 1
        if (s.evolutionProgress[id] >= evolutionGoal(b, target)) rewrite(s, id)
        names.push(parts[s.partId].name)
      }
      return '洗髓 · ' + names.join('、')
    }
    case 'stake': {
      const s = tail.slots.at(-1)!
      if (randInt(b, 10) < 6) {
        if (junk(s)) rewrite(s, 'feather')
        setPrimary(s, 'crimson_gold')
        s.permAttackBonus += 10
        return '赤金落印 · ' + parts[s.partId].name + ' 永久攻 +10'
      }
      rewrite(s, 'rock')
      return '签断 · 尾轴末槽化石'
    }
    case 'forge': {
      j.gold -= 28
      const names = [head, body, tail].map((r) => {
        const pool = Object.values(parts).filter(
          (p) => p.axis === r.axis && p.tier === 'rare' && (p.act ?? 1) <= j.act && !needs[p.id],
        )
        const p = pick(b, pool)
        rewrite(r.slots.at(-1)!, p.id)
        return p.name
      })
      return '匣开 · ' + names.join('、')
    }
    case 'sun':
      b.hp -= 8
      rewrite(tail.slots[0], 'phoenix')
      return '日落于尾 · 凤凰真羽'
    case 'forest':
    case 'jadeWing':
    case 'bolt': {
      const [row, enchant, attack, shield] =
        e === 'forest'
          ? ([head, 'taichu_ink', 9, 0] as const)
          : e === 'jadeWing'
            ? ([tail, 'azure_plume', 0, 8] as const)
            : ([body, 'thunder_seal', 8, 0] as const)
      const slot = row.slots.find((item) => !junk(item))
      if (!slot) {
        j.gold += 90
        return '无可用槽 · 妖丹 +90'
      }
      slot.permAttackBonus += attack
      slot.permShieldBonus += shield
      const vacant = slot.enchant === 'none'
      if (vacant) slot.enchant = enchant
      return (
        parts[slot.partId].name +
        ' · ' +
        (attack ? '攻 +' + attack : '盾 +' + shield) +
        (vacant ? ' · ' + enchants[enchant].name : ' · 保留原附魔')
      )
    }
    case 'elixir': {
      const index = b.deck.findIndex((id) => isUpgradeable(id))
      if (index < 0) {
        j.gold += 80
        return '丹成 · 妖丹 +80'
      }
      b.deck[index] = upgradeId(b.deck[index])
      return '丹成 · ' + cards[b.deck[index]].name
    }
    case 'fish':
      j.gold += 48
      return '放流' + cards[b.deck.pop()!].name + ' · 妖丹 +48'
  }
}
export function canChoose(j: JourneyState, boon: Boon) {
  if (boon.id === 'omen') return !risk(j, boon.effect)
  if ('price' in boon && typeof boon.price === 'number') return j.gold >= boon.price
  if (boon.id === 'stone') return j.battle.hp > boon.amount
  if (boon.id === 'staff')
    return (
      !j.battle.relics.includes('staff') &&
      j.battle.reels.some((r) => r.slots.some((s) => parts[s.partId].element === 'water'))
    )
  return true
}

import { signDeal } from './trades'
function choose(j: JourneyState, index: number, uid?: string) {
  const b = j.battle
  const stop = j.scene === 'event' ? currentNode(j) : undefined
  if (stop?.friendly && j.wanderer) {
    if (index === 0) {
      const id =
        j.wanderer.partIds.find((id) => ['rare', 'evolved'].includes(parts[id].tier)) ?? j.wanderer.partIds[0]
      if (!changePart(b, uid, id)) return false
      finish(j, '旧灵赠予 · ' + parts[id].name)
    } else if (index === 1) {
      j.drawGrace = 1
      b.hp = Math.min(b.maxHp, b.hp + 10)
      finish(j, '旧灵赐福 · 回春 10，下战多抽一张')
    } else return false
    return true
  }
  if (stop?.hidden) {
    if (index !== 0 && index !== 1) return false
    if (stop.hidden === 'water') {
      if (index === 0) {
        b.hp = Math.min(b.maxHp, b.hp + 25)
        finish(j, '潮生 · 回春 25')
      } else {
        j.drawGrace = 1
        j.gold += 40
        finish(j, '潮退 · 妖丹 +40，下战多抽一张')
      }
    } else if (index === 0) {
      const part = sacrifices(j).find((x) => x.uid === uid)
      const gifts = artifacts(j)
      if (!part || !gifts.length) return false
      removeSlot(b.reels.find((r) => r.slots.includes(part))!, part)
      const id = pick(b, gifts)
      b.relics.push(id)
      finish(j, '旱魃赠宝 · ' + relics[id].name)
    } else {
      stop.kind = 'elite'
      stop.enemyId = 'gudiaoElite'
      j.battle = nextBattle(b, 'gudiaoElite')
      delete j.battle.hazard
      summon(j.battle, {
        kind: 'drought',
        name: '旱魃',
        partIds: ['tiger', 'smelter', 'phoenix'],
        enchants: ['thunder_seal', 'crimson_gold', 'taichu_ink'],
        talentId: 'blood',
      })
      j.scene = 'battle'
      j.metrics = {}
    }
    return true
  }
  const visitor = j.scene === 'event' ? meeting(currentNode(j), j.visitor) : undefined
  if (visitor) {
    if (index === 0) {
      if (!changePart(b, uid, visitor.gift)) return false
      finish(j, visitor.memory.name + ' 遗赠 · ' + parts[visitor.gift].name)
    } else if (index === 1) {
      // Keep the exact wheel if a replacement would break the player's recipe.
      const slot = b.reels.flatMap((r) => r.slots).find((s) => visitor.memory.partIds.includes(s.partId))
      if (slot) {
        slot.permAttackBonus += 8
        slot.permShieldBonus += 5
        finish(j, '旧契重续 · ' + parts[slot.partId].name + ' 永久攻 +8、盾 +5')
      } else {
        j.gold += 60
        finish(j, '赠别 · 妖丹 +60')
      }
    } else return false
    return true
  }
  if (j.scene === 'event' && 'trade' in stories[currentNode(j).story!] && index !== 1) return false
  const boon = (j.scene === 'blessing' ? boonsFor(j.act) : stories[currentNode(j).story!].choices)[index]
  if (!boon || !canChoose(j, boon)) return false
  if (j.scene === 'event') {
    const story = currentNode(j).story!
    const sequel = returningStories[story]
    if (sequel != null && index === 0 && j.act < 3 && !j.echoes?.includes(sequel))
      (j.echoes ??= []).push(sequel)
    if (j.echoes?.includes(story)) j.echoes = j.echoes.filter((id) => id !== story)
  }
  if ('price' in boon && typeof boon.price === 'number') j.gold -= boon.price
  switch (boon.id) {
    case 'omen':
      finish(j, omen(j, boon.effect))
      return true
    case 'coin':
      j.gold += boon.amount
      break
    case 'card':
      b.deck.push(boon.cardId)
      break
    case 'stone':
      b.deck.push(boon.cardId)
      b.hp -= boon.amount
      break
    case 'rest':
      b.hp = Math.min(b.maxHp, b.hp + boon.amount)
      break
    case 'life':
      b.maxHp += boon.amount
      b.hp += boon.amount
      break
    case 'staff':
      for (const r of b.reels) {
        const fallback = initialSlots[r.axis].find(
          (id) => parts[id].element !== 'water' && parts[id].tier === 'common',
        )!
        for (const s of r.slots.filter((s) => parts[s.partId].element === 'water')) {
          if (r.slots.length > rules.minSlots) removeSlot(r, s)
          else changePart(b, s.uid, fallback)
        }
      }
      b.relics.push('staff')
      break
  }
  finish(j, boon.name + ' · ' + boon.description)
  return true
}

export function restAmount(b: BattleState, rested = false) {
  return Math.min(b.maxHp - b.hp, Math.ceil((b.maxHp * offerings.restRatio) / (rested ? 2 : 1)))
}

export const advancedProgress = (count: number, goal: number) =>
  count * 2 >= goal ? goal : Math.min(goal, count + 2)

function temper(j: JourneyState, index: number) {
  const card = j.battle.deck[index]
  const price = j.scene === 'forge' ? prices.temper : 0
  if (!card || !Number.isInteger(index) || !isUpgradeable(card) || j.gold < price) return false
  j.gold -= price
  const target = upgradeId(card)
  j.battle.deck[index] = target
  j.notice = '淬炼 · ' + cards[target].name + (price ? ' · 妖丹 −' + price : '')
  if (j.scene === 'altar') finish(j, j.notice)
  return true
}

// The rare offer follows the run seed, independent of rerolls, deck and route RNG.
export function rareGift(j: Pick<JourneyState, 'mode' | 'initialSeed' | 'rareSpent'>) {
  if (j.mode !== 'campaign' || j.rareSpent) return
  const roll = randInt({ seed: j.initialSeed ^ 0x8f109c17 }, 100)
  return roll < 9 ? 'double' : roll < 18 ? 'imprint' : undefined
}

function altar(j: JourneyState, a: JourneyAction) {
  const b = j.battle
  if (a.type === 'imprint') {
    if (rareGift(j) !== 'imprint' || !Number.isInteger(a.index) || !cards[b.deck[a.index]]?.upgraded)
      return false
    const id = b.deck[a.index]
    b.deck.push(id)
    j.rareSpent = true
    finish(j, '拓印秘牌 · ' + cards[id].name + ' 入匣')
    return true
  }
  if (a.type === 'temper') return temper(j, a.index)
  if (a.type === 'continue') {
    finish(j)
    return true
  }
  if (a.type === 'lamp' && j.act === 4 && j.mode === 'campaign' && j.gold >= offerings.lampPrice) {
    j.gold -= offerings.lampPrice
    b.lamp = true
    finish(j, '照影灯已燃 · 开镜时获得免费偷天换日与一枚锁魂钉')
    return true
  }
  if (a.type === 'rest') {
    const amount = restAmount(b, j.rested)
    if (!amount) return false
    j.rested = true
    b.hp += amount
    finish(j, '休整 · 气运 +' + amount)
    return true
  }
  if (a.type === 'seal' && claimMark(j, 'altar')) {
    finish(j, '铭刻坛印 · ' + j.seals + ' / ' + offerings.sealsRequired)
    return true
  }
  if (a.type !== 'remove' && a.type !== 'evolve') return false
  const reel = b.reels.find((r) => r.slots.some((s) => s.uid === a.uid))
  const slot = reel?.slots.find((s) => s.uid === a.uid)
  if (!slot || !reel || parts[slot.partId].tier === 'junk') return false
  const part = parts[slot.partId]
  if (a.type === 'remove') {
    if (reel.slots.length <= rules.minSlots) return false
    removeSlot(reel, slot)
    b.severed = (b.severed ?? 0) + 1
    if (b.arts?.includes('barter')) j.gold += 30
    finish(j, '凿去' + part.name + ' · 此轴剩余 ' + reel.slots.length + ' 槽')
  } else {
    const branch = part.evolutions?.find((e) => e.targetPartId === a.target)
    if (!branch) return false
    const goal = evolutionGoal(b, branch)
    const count = advancedProgress(slot.evolutionProgress[a.target] ?? 0, goal)
    slot.evolutionProgress[a.target] = count
    if (count >= goal) {
      changePart(b, slot.uid, a.target)
      finish(j, part.name + '蜕变为' + parts[a.target].name)
    } else finish(j, part.name + ' → ' + parts[a.target].name + '　进化 ' + count + '/' + goal)
  }
  return true
}

export const askingPrice = (j: JourneyState | undefined, n: number) =>
  j?.scene === 'forge' && currentNode(j)?.climate === 'metal' ? Math.floor(n * 0.8) : n
export function priceOf(item: Purchase, id: string, j?: JourneyState) {
  if (item === 'relic' && j) {
    const count = j.battle.relics.length
    return askingPrice(j, prices.relic + Math.max(0, count - 2) * 15 + Math.max(0, count - 3) * 20)
  }
  return askingPrice(j, item === 'part' && parts[id].tier === 'rare' ? prices.rare : prices[item])
}

export function salePrice(s: ReelSlotInstance) {
  const tier = parts[s.partId].tier
  return (tier === 'rare' || tier === 'evolved' ? 24 : 14) + (s.enchant !== 'none' ? 8 : 0)
}

function forge(j: JourneyState, a: JourneyAction) {
  const b = j.battle
  const stock = j.stock!
  if (a.type === 'temper') return temper(j, a.index)
  if (a.type === 'sell') {
    if (stock.sold) return false
    const reel = b.reels.find((r) => r.slots.some((s) => s.uid === a.uid))
    const slot = reel?.slots.find((s) => s.uid === a.uid)
    if (!reel || !slot || junk(slot) || reel.slots.length <= rules.minSlots) return false
    removeSlot(reel, slot)
    stock.sold = true
    b.severed = (b.severed ?? 0) + 1
    j.gold += salePrice(slot)
    j.notice = '售出' + parts[slot.partId].name + ' · 妖丹 +' + salePrice(slot)
    return true
  }
  if (a.type === 'craft') {
    if (owns(j, 'craft')) return false
    if (a.sacrifice !== undefined) {
      const at = b.relics.indexOf(a.sacrifice)
      if (at < 0) return false
      b.relics.splice(at, 1)
    } else if (j.gold >= prices.craft) j.gold -= prices.craft
    else return false
    claimMark(j, 'craft')
    j.notice = (a.sacrifice ? '献出' + relics[a.sacrifice].name : '妖丹 −' + prices.craft) + '　·　天工印已成'
    return true
  }
  if (a.type === 'continue') {
    finish(j)
    return true
  }
  if (a.type === 'reroll' && j.gold >= prices.reroll) {
    j.gold -= prices.reroll
    stockForge(j)
    if (stock.sold) j.stock!.sold = true
    j.notice = '炉火重燃，宝物已更替。'
    return true
  }
  if (a.type === 'enchant') {
    if (stock.enchants && !stock.enchants.includes(a.id)) return false
    const ench = enchants[a.id]
    const slot = b.reels.flatMap((r) => r.slots).find((s) => s.uid === a.uid)
    if (
      !ench ||
      !slot ||
      parts[slot.partId].tier === 'junk' ||
      hasEnchant(slot, a.id) ||
      slot.extraEnchant ||
      j.gold < askingPrice(j, ench.price)
    )
      return false
    j.gold -= askingPrice(j, ench.price)
    if (rareGift(j) === 'double' && slot.enchant !== 'none') {
      j.rareSpent = true
      slot.extraEnchant = a.id
      j.notice = '双附魔神槽 · ' + enchants[slot.enchant].name + ' ＋ ' + ench.name
    } else {
      slot.enchant = a.id
      j.notice = parts[slot.partId].name + ' · 已附' + ench.name
    }
    return true
  }
  if (a.type !== 'buy') return false
  const { item, id } = a
  const goods =
    item === 'card' ? stock.cards : item === 'part' ? stock.parts : [stock.relic, stock.secondRelic]
  if (!goods.includes(id)) return false
  const price = priceOf(item, id, j)
  if (j.gold < price) return false
  if (item === 'part') {
    if (!changePart(b, a.uid, id)) return false
    stock.parts.splice(stock.parts.indexOf(id), 1)
    j.notice = '已装入' + parts[id].name
  } else if (item === 'card') {
    b.deck.push(id)
    stock.cards.splice(stock.cards.indexOf(id), 1)
    j.notice = '已收入牌库 · ' + cards[id].name
  } else {
    if (b.relics.includes(id)) return false
    b.relics.push(id)
    stock.relic = sell(j)
    stock.secondRelic = supplement(j, stock.relic)
    j.notice = '已获得' + relics[id].name
  }
  j.gold -= price
  return true
}

function secret(j: JourneyState, a: JourneyAction) {
  if (a.type === 'continue') {
    j.notice = ''
    j.scene = 'map'
    return true
  }
  if (a.type === 'wager') {
    if (j.gold < offerings.cauldronPrice) return false
    const win = pick(j.battle, offerings.cauldronOdds)
    j.gold += win - offerings.cauldronPrice
    j.notice = win ? '开匣见金 · 获得 ' + win + ' 妖丹' : '匣中只余一缕青烟。'
  } else if (a.type === 'melt') {
    const r = j.battle.reels.find((r) => r.slots.some((s) => s.uid === a.uid))
    const keep = r?.slots.find((s) => s.uid === a.uid)
    const feed = r?.slots.find((s) => s.uid === a.consumeUid)
    if (!r || r.slots.length <= rules.minSlots || !keep || !feed || keep === feed) return false
    if (parts[keep.partId].tier === 'junk' || parts[feed.partId].tier === 'junk') return false
    const p = parts[feed.partId]
    keep.permAttackBonus += p.baseAttack + feed.permAttackBonus
    keep.permShieldBonus += p.baseShield + feed.permShieldBonus
    keep.permMultBonus = Number((keep.permMultBonus + p.addMult + feed.permMultBonus).toFixed(3))
    if (keep.enchant === 'none') {
      keep.enchant = feed.enchant
      if (feed.extraEnchant) keep.extraEnchant = feed.extraEnchant
    }
    removeSlot(r, feed)
    const b = j.battle
    b.severed = (b.severed ?? 0) + 1
    if (b.arts?.includes('barter')) j.gold += 30
    j.notice = parts[keep.partId].name + '已吸纳' + p.name + '的攻、盾与加算倍率。'
  } else return false
  j.scene = 'map'
  return true
}

export function journeyReducer(state: JourneyState, action: JourneyAction): JourneyState {
  if (state.mode !== 'challenge' && state.scene === 'ending' && action.type === 'retry')
    return createJourney({
      legacy: state.legacy,
      gear: state.gear,
      seed: state.initialSeed,
      daily: !!state.daily,
      visitor: state.visitor,
      mode: state.mode,
      machineId: state.battle.machineId,
      trial: state.battle.trial,
    })
  if (state.mode === 'challenge' && state.scene === 'ending') {
    if (action.type === 'retry') return createJourney({ seed: 0, mode: state.mode, level: state.level })
    if (action.type === 'nextChallenge' && state.stars > 0 && state.level < challenges.length)
      return createJourney({ seed: 0, mode: state.mode, level: state.level + 1 })
  }
  const j = structuredClone(state)
  if (j.legacy && j.scene !== 'battle' && j.scene !== 'ending') {
    if (action.type === 'retrain') {
      const learned = nodes.filter(([id]) => j.battle.arts?.includes(id))
      if (j.retrained || !learned.length || j.gold < 40) return state
      j.retrained = true
      j.points = (j.points ?? 0) + learned.reduce((total, n) => total + n[3], 0)
      j.gold -= 40
      j.battle.arts = []
      return j
    }
    if (action.type === 'learn') {
      const i = action.index,
        arts = (j.battle.arts ??= [])
      if (!Number.isInteger(i) || !canLearn(arts, i) || (j.points ?? 0) < nodes[i][3]) return state
      j.points = j.points! - nodes[i][3]
      arts.push(nodes[i][0])
      return j
    }
    if (action.type === 'edit') {
      const b = j.battle,
        d = b.deck,
        id = action.id
      if (!Number.isInteger(action.drop) || !d[action.drop] || j.gold < 25) return state
      if (id) {
        if (
          !cards[id] ||
          reason(id, j.legacy) ||
          cards[id].rarity === 'special' ||
          cards[id].upgraded ||
          baseCardId(d[action.drop]) === id ||
          d.filter((x) => baseCardId(x) === id).length >= (cards[id].rarity === 'rare' ? 1 : 3)
        )
          return state
        d[action.drop] = id
      } else {
        if (d.length <= 6) return state
        d.splice(action.drop, 1)
      }
      j.gold -= 25
      collectOwned(j)
      inscribeFinds(j)
      return j
    }
  }
  if (j.mutations?.length) return action.type === 'mutate' && applyMutation(j, action.index) ? j : state
  let accepted = false
  switch (j.scene) {
    case 'tower':
      accepted =
        action.type === 'towerStar'
          ? learnStar(j, action.index)
          : action.type === 'choose' && enterGate(j, action.index)
      break
    case 'map':
      accepted = action.type === 'travel' && travel(j, action.branch)
      break
    case 'reward':
      accepted = action.type === 'reward' && claim(j, action)
      break
    case 'blessing':
    case 'event':
      if (
        action.type === 'trade' &&
        j.scene === 'event' &&
        !currentNode(j).reunion &&
        !currentNode(j).friendly &&
        !currentNode(j).hidden
      ) {
        const event = stories[currentNode(j).story!]
        if (event && 'trade' in event) {
          const msg = signDeal(j.battle, event.trade, action)
          if (msg) {
            finish(j, msg)
            accepted = true
          }
        }
      } else accepted = action.type === 'choose' && choose(j, action.index, action.uid)
      break
    case 'altar':
      accepted = altar(j, action)
      break
    case 'forge':
      accepted = forge(j, action)
      break
    case 'secret':
      accepted = secret(j, action)
      break
    case 'expand':
      if (action.type !== 'continue') break
      if (action.uid !== undefined && (j.act !== 3 || !changePart(j.battle, action.uid, 'genesis'))) break
      closeVolume(j)
      j.act++
      delete j.rested
      j.step = 1
      j.battle.path = null
      Object.assign(j, survey(j.initialSeed, j.act, false, j.seenEventIds, j.echoes))
      placeVisitor(j)
      populate(j)
      delete j.ecoPulse
      j.scene = j.act === 4 ? 'altar' : 'blessing'
      j.notice = ''
      accepted = true
      break
  }
  if (!accepted) return state
  collectOwned(j)
  inscribeFinds(j)
  return j
}
