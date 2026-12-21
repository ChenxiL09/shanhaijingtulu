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
import type { BattleState, VisualEvent } from './battleTypes'
import { trialBattle, track, settleChallenge, featEarned, type Metrics } from './challenges'
import { enterGate, towerReward } from './tower'
import { challenges } from '../data/challenges'
export { challengeGoal } from './challenges'
import type { SlotEnchantType, ReelState, ReelSlotInstance } from '../types/game'
import { basicGear } from './legacy'
import { cards, enemies, parts, rules, initialSlots, enchants, relics } from '../data'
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
  prices,
  type Boon,
} from '../data/journey'
import { createBattle, nextBattle, startReel } from './combatReducer'
import { evolutionGoal } from './progression'
import { pick, shuffle, randInt } from './rng'

export interface JourneyConfig {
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
  kind: Stop
  enemyId?: string
  path: BattleState['path']
  sigil?: boolean
  story?: number
}

interface Stock {
  parts: string[]
  cards: string[]
  relic?: string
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
  marks?: Mark[]
  seenEventIds?: number[]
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
  | { type: 'craft'; sacrifice?: string }
  | { type: 'learn'; index: number }
  | { type: 'edit'; drop: number; id?: string }
  | { type: 'travel'; branch: number }
  | { type: 'choose'; index: number }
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
function survey(seed: number, act: number, tutorial = false, seen: number[] = []) {
  const rng = { seed: (seed ^ Math.imul(act, 0x9e3779b9)) >>> 0 }
  const chapter = chapters[act - 1]
  const boss = tutorial ? chapter.bosses[0] : pick(rng, chapter.bosses)
  const encounters = shuffle(
    rng,
    stories.map((_, i) => i).filter((i) => !seen.includes(i)),
  )
  // A common column must avoid the last encounter of *either* path.
  const previous = { fire: '', water: '' }
  const map = chapter.layers.map((layer) =>
    layer.map((entry, i): RouteNode => {
      const path = layer.length === 1 ? null : i === 0 ? 'fire' : 'water'
      if (entry === 'event') return { kind: entry, path, story: encounters.pop() }
      if (entry === 'altar' || entry === 'forge' || entry === 'blessing') return { kind: entry, path }
      let enemyId = entry === 'boss' ? boss : entry
      if (entry === 'normal' || entry === 'elite') {
        const pool = wildlife[act - 1][entry]
        const avoid = path ? [previous[path]] : Object.values(previous)
        const legal = pool.filter((id) => !avoid.includes(id))
        enemyId = pick(rng, legal.length ? legal : pool)
      }
      if (path) previous[path] = enemyId
      else previous.fire = previous.water = enemyId
      const sigil = entry === 'elite' && layer.every((id) => id === 'elite')
      return { kind: enemies[enemyId].rank, enemyId, path, ...(sigil ? { sigil } : {}) }
    }),
  )
  const secretStep = map.length > 3 ? 3 + randInt(rng, map.length - 3) : 1
  return { map, secretStep }
}

export function createJourney(config: JourneyConfig): JourneyState {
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
  Object.assign(j, survey(seed, 1, autoBless))
  if (autoBless) {
    j.gold += blessings[0].amount
    j.step = 2
  } else j.scene = 'blessing'
  return j
}

// Retain the current hand, RNG position and route in pre-mode browser saves.
export function restoreJourney(j: JourneyState): JourneyState {
  const restored: JourneyState = {
    ...j,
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

function rollStock(j: JourneyState, rare: boolean, count = 3): Stock {
  const pool = shuffle(j.battle, partPool(j))
  if (rare) pool.sort((a, b) => Number(b.tier === 'rare') - Number(a.tier === 'rare'))
  // Keep draft odds meaningful when a very small pack would otherwise turn
  // every future hand into a collection of direct slot selectors.
  const spells = Object.values(cards).filter(
    (c) =>
      (!needs[c.id] || (!!j.legacy && !reason(c.id, j.legacy))) &&
      (c.rarity === 'common' ||
        (c.rarity === 'rare' &&
          j.battle.deck.filter((id) => id === c.id).length <
            (j.legacy && c.id === 'wild' ? 1 : offerings.rareCardLimit))),
  )
  return {
    parts: pool.slice(0, count).map((p) => p.id),
    cards: shuffle(j.battle, spells)
      .slice(0, count)
      .map((c) => c.id),
  }
}

function mutate(j: JourneyState) {
  const { battle } = j
  if (battle.machineId !== 'sky') return
  const pool = partPool(j)
  const choices = battle.reels.flatMap((r) =>
    r.slots.filter(
      (s) => parts[s.partId].tier !== 'junk' && pool.some((p) => p.axis === r.axis && p.id !== s.partId),
    ),
  )
  if (!choices.length) return
  const slot = pick(battle, choices)
  const from = parts[slot.partId]
  const to = pick(
    battle,
    pool.filter((p) => p.axis === from.axis && p.id !== from.id),
  )
  changePart(battle, slot.uid, to.id)
  return from.name + ' → ' + to.name
}

// Called once the visual queue and any naming prompt have finished.
export function afterBattle(state: JourneyState, events: VisualEvent[] = []): JourneyState {
  if (state.scene !== 'battle') return state
  if (events.length) {
    state = { ...state, metrics: track(state.battle, state.metrics, events) }
    if (events.some((e) => e.type === 'evolve')) collectOwned(state)
    const hit = events.find((e) => e.type === 'strike')?.result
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
  if (state.mode === 'challenge') return settleChallenge(state)
  if (state.battle.phase === 'lost') return { ...state, scene: 'ending' }
  if (state.battle.phase !== 'won') return state
  const j = structuredClone(state)
  const b = j.battle
  j.wins++
  if (j.mode === 'tower') {
    const mutation = mutate(j)
    towerReward(j)
    if (mutation) j.notice = [j.notice, mutation].filter(Boolean).join('　·　')
    return j
  }
  if (j.legacy) {
    award(j, featEarned(j))
  }
  const rank = enemies[b.enemyId].rank
  if (j.mode === 'campaign' && rank === 'elite' && currentNode(j).sigil) claimMark(j, 'war')
  const { relics: pool } = spoils[rank]
  const gold = j.mode === 'campaign' ? Math.floor(spoils[rank].gold * 0.7) : spoils[rank].gold
  const relic = pool.find((id) => !b.relics.includes(id)) ?? pool[0]
  const reforged = !!relic && b.relics.includes(relic)
  if (reforged) b.bonusMult += offerings.duplicateRelicMult
  else if (relic) b.relics.push(relic)
  j.gold += gold
  if (b.path === 'water') b.hp = Math.min(b.maxHp, b.hp + pathRules.water.heal)
  const mutation = mutate(j)
  if (mutation) collectOwned(j)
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
        mutation,
      ]
        .filter(Boolean)
        .join('　·　')
    } else if (j.act === 3 && j.seals >= offerings.sealsRequired) {
      j.scene = 'expand'
      j.notice = '三印归一。北山尽处，混沌之门已开。'
    }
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
    mutation,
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
  j.scene = 'reward'
  return j
}

function claim(j: JourneyState, action: Extract<JourneyAction, { type: 'reward' }>) {
  const { id, uid } = action
  const loot = j.loot
  if (!loot) return false
  if (loot.stage === 'part') {
    if (id !== undefined && (!loot.parts.includes(id) || !changePart(j.battle, uid, id))) return false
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
  return steps.find((node) => node.path === j.battle.path) ?? steps[0]
}

export function options(j: JourneyState) {
  return (j.map[j.step] ?? []).filter((node) => !node.path || !j.battle.path || j.battle.path === node.path)
}

function wares(j: JourneyState) {
  return Object.keys(relics).filter((id) => id !== 'staff' && !j.battle.relics.includes(id))
}
function sell(j: JourneyState, old?: string) {
  const pool = wares(j)
  const fresh = pool.filter((id) => id !== old)
  return pool.length ? pick(j.battle, fresh.length ? fresh : pool) : undefined
}
function stockForge(j: JourneyState) {
  const stock = rollStock(j, false)
  stock.cards = stock.cards.slice(0, 2)
  stock.parts = stock.parts.slice(0, 2)
  stock.relic = sell(j, j.stock?.relic)
  j.stock = stock
}

function travel(j: JourneyState, branch: number) {
  const node = options(j)[branch]
  if (!node) return false
  delete j.growth
  j.step++
  j.notice = ''
  if (node.path) j.battle.path = node.path
  switch (node.kind) {
    case 'blessing':
    case 'altar':
    case 'event':
    case 'forge':
      j.scene = node.kind
      if (node.kind === 'event' && node.story != null) (j.seenEventIds ??= []).push(node.story)
      if (node.kind === 'forge') stockForge(j)
      break
    default: {
      if (j.act === 1 && j.step === 2) j.battle.seed = j.initialSeed
      j.metrics = {}
      j.battle = nextBattle(j.battle, node.enemyId!)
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
      if (!n) body.slots[0].enchant = 'omni_pattern'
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
        s.enchant = 'crimson_gold'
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

function choose(j: JourneyState, index: number) {
  const b = j.battle
  const boon = (j.scene === 'blessing' ? boonsFor(j.act) : stories[currentNode(j).story!].choices)[index]
  if (!boon || !canChoose(j, boon)) return false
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

export function restAmount(b: BattleState) {
  return Math.min(b.maxHp - b.hp, Math.ceil(b.maxHp * offerings.restRatio))
}

function altar(j: JourneyState, a: JourneyAction) {
  const b = j.battle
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
    const amount = restAmount(b)
    if (!amount) return false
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
    const count = (slot.evolutionProgress[a.target] ?? 0) + 1
    const goal = evolutionGoal(b, branch)
    slot.evolutionProgress[a.target] = count
    if (count >= goal) {
      changePart(b, slot.uid, a.target)
      finish(j, part.name + '蜕变为' + parts[a.target].name)
    } else finish(j, part.name + ' → ' + parts[a.target].name + '　进化 ' + count + '/' + goal)
  }
  return true
}

export function priceOf(item: Purchase, id: string, j?: JourneyState) {
  if (item === 'relic' && j) return prices.relic + Math.max(0, j.battle.relics.length - 2) * 15
  return item === 'part' && parts[id].tier === 'rare' ? prices.rare : prices[item]
}

function forge(j: JourneyState, a: JourneyAction) {
  const b = j.battle
  const stock = j.stock!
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
    j.notice = '炉火重燃，宝物已更替。'
    return true
  }
  if (a.type === 'enchant') {
    const ench = enchants[a.id]
    const slot = b.reels.flatMap((r) => r.slots).find((s) => s.uid === a.uid)
    if (!ench || !slot || parts[slot.partId].tier === 'junk' || slot.enchant === a.id || j.gold < ench.price)
      return false
    j.gold -= ench.price
    slot.enchant = a.id
    j.notice = parts[slot.partId].name + ' · 已附' + ench.name
    return true
  }
  if (a.type !== 'buy') return false
  const { item, id } = a
  const goods = item === 'card' ? stock.cards : item === 'part' ? stock.parts : [stock.relic]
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
    if (keep.enchant === 'none') keep.enchant = feed.enchant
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
          id === 'repair' ||
          d[action.drop] === id ||
          d.filter((x) => x === id).length >= (cards[id].rarity === 'rare' ? 1 : 3)
        )
          return state
        d[action.drop] = id
      } else {
        if (d.length <= 6) return state
        d.splice(action.drop, 1)
      }
      j.gold -= 25
      collectOwned(j)
      return j
    }
  }
  let accepted = false
  switch (j.scene) {
    case 'tower':
      accepted = action.type === 'choose' && enterGate(j, action.index)
      break
    case 'map':
      accepted = action.type === 'travel' && travel(j, action.branch)
      break
    case 'reward':
      accepted = action.type === 'reward' && claim(j, action)
      break
    case 'blessing':
    case 'event':
      accepted = action.type === 'choose' && choose(j, action.index)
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
      j.act++
      j.step = 1
      j.battle.path = null
      Object.assign(j, survey(j.initialSeed, j.act, false, j.seenEventIds))
      j.scene = j.act === 4 ? 'altar' : 'blessing'
      j.notice = ''
      accepted = true
      break
  }
  if (!accepted) return state
  collectOwned(j)
  return j
}
