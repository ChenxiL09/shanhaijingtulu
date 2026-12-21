import test from 'node:test'
import assert from 'node:assert/strict'
import { ascendedIds, initialDeck, initialSlots, machines, parts } from '../src/data'
import { arcanaIds } from '../src/data/arcana'
import { stories } from '../src/data/journey'
import { combatReducer, createBattle, nextBattle, preview, startReel } from '../src/engine/combatReducer'
import {
  afterBattle,
  createJourney,
  journeyReducer,
  restoreJourney,
  type JourneyState,
} from '../src/engine/journey'
import {
  axes,
  basicGear,
  blankLegacy,
  cardCap,
  catalog,
  gearError,
  getLabel,
  heirloomPoints,
  maxSlots,
  minSlots,
  needs,
  reason,
  requirement,
  type Gear,
} from '../src/engine/legacy'
import { evolutionGoal } from '../src/engine/progression'
import { canLearn, charms, nodes, rootFactor } from '../src/engine/roots'
import { fight } from './expedition'

function experienced() {
  return {
    ...blankLegacy(),
    wins: 60,
    elites: 12,
    bosses: 10,
    feats: 8,
    counters: 8,
    spirits: 9,
    evolutions: 10,
  }
}
function prepared() {
  const g = basicGear()
  g.charm = 'ember'
  g.deck = ['marrow', 'wild', 'pick', 'nudge', 'lock', 'tempest', 'respin']
  g.axes.head = ['bixie', 'deer', 'snake', 'fox']
  g.axes.wing = ['prayer', 'plume', 'swift']
  g.axes.aura = ['aurora', 'drought', 'night']
  return g
}

// Feed the same settlement entry point as a completed animation queue. The
// integration run below additionally performs real spins and attacks.
function victory(j: JourneyState, enemyId: string) {
  return afterBattle({ ...j, scene: 'battle', battle: { ...j.battle, enemyId, enemyHp: 0, phase: 'won' } })
}

test('图鉴目录无重名，新增天命、造物、信物在各自条件达到时解锁', () => {
  const all = catalog()
  assert.equal(all.length, new Set(all).size)
  assert.ok(all.every((id) => getLabel(id) && getLabel(id) !== id))
  for (const excluded of ['rock', 'rot', 'repair']) assert.ok(!all.includes(excluded))
  const additions = [...arcanaIds, ...ascendedIds, ...charms.map(([id]) => id)]
  assert.deepEqual(new Set(additions), new Set(Object.keys(needs)))
  for (const id of additions) {
    assert.ok(all.includes(id), id)
    const [field, goal] = requirement(id)!
    assert.ok(goal > 0)
    const l = blankLegacy()
    l[field] = goal - 1
    assert.ok(reason(id, l), id)
    l[field]++
    assert.equal(reason(id, l), '', id)
  }
  assert.ok(reason('witch', experienced()))
  assert.equal(reason('witch', { ...blankLegacy(), found: ['witch'] }), '')
  assert.deepEqual(
    [0, 1, 2, 4, 6, 8, 20].map((bosses) => heirloomPoints({ ...blankLegacy(), bosses })),
    [0, 0, 1, 2, 3, 4, 4],
  )
})

test('战利品实际装盘或入手即点亮图鉴，未选中、跳过、非法槽位均不收录', () => {
  const j = victory(createJourney({ seed: 12, autoBless: true }), 'xingxing')
  j.loot = { stage: 'part', gold: 22, cards: ['triple', 'pick'], parts: ['dragonHead', 'ghost'] }
  const initial = structuredClone(j)
  assert.equal(journeyReducer(j, { type: 'reward', id: 'dragonHead', uid: 'body-0' }), j)
  const part = journeyReducer(j, { type: 'reward', id: 'dragonHead', uid: 'head-0' })
  assert.equal(reason('dragonHead', part.legacy!), '')
  assert.ok(reason('triple', part.legacy!))
  const skip = journeyReducer(part, { type: 'reward' })
  assert.ok(reason('triple', skip.legacy!))
  const card = journeyReducer(part, { type: 'reward', id: 'triple' })
  assert.equal(reason('triple', card.legacy!), '')
  assert.ok(reason('ghost', card.legacy!))
  assert.ok(reason('pick', card.legacy!))
  assert.deepEqual(card.growth?.unlocks, [...j.growth!.unlocks, 'dragonHead', 'triple'])
  assert.equal(card.growth?.gained, j.growth?.gained)
  assert.equal(card.points, j.points)
  assert.deepEqual(j, initial)
})

test('购买、赐福、奇遇直接收录，移除后保留且不重复奖励', () => {
  const j = createJourney({ seed: 12 })
  const gift = journeyReducer(j, { type: 'choose', index: 2 })
  assert.equal(reason('wild', gift.legacy!), '')
  assert.equal(gift.points, 0)
  const forge: JourneyState = {
    ...j,
    scene: 'forge',
    gold: 200,
    stock: { cards: ['triple'], parts: ['iron'] },
  }
  const buy = { type: 'buy', item: 'card', id: 'triple' } as const
  const poor = { ...forge, gold: 0 }
  assert.equal(journeyReducer(poor, buy), poor)
  const card = journeyReducer(forge, buy)
  assert.equal(reason('triple', card.legacy!), '')
  assert.ok(reason('iron', card.legacy!))
  const part = journeyReducer(card, { type: 'buy', item: 'part', id: 'iron', uid: 'body-0' })
  assert.equal(reason('iron', part.legacy!), '')
  assert.deepEqual(part.growth, { gained: 0, unlocks: ['triple', 'iron'] })
  const drop = journeyReducer(part, { type: 'edit', drop: part.battle.deck.length - 1 })
  assert.equal(reason('triple', drop.legacy!), '')
  assert.ok(!drop.battle.deck.includes('triple'))
  for (const [name, item] of [
    ['羿射九日', 'triple'],
    ['精卫填海', 'pick'],
    ['扶桑神木', 'phoenix'],
  ]) {
    const story = stories.findIndex((s) => s.name === name)
    const encounter: JourneyState = { ...j, scene: 'event', map: [[{ kind: 'event', path: null, story }]] }
    const gained = journeyReducer(encounter, { type: 'choose', index: 0 })
    assert.equal(reason(item, gained.legacy!), '')
    assert.deepEqual(gained.growth, { gained: 0, unlocks: [item] })
    const same = journeyReducer({ ...gained, scene: 'event' }, { type: 'choose', index: 0 })
    assert.equal(same.legacy!.found.filter((id) => id === item).length, 1)
    assert.deepEqual(same.growth, gained.growth)
    assert.ok(reason(item, j.legacy!))
  }
})

test('战中蜕变与旧档漏记可直接补录，不读取临时手牌、库存或废槽', () => {
  const j = createJourney({ seed: 10, autoBless: true })
  j.battle.reels[0].slots[0].partId = 'zouwu'
  const evolved = afterBattle(j, [{ type: 'evolve', reel: 0, partId: 'zouwu' }])
  assert.equal(reason('zouwu', evolved.legacy!), '')
  assert.ok(reason('zouwu', j.legacy!))
  const win = victory(evolved, 'xingxing')
  assert.equal(win.growth?.unlocks.filter((id) => id === 'zouwu').length, 1)
  j.battle.deck.push('triple')
  j.battle.hand.push('pick', 'repair')
  j.battle.reels[2].slots[0].partId = 'rock'
  j.stock = { cards: ['wild'], parts: ['ghost'] }
  const old = structuredClone(j)
  const repaired = restoreJourney(j)
  assert.deepEqual(j, old)
  assert.deepEqual(repaired.legacy?.found.sort(), ['triple', 'zouwu'])
  assert.deepEqual(restoreJourney(repaired), repaired)
})

test('五机匣初始配置独立，整备约束区分天命稀有度与各轴槽数', () => {
  for (const id of Object.keys(machines)) {
    const g = basicGear(id)
    assert.equal(gearError(g, id, blankLegacy()), '', id)
    for (const a of axes) {
      assert.ok(g.axes[a].length >= minSlots(a, id))
      assert.ok(g.axes[a].length <= maxSlots(a, id))
      assert.ok(g.axes[a].every((x) => parts[x].axis === a))
    }
    const original = structuredClone(g)
    g.deck.pop()
    g.axes.head.splice(0, 1)
    g.axes.wing.splice(0, 1)
    assert.deepEqual(basicGear(id), original)
  }
  assert.deepEqual([cardCap('lock'), cardCap('marrow'), cardCap('pick')], [3, 2, 1])
  function reject(change: (gear: Gear) => void) {
    const g = basicGear()
    change(g)
    assert.ok(gearError(g, 'bronze', experienced()), JSON.stringify(g))
  }
  reject((g) => g.deck.splice(0, 2))
  reject((g) => g.deck.push('blood', 'marrow', 'wild', 'pick', 'tempest'))
  reject((g) => g.deck.push('repair'))
  reject((g) => g.deck.push('nudge'))
  reject((g) => g.deck.push('marrow', 'marrow', 'marrow'))
  reject((g) => g.deck.push('pick', 'pick'))
  reject((g) => g.deck.push('pick', 'wild', 'tempest', 'graft'))
  reject((g) => (g.axes.body[0] = 'deer'))
  reject((g) => (g.axes.tail[0] = 'rock'))
  reject((g) => g.axes.head.splice(0, 3))
  reject((g) => g.axes.aura.push('thunder', 'drought'))
  reject((g) => g.axes.head.splice(0, 2, 'bixie', 'baize'))
  reject((g) => (g.axes.head[2] = 'tiger'))
  reject((g) => (g.charm = 'missing'))
})

test('整备未解锁时退回初始值，合法整备从首战一直延续到扩翼、开天象', () => {
  const gear = prepared()
  assert.ok(gearError(gear, 'bronze', blankLegacy()))
  const blocked = createJourney({ seed: 17, gear })
  assert.equal(blocked.gear, undefined)
  assert.deepEqual(blocked.battle.deck, [...initialDeck, 'bellCast'])
  assert.deepEqual(
    blocked.battle.reels[0].slots.map((s) => s.partId),
    initialSlots.head,
  )
  const legacy = experienced()
  assert.equal(gearError(gear, 'bronze', legacy), '')
  let j = createJourney({ seed: 17, gear, legacy })
  assert.equal(j.points, 4)
  assert.equal(j.battle.reels.length, 3)
  assert.deepEqual(j.battle.deck, [...gear.deck, 'bellCast'])
  assert.deepEqual(
    j.battle.reels[0].slots.map((s) => s.partId),
    gear.axes.head,
  )
  assert.equal(j.battle.charm, 'ember')
  assert.equal(j.battle.costs[0], 0)
  gear.axes.wing.length = 0
  gear.deck.pop()
  legacy.wins = 0
  assert.deepEqual(j.gear, prepared())
  assert.equal(j.legacy?.wins, 60)
  for (const [i, id] of ['xingtian', 'taotie'].entries()) {
    j = victory(j, id)
    const axis = i === 0 ? 'wing' : 'aura'
    assert.equal(j.scene, 'expand')
    assert.deepEqual(
      j.battle.reels[i + 3].slots.map((s) => s.partId),
      prepared().axes[axis],
    )
    assert.equal(j.growth?.gained, 3)
    assert.equal(j.points, 4 + 3 * (i + 1))
    j = journeyReducer(j, { type: 'continue' })
  }
  assert.equal(j.legacy?.bosses, 12)
})

test('问道、三战、天梯均不继承游历整备、解锁、悟点或战间改编', () => {
  for (const mode of ['challenge', 'tower', 'sandbox'] as const) {
    const j = createJourney({ mode, seed: 1, gear: prepared(), legacy: experienced() })
    assert.deepEqual(j, createJourney({ mode, seed: 1 }))
    assert.equal(j.battle.campaign, undefined)
    assert.equal(j.legacy, undefined)
    assert.equal(j.points, undefined)
    const after = { ...j, scene: 'map' as const }
    assert.equal(journeyReducer(after, { type: 'learn', index: 0 }), after)
    assert.equal(journeyReducer(after, { type: 'edit', drop: 0 }), after)
  }
})

test('真实首战获得悟点与即时新卡，领取不可重复，跨战与同种重试的保留范围不同', () => {
  const before = blankLegacy()
  let j = createJourney({ seed: 2026, autoBless: true, legacy: before })
  for (let n = 0; n < 40 && j.scene === 'battle'; n++) {
    const [battle, events] = combatReducer(j.battle, fight(j.battle))
    assert.ok(events.length)
    j = afterBattle({ ...j, battle }, events)
  }
  assert.equal(j.scene, 'reward')
  assert.deepEqual(before, blankLegacy())
  assert.equal(j.points, 1)
  assert.equal(j.legacy?.wins, 1)
  assert.deepEqual(j.legacy?.kills, ['xingxing'])
  assert.ok(j.growth?.unlocks.includes('marrow'))
  assert.ok(j.loot?.cards.includes('marrow'))
  assert.equal(afterBattle(j), j)
  assert.equal(journeyReducer(j, { type: 'reward', id: 'marrow' }), j)
  j = journeyReducer(j, { type: 'learn', index: 0 })
  assert.equal(j.points, 0)
  j = journeyReducer(j, { type: 'reward' })
  const claim = { type: 'reward', id: 'marrow' } as const
  j = journeyReducer(j, claim)
  assert.equal(j.scene, 'map')
  assert.equal(journeyReducer(j, claim), j)
  assert.equal(j.battle.deck.filter((id) => id === 'marrow').length, 1)
  j = journeyReducer(j, { type: 'travel', branch: 0 })
  assert.equal(j.growth, undefined)
  assert.equal(j.battle.freeLocks, 2)
  assert.deepEqual(j.battle.arts, ['needle'])
  assert.equal(j.battle.enemyId, j.map[2][0].enemyId)
  assert.equal(j.map[2][0].kind, 'normal')
  const lost = afterBattle({ ...j, battle: { ...j.battle, hp: 0, phase: 'lost' } })
  assert.deepEqual(lost.legacy, j.legacy)
  const retry = journeyReducer(lost, { type: 'retry' })
  assert.equal(retry.initialSeed, 2026)
  assert.deepEqual(retry.legacy, j.legacy)
  assert.equal(retry.wins, 0)
  assert.equal(retry.points, 0)
  assert.deepEqual(retry.battle.arts, [])
  assert.deepEqual(retry.battle.deck, [...initialDeck, 'bellCast'])
})

test('精英累计与首领悟点分开记账，晋升弹窗未关闭不提前结算', () => {
  const j = createJourney({ seed: 11, autoBless: true })
  j.battle.pendingSpecies = 'example'
  const waiting = victory(j, 'fox')
  assert.equal(waiting.scene, 'battle')
  assert.equal(waiting.points, 0)
  assert.equal(waiting.legacy?.wins, 0)
  waiting.battle.pendingSpecies = null
  waiting.metrics = { seal: 2, break: 3, evolve: 1 }
  const win = afterBattle(waiting)
  assert.equal(win.points, 2)
  assert.equal(win.legacy?.elites, 1)
  assert.equal(win.legacy?.bosses, 0)
  assert.equal(win.legacy?.spirits, 2)
  assert.equal(win.legacy?.counters, 3)
  assert.equal(win.legacy?.evolutions, 1)
  assert.ok(win.growth?.unlocks.includes('gouMang'))
  const repeat = victory({ ...win, metrics: {} }, 'fox')
  assert.equal(repeat.legacy?.elites, 2)
  assert.deepEqual(repeat.legacy?.kills, ['fox'])
  assert.equal(repeat.points, 4)
  assert.ok(!repeat.growth?.unlocks.includes('gouMang'))
})

test('达成战功的一战直接记录对应解锁和额外奖励', () => {
  const legacy = { ...blankLegacy(), wins: 2, feats: 1 }
  const j = createJourney({ seed: 0, autoBless: true, legacy })
  const win = victory({ ...j, metrics: { counter: 1 } }, 'xingxing')
  assert.equal(win.feats, 1)
  assert.equal(win.legacy?.feats, 2)
  assert.equal(win.loot?.cards.length, 4)
  assert.equal(reason('escrow', win.legacy!), '')
  assert.ok(win.growth?.unlocks.includes('escrow'))
  assert.ok(win.loot?.cards.includes('escrow'))
  assert.ok(win.loot?.cards.includes('ransom'))
  assert.equal(new Set(win.loot?.cards).size, 4)
})

test('战间删换牌逐次扣费，拒绝非法牌、同名、过量、越界、余额不足与低于六张', () => {
  const start = createJourney({ seed: 4, legacy: { ...blankLegacy(), wins: 1 } })
  const replace = { type: 'edit', drop: 0, id: 'marrow' } as const
  for (const scene of ['battle', 'ending'] as const) {
    const state = { ...start, scene }
    assert.equal(journeyReducer(state, replace), state)
    assert.equal(journeyReducer(state, { type: 'learn', index: 0 }), state)
  }
  const paid = journeyReducer(start, replace)
  assert.equal(paid.gold, start.gold - 25)
  assert.equal(paid.battle.deck[0], 'marrow')
  assert.equal(start.battle.deck[0], 'nudge')
  for (const id of ['marrow', 'repair', 'wild', 'unknown', 'gather+', 'bellCast', 'kinVow']) {
    assert.equal(journeyReducer(paid, { ...replace, id }), paid)
  }
  for (const drop of [-1, 0.5, paid.battle.deck.length])
    assert.equal(journeyReducer(paid, { ...replace, drop }), paid)
  const full = createJourney({ seed: 4, legacy: experienced(), gear: prepared() })
  assert.equal(journeyReducer(full, { ...replace, id: 'wild' }), full)
  const deletion = { type: 'edit', drop: 0 } as const
  const seven = journeyReducer(full, deletion)
  assert.equal(seven.battle.deck.length, 7)
  const six = journeyReducer(seven, deletion)
  assert.equal(six.battle.deck.length, 6)
  assert.equal(journeyReducer(six, deletion), six)
  const poor = { ...paid, gold: 24 }
  assert.equal(journeyReducer(poor, deletion), poor)
  const ready = journeyReducer(journeyReducer(paid, { type: 'choose', index: 0 }), {
    type: 'travel',
    branch: 0,
  })
  assert.deepEqual([...ready.battle.drawPile, ...ready.battle.hand].sort(), [...paid.battle.deck].sort())
})

test('三条天赋树必须从起点进入，左右分支均可汇合，重复学习、余额不足和越级均不扣点', () => {
  assert.equal(nodes.length, 15)
  for (const base of [0, 5, 10])
    for (const branch of [1, 2]) {
      let j = { ...createJourney({ seed: 2 }), points: 11 } as JourneyState
      const learn = (index: number) => journeyReducer(j, { type: 'learn', index })
      assert.equal(learn(base + 3), j)
      assert.equal(learn(base + 4), j)
      for (const offset of [0, branch, 3, 4]) {
        const index = base + offset
        assert.ok(canLearn(j.battle.arts!, index))
        const before = j
        j = learn(index)
        assert.equal(j.points, before.points! - nodes[index][3])
        assert.equal(learn(index), j)
        assert.equal(j.battle.arts!.at(-1), nodes[index][0])
      }
      assert.equal(j.points, 0)
      assert.equal(learn(base + 3 - branch), j)
      assert.equal(learn(-1), j)
      assert.equal(learn(15), j)
    }
})

test('散财与刻骨同时计入造物坛及灵墟，凿槽成长只在本局跨战继承', () => {
  let j = createJourney({ seed: 12 })
  j.scene = 'altar'
  j.battle.arts = ['draft', 'barter', 'incise']
  const original = j.gold
  const remove = { type: 'remove', uid: j.battle.reels[0].slots[0].uid } as const
  j = journeyReducer(j, remove)
  assert.equal(j.gold, original + 30)
  assert.equal(j.battle.severed, 1)
  assert.equal(journeyReducer(j, remove), j)
  j.scene = 'secret'
  const [keep, feed] = j.battle.reels[1].slots
  j = journeyReducer(j, { type: 'melt', uid: keep.uid, consumeUid: feed.uid })
  assert.equal(j.gold, original + 60)
  const b = nextBattle(j.battle, 'lushu')
  assert.equal(b.severed, 2)
  assert.equal(rootFactor(b, preview(b).formation), 1.25 ** 2)
  assert.equal(rootFactor({ ...b, severed: 99 }, preview(b).formation), 1.25 ** 3)
})

test('兽祖天赋缩短蜕变与晋升需求，机匣叠加后仍保留最低门槛', () => {
  const b = createBattle({ seed: 9, enemyId: 'gudiao', campaign: true, arts: ['molt', 'kin'] })
  const branch = parts.fox.evolutions!.find((x) => x.targetPartId === 'witch')!
  assert.equal(evolutionGoal(b, branch), 1)
  assert.equal(evolutionGoal({ ...b, machineId: 'fox' }, branch), 1)
  assert.equal(evolutionGoal({ ...b, trial: 10 }, branch), 2)
  for (const machineId of ['bronze', 'abyss']) {
    let s = { ...b, machineId }
    for (let n = 1; n <= 2; n++) {
      s.phase = 'modify'
      s = combatReducer(s, { type: 'attack' })[0]
      assert.equal(!!s.pendingSpecies, n === 2)
    }
  }
})

test('六种信物分别作用于首手、次回、破盾、锁轴、相生和首次重转', () => {
  const make = (charm: string) =>
    createBattle({ seed: 6, enemyId: 'lushu', campaign: true, charm, deck: Array(12).fill('gather') })
  assert.deepEqual(make('ember').costs, [0, 1, 1, 1])
  const shell = make('shell')
  shell.hp = 30
  shell.phase = 'modify'
  const rescued = combatReducer(shell, { type: 'attack' })[0]
  assert.equal(rescued.turn, 2)
  assert.equal(rescued.energy, 4)
  assert.equal(rescued.hand.length, 6)
  const bell = combatReducer(make('bell'), { type: 'spin' })[0]
  assert.ok(bell.spell.freeSpin)
  const eye = make('eye')
  eye.spell.respins = 1
  assert.equal(rootFactor(eye, preview(eye).formation), 1.45)
  eye.reels[0].locked = true
  assert.equal(rootFactor(eye, preview(eye).formation), 1)
  const jaw = make('jaw')
  jaw.enemyShield = 70
  assert.equal(rootFactor(jaw, preview(jaw).formation), 1.3)
  jaw.enemyShield = 0
  assert.equal(rootFactor(jaw, preview(jaw).formation), 1)
  const scale = make('scale')
  scale.reels = [startReel('head', ['fox']), startReel('body', ['serpent']), startReel('tail', ['bone'])]
  scale.phase = 'modify'
  assert.equal(preview(scale).formation.kind, 'cycle')
  assert.equal(combatReducer(scale, { type: 'attack' })[0].freeLocks, 3)
})

test('旧档迁移保留路线、牌序、胜场与下次转动，两次载入不重复补发悟点', () => {
  const current = createJourney({ seed: 20, autoBless: true })
  current.battle.reels[0].slots[0].partId = 'zouwu'
  const old = JSON.parse(JSON.stringify(current))
  delete old.legacy
  delete old.points
  delete old.battle.campaign
  delete old.battle.arts
  old.wins = 5
  old.feats = 3
  const saved = structuredClone(old)
  const restored = restoreJourney(old)
  assert.deepEqual(old, saved)
  assert.deepEqual(restored.map, old.map)
  assert.deepEqual(restored.battle.hand, old.battle.hand)
  assert.equal(restored.battle.seed, old.battle.seed)
  assert.equal(restored.battle.campaign, true)
  assert.deepEqual(restored.battle.arts, [])
  assert.equal(restored.points, 5)
  assert.equal(restored.legacy?.wins, 5)
  assert.equal(restored.legacy?.feats, 3)
  assert.ok(restored.legacy?.found.includes('zouwu'))
  const before = combatReducer(current.battle, { type: 'spin' })[0]
  const after = combatReducer(restored.battle, { type: 'spin' })[0]
  assert.deepEqual(after.reels, before.reels)
  assert.equal(after.seed, before.seed)
  assert.deepEqual(restoreJourney(JSON.parse(JSON.stringify(restored))), restored)
})
