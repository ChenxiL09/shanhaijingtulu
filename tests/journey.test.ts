import test from 'node:test'
import assert from 'node:assert/strict'
import { blessings, chapters, gauntlet, stories } from '../src/data/journey'

test('卷章配置保留南山经的分合顺序，终卷无普通兽', () => {
  assert.deepEqual(
    chapters.map((c) => c.layers.length),
    [11, 13, 11, 2],
  )
  assert.deepEqual(
    chapters[0].layers.map((l) => l.length),
    [1, 1, 1, 3, 3, 3, 1, 3, 3, 1, 1],
  )
  assert.deepEqual(chapters[0].layers.slice(0, 3), [['blessing'], ['xingxing'], ['normal']])
  assert.deepEqual(chapters[0].layers.slice(-2), [['altar'], ['boss']])
  assert.deepEqual(chapters[3].layers, [['altar'], ['boss']])
  assert.deepEqual(gauntlet, ['xingxing', 'fox', 'xingtian'])
  for (const chapter of chapters) {
    assert.ok(chapter.bosses.length)
    assert.equal(chapter.layers.at(-1)?.[0], 'boss')
    assert.ok(chapter.layers.every((l) => l.length === 1 || l.length === 3))
  }
})

test('每次起卦与奇遇均有无损选项', () => {
  for (const options of [blessings, ...stories.map((s) => s.choices)]) {
    assert.ok(options.some((option) => ['coin', 'life', 'rest'].includes(option.id)))
  }
})

import { enemies, cards, parts, initialSlots, relics } from '../src/data'
import { prices, spoils, trailNames, returningStories, pathRules } from '../src/data/journey'

test('敌人、奇遇、商品和扩轴配置引用完整', () => {
  for (const c of chapters) {
    for (const entry of c.layers.flat()) assert.ok(entry in trailNames || enemies[entry], entry)
    for (const id of c.bosses) assert.equal(enemies[id].rank, 'boss')
  }
  for (const item of [...blessings, ...stories.flatMap((s) => [...s.choices])]) {
    if ('cardId' in item) assert.ok(cards[item.cardId])
  }
  for (const id of [...spoils.elite.relics, ...spoils.boss.relics]) assert.ok(relics[id])
  for (const [axis, ids] of Object.entries(initialSlots)) {
    for (const id of ids) assert.equal(parts[id].axis, axis)
  }
})

import { createJourney, afterBattle, journeyReducer } from '../src/engine/journey'
import { combatReducer } from '../src/engine/combatReducer'

test('种子 0 连战实录，无跳关或预设伤害，保留奖励并击败刑天', () => {
  let j = createJourney({ mode: 'sandbox', seed: 0 })
  for (const enemyId of gauntlet) {
    assert.equal(j.battle.enemyId, enemyId)
    if (enemyId === 'xingtian') {
      assert.deepEqual(j.battle.relics, ['xuanyuan'])
      assert.equal(j.battle.reels[0].brokenTurns, 2)
    }
    while (j.scene === 'battle') {
      const action = fight(j.battle)
      const [battle, events] = combatReducer(j.battle, action)
      assert.ok(events.length, JSON.stringify(action))
      j = afterBattle({ ...j, battle }, events)
      assert.ok(j.battle.turn < 100)
    }
    if (enemyId === 'xingtian') break
    assert.equal(j.scene, 'reward')
    assert.equal(j.loot?.parts.length, 3)
    assert.equal(j.loot?.cards.length, 3)
    j = journeyReducer(j, plan(j, 0, false))
    const pick = plan(j, 0, false)
    j = journeyReducer(j, pick)
    if (pick.type === 'reward' && pick.id) assert.ok(j.battle.deck.includes(pick.id))
    assert.equal(j.scene, 'battle')
  }
  assert.equal(j.scene, 'ending')
  assert.equal(j.wins, 3)
  assert.equal(j.battle.phase, 'won')
  assert.equal(j.battle.enemyHp, 0)
  assert.equal(j.lastStrike?.enemyId, 'xingtian')
  assert.ok(j.lastStrike.damage > 0)
  assert.deepEqual(journeyReducer(j, { type: 'retry' }), createJourney({ mode: 'sandbox', seed: 0 }))
})

test('主线重开取开局种子、机匣和天劫等级，清空上局战果', () => {
  const j = createJourney({ mode: 'campaign', seed: 320, machineId: 'kunlun', trial: 4 })
  const lost = { ...structuredClone(j), scene: 'ending' as const, wins: 4 }
  lost.battle.seed = 1
  lost.battle.phase = 'lost'
  assert.deepEqual(journeyReducer(lost, { type: 'retry' }), j)
  assert.equal(journeyReducer(j, { type: 'retry' }), j)
})

test('无效替换不消耗奖励，正确替换保留槽位附魔和成长', () => {
  const run = createJourney({ mode: 'sandbox', seed: 11 })
  run.battle.phase = 'won'
  const j = afterBattle(run)
  assert.equal(j.gold, 82)
  assert.equal(afterBattle(j), j)
  const id = j.loot!.parts[0]
  const reel = j.battle.reels.find((r) => r.axis === parts[id].axis)!
  const slot = reel.slots.find((s) => s.partId !== id)!
  slot.enchant = 'crimson_gold'
  slot.permAttackBonus = 4
  slot.evolutionProgress = { dummy: 2 }
  assert.equal(journeyReducer(j, { type: 'reward', id, uid: 'bad' }), j)
  const next = journeyReducer(j, { type: 'reward', id, uid: slot.uid })
  const changed = next.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === slot.uid)
  assert.deepEqual(changed, { ...slot, partId: id, evolutionProgress: {} })
  assert.equal(next.loot?.stage, 'card')
  assert.equal(j.loot?.stage, 'part')
  assert.notEqual(slot.partId, id)
})

import { createBattle } from '../src/engine/combatReducer'
import {
  currentNode,
  options,
  fortune,
  advancedProgress,
  salePrice,
  type JourneyAction,
  type JourneyState,
} from '../src/engine/journey'
import { rules, enchants, upgradeId, isUpgradeable } from '../src/data'

test('教程保留 2026 职业牌序，三道第二站后换邻道，合流后仍有地脉效力', () => {
  const intro = createJourney({ seed: 2026, autoBless: true })
  assert.deepEqual(intro.battle, createBattle({ seed: 2026, enemyId: 'xingxing', campaign: true }))
  assert.equal(intro.gold, rules.coins + 30)
  assert.equal(intro.step, 2)
  assert.equal(intro.map.length, 11)
  const start = createJourney({ seed: 2026 })
  const manual = journeyReducer(journeyReducer(start, { type: 'choose', index: 0 }), {
    type: 'travel',
    branch: 0,
  })
  assert.deepEqual(manual.battle, intro.battle)
  for (const [branch, path] of ['fire', null, 'water'].entries()) {
    let j: JourneyState = { ...intro, scene: 'map', step: 3, trail: [0, 0, 0] }
    assert.equal(options(j).length, 3)
    j = journeyReducer(j, { type: 'travel', branch })
    assert.equal(currentNode(j).path, path)
    assert.equal(options(j).length, 1)
    j.scene = 'map'
    assert.equal(journeyReducer(j, { type: 'travel', branch: 1 }), j)
    j = journeyReducer(j, { type: 'travel', branch: 0 })
    assert.equal(currentNode(j).path, path)
    assert.deepEqual(
      options(j).map((n) => n.lane),
      [0, 1, 2].filter((k) => Math.abs(k - branch) <= 1),
    )
    j.scene = 'map'
    const nextLane = branch === 1 ? 2 : 1
    const crossed = journeyReducer(j, {
      type: 'travel',
      branch: options(j).findIndex((n) => n.lane === nextLane),
    })
    assert.equal(currentNode(crossed).lane, nextLane)
    assert.deepEqual(crossed.trail, [0, 0, 0, branch, branch, nextLane])
    j = journeyReducer(j, { type: 'travel', branch: options(j).findIndex((n) => n.lane === branch) })
    assert.equal(j.step, 6)
    assert.equal(j.battle.energy, 2)
    j.battle.hp = 50
    j.battle.phase = 'won'
    j = afterBattle(j)
    assert.equal(j.battle.hp, path === 'water' ? 51 : 50)
    assert.equal(
      j.loot?.gold,
      Math.floor(spoils.elite.gold * 0.7) + (branch === 1 ? pathRules.ridge.gold : 0),
    )
    assert.ok(j.loot?.parts.every((id) => parts[id].tier === 'rare'))
    j.scene = 'map'
    assert.equal(options(j).length, 1)
    j = journeyReducer(j, { type: 'travel', branch: 0 })
    assert.equal(j.scene, 'forge')
    assert.equal(j.battle.path, path)
    assert.equal(options(j).length, 3)
  }
})

test('造物坛不会破坏三槽下限，进化保留永久附魔', () => {
  let j = createJourney({ seed: 32 })
  j.scene = 'altar'
  const fox = j.battle.reels[0].slots[2]
  fox.enchant = 'soul_jade'
  fox.evolutionProgress = { witch: 1 }
  j = journeyReducer(j, { type: 'evolve', uid: fox.uid, target: 'witch' })
  assert.equal(j.battle.reels[0].slots[2].partId, 'witch')
  assert.equal(j.battle.reels[0].slots[2].enchant, 'soul_jade')
  for (let i = 0; i < 4; i++) {
    j.scene = 'altar'
    j = journeyReducer(j, { type: 'remove', uid: j.battle.reels[1].slots[0].uid })
  }
  assert.equal(j.battle.reels[1].slots.length, 3)
  assert.equal(j.scene, 'altar')
})

test('铸炉刷新可重现，附魔和购物不超支，不允许重复领取法宝', () => {
  const source = createJourney({ seed: 78 })
  source.scene = 'map'
  source.step = 6
  source.gold = 500
  const forge = journeyReducer(source, { type: 'travel', branch: 0 })
  const roll: JourneyAction = { type: 'reroll' }
  assert.deepEqual(journeyReducer(forge, roll), journeyReducer(structuredClone(forge), roll))
  let j = forge
  const uid = j.battle.reels[0].slots[0].uid
  const absent = Object.values(enchants).find((e) => !forge.stock!.enchants!.includes(e.id))!
  assert.equal(journeyReducer(j, { type: 'enchant', uid, id: absent.id }), j)
  for (const id of forge.stock!.enchants!) {
    const ench = enchants[id]
    const cost = j.gold - ench.price
    j = journeyReducer(j, { type: 'enchant', uid, id: ench.id })
    assert.equal(j.gold, cost)
    assert.equal(j.battle.reels[0].slots[0].enchant, ench.id)
    assert.equal(journeyReducer(j, { type: 'enchant', uid, id: ench.id }), j)
  }
  const buy: JourneyAction = { type: 'buy', item: 'relic', id: j.stock!.relic! }
  j = journeyReducer(j, buy)
  assert.ok(j.battle.relics.includes(buy.id))
  assert.equal(journeyReducer(j, buy), j)
  j.gold = 0
  assert.equal(journeyReducer(j, roll), j)
  assert.equal(journeyReducer(j, { type: 'buy', item: 'card', id: j.stock!.cards[0] }), j)
})

test('灵墟合槽仅允许同轴，吸收基础属性并继承附魔', () => {
  const j = createJourney({ seed: 71 })
  j.scene = 'secret'
  const [keep, consume] = j.battle.reels[0].slots
  consume.enchant = 'crimson_gold'
  const a: JourneyAction = { type: 'melt', uid: keep.uid, consumeUid: consume.uid }
  assert.equal(journeyReducer(j, { ...a, consumeUid: j.battle.reels[1].slots[0].uid }), j)
  const next = journeyReducer(j, a)
  assert.equal(next.scene, 'map')
  const slots = next.battle.reels[0].slots
  assert.equal(slots.length, 5)
  assert.equal(slots[0].permAttackBonus, parts[consume.partId].baseAttack)
  assert.equal(slots[0].enchant, consume.enchant)
  assert.equal(journeyReducer(next, a), next)
})

test('击败刑天扩出第四轴，存档往返后延续进度', () => {
  const run = createJourney({ seed: 2026, autoBless: true })
  run.step = 11
  run.battle.enemyId = 'xingtian'
  run.battle.phase = 'won'
  const j = afterBattle(run)
  assert.equal(j.scene, 'expand')
  assert.equal(j.battle.reels.length, 4)
  assert.deepEqual(
    j.battle.reels[3].slots.map((s) => s.partId),
    initialSlots.wing,
  )
  const next = journeyReducer(JSON.parse(JSON.stringify(j)), { type: 'continue' })
  assert.equal(next.act, 2)
  assert.equal(next.scene, 'blessing')
  assert.equal(next.battle.reels.length, 4)
  assert.ok(next.battle.relics.includes('scroll'))
})

import { expedition, fight, plan } from './expedition'

test('西山闭卷解锁天象，集齐三印才进入终卷，辟地可选且保留附魔', () => {
  let j = createJourney({ seed: 42, autoBless: true })
  function clear(id: string) {
    j.step = j.map.length
    j.scene = 'battle'
    j.battle.enemyId = id
    j.battle.phase = 'won'
    j = afterBattle(j)
  }
  clear('xingtian')
  j = journeyReducer(j, { type: 'continue' })
  assert.equal(j.map.length, 13)
  clear('taotie')
  assert.equal(j.scene, 'expand')
  const aura = j.battle.reels[4]
  assert.deepEqual(
    aura.slots.map((s) => s.partId),
    initialSlots.aura,
  )
  aura.slots[0].enchant = 'crimson_gold'
  j = journeyReducer(j, { type: 'continue' })
  j.seals = 2
  assert.equal(j.map.length, 11)
  const before = structuredClone(j)
  clear('gonggong')
  assert.equal(j.scene, 'ending')
  j = before
  j.seals++
  clear('gonggong')
  assert.equal(j.scene, 'expand')
  const skip = journeyReducer(j, { type: 'continue' })
  assert.equal(skip.battle.reels[4].slots[0].partId, initialSlots.aura[0])
  j = journeyReducer(j, { type: 'continue', uid: aura.slots[0].uid })
  assert.equal(j.act, 4)
  assert.equal(j.map.length, 2)
  assert.equal(j.map[1][0].enemyId, 'chaos')
  assert.equal(j.scene, 'altar')
  assert.equal(j.battle.reels[4].slots[0].partId, 'genesis')
  assert.equal(j.battle.reels[4].slots[0].enchant, 'crimson_gold')
})

test('有无天赋均能以真实动作覆盖三条地脉、北山新怪与轮换首领，混沌二阶后通关', () => {
  for (const talents of [false, true]) {
    const seen = new Set<string>()
    for (const [branch, seed] of [11, 7, 7].entries()) {
      const { j, encounters, stages, actions } = expedition({ seed }, branch, true, talents)
      encounters.forEach((id) => seen.add(id))
      assert.equal(
        actions.some((a) => a.type === 'learn'),
        talents,
      )
      assert.equal(j.battle.phase, 'won')
      assert.equal(j.act, 4)
      assert.equal(j.wins, encounters.length)
      assert.deepEqual(stages, [1, 2])
      assert.equal(j.battle.reels.length, 5)
      assert.equal(j.seals, 3)
    }
    for (const id of Object.keys(enemies)) assert.ok(seen.has(id), id)
  }
})

test('第十二劫可从西山预留灯钱，终卷开灯打穿三阶段', () => {
  const { j, stages, actions } = expedition({ seed: 3, trial: 12 }, 2, true, true)
  assert.ok(actions.some((a) => a.type === 'learn'))
  assert.equal(j.battle.phase, 'won')
  assert.equal(j.battle.enemyId, 'chaos')
  assert.ok(actions.some((a) => a.type === 'lamp'))
  assert.deepEqual(stages, [1, 2, 3])
})

import { restoreJourney, challengeGoal } from '../src/engine/journey'

test('旧主线存档恢复不改变种子、手牌和路线', () => {
  const start = createJourney({ seed: 2026, autoBless: true })
  const old = JSON.parse(JSON.stringify(start))
  for (const key of ['level', 'floor', 'stars', 'metrics', 'feats']) delete old[key]
  assert.deepEqual(restoreJourney(old), start)
})

test('战功只扩展本次奖励，不改变前 3 个选项与后续随机序列', () => {
  const start = createJourney({ seed: 2026, autoBless: true })
  assert.match(challengeGoal(start), /战功/)
  start.battle.phase = 'won'
  const base = afterBattle(start)
  const extra = afterBattle({ ...start, metrics: { counter: 1 } })
  assert.equal(extra.feats, 1)
  assert.equal(extra.loot?.parts.length, 4)
  assert.equal(extra.loot?.cards.length, 4)
  assert.deepEqual(extra.loot?.parts.slice(0, 3), base.loot?.parts)
  assert.deepEqual(extra.loot?.cards.slice(0, 3), base.loot?.cards)
  assert.equal(extra.battle.seed, base.battle.seed)
  let j = journeyReducer(extra, { type: 'reward' })
  j = journeyReducer(j, { type: 'reward', id: j.loot!.cards[3] })
  assert.equal(j.battle.deck.at(-1), extra.loot?.cards[3])
  j = journeyReducer(j, { type: 'travel', branch: 0 })
  assert.equal(j.battle.enemyId, j.map[2][0].enemyId)
  assert.equal(j.map[2][0].kind, 'normal')
  assert.deepEqual(j.metrics, {})
})

test('两张同名稀有牌后，战利品与铸炉牌池不再提供该牌', () => {
  for (let seed = 0; seed < 20; seed++) {
    const start = createJourney({ seed, autoBless: true })
    start.battle.deck.push('wild', 'wild', 'pick', 'pick')
    start.battle.phase = 'won'
    const j = afterBattle(start)
    const forge = journeyReducer({ ...j, step: 6, scene: 'map' }, { type: 'travel', branch: 0 })
    for (const id of [...j.loot!.cards, ...forge.stock!.cards]) assert.ok(!['wild', 'pick'].includes(id))
  }
})

test('四段跨卷因果由真实选择触发，可存档恢复，领过不再出现', () => {
  assert.equal(stories.length, 22)
  assert.equal(Object.keys(returningStories).length, 4)
  for (const [source, sequel] of Object.entries(returningStories)) {
    const start = createJourney({ seed: Number(source) + 2 })
    assert.ok(!start.map.flat().some((n) => n.story === sequel))
    start.map[1] = [{ kind: 'event', story: Number(source), path: null, next: [0] }]
    const first = journeyReducer({ ...start, scene: 'map' }, { type: 'travel', branch: 0 })
    const declined = journeyReducer(first, { type: 'choose', index: 1 })
    assert.deepEqual(declined.echoes, [])
    const aided = journeyReducer(first, { type: 'choose', index: 0 })
    assert.deepEqual(aided.echoes, [sequel])
    const restored = restoreJourney(JSON.parse(JSON.stringify(aided)))
    const west = journeyReducer({ ...restored, scene: 'expand' }, { type: 'continue' })
    assert.equal(west.map[2][0].story, sequel)
    const meeting = journeyReducer({ ...west, step: 2, scene: 'map' }, { type: 'travel', branch: 0 })
    assert.equal(currentNode(meeting).story, sequel)
    const result = journeyReducer(meeting, { type: 'choose', index: 0 })
    assert.deepEqual(result.echoes, [])
    assert.notDeepEqual(result.battle, meeting.battle)
    const north = journeyReducer({ ...result, scene: 'expand' }, { type: 'continue' })
    assert.ok(!north.map.flat().some((n) => n.story === sequel))
  }
})

test('无字天盘每战三择一，忽略无效异变，保底升阶或附魔，旧状态不受污染', () => {
  const source = createJourney({ seed: 66, machineId: 'sky', autoBless: true })
  source.battle.phase = 'won'
  const reward = afterBattle(source)
  assert.equal(reward.mutations?.length, 3)
  assert.equal(new Set(reward.mutations!.map((m) => m.uid)).size, 3)
  assert.equal(journeyReducer(reward, { type: 'reward' }), reward)
  assert.equal(journeyReducer(reward, { type: 'mutate', index: 3 }), reward)
  for (const [index, m] of reward.mutations!.entries()) {
    const find = (j: JourneyState) => j.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === m.uid)!
    const before = find(reward)
    const next = journeyReducer(reward, { type: 'mutate', index })
    assert.equal(next.mutations, undefined)
    assert.ok(next.loot?.mutation)
    assert.equal(journeyReducer(next, { type: 'mutate', index }), next)
    const slot = find(next)
    assert.notDeepEqual(before, slot)
    if (m.partId) {
      assert.equal(parts[slot.partId].tier, 'rare')
      assert.equal(parts[slot.partId].axis, parts[before.partId].axis)
      assert.equal(before.enchant, slot.enchant)
    } else {
      assert.equal(slot.enchant, m.enchant)
      assert.equal(slot.partId, before.partId)
    }
  }
})

test('祭坛单张淬炼耗行动，铸炉单张收费，不重复升级或影响同名牌', () => {
  const j = createJourney({ seed: 31 })
  const card = j.battle.deck.find(isUpgradeable)!
  j.battle.deck = [card, card]
  const action = { type: 'temper', index: 1 } as const
  const altar = journeyReducer({ ...j, scene: 'altar' }, action)
  assert.equal(altar.scene, 'map')
  assert.equal(altar.gold, j.gold)
  assert.deepEqual(altar.battle.deck, [card, upgradeId(card)])
  const forge = journeyReducer(
    { ...j, scene: 'map', step: 6, gold: prices.temper },
    { type: 'travel', branch: 0 },
  )
  const bought = journeyReducer(forge, action)
  assert.equal(bought.gold, 0)
  assert.equal(bought.scene, 'forge')
  assert.deepEqual(bought.battle.deck, altar.battle.deck)
  assert.equal(journeyReducer(bought, { type: 'temper', index: 0 }), bought)
  bought.gold = 999
  assert.equal(journeyReducer(bought, action), bought)
  assert.equal(journeyReducer(bought, { type: 'temper', index: -1 }), bought)
  assert.equal(journeyReducer(bought, { type: 'temper', index: 0 }).gold, 999 - prices.temper)
  assert.equal(advancedProgress(1, 7), 3)
  assert.equal(advancedProgress(4, 7), 7)
  assert.equal(advancedProgress(3, 6), 6)
})

test('铸炉售槽返还妖丹与附魔溢价，废槽与最低三槽不可售', () => {
  const source = createJourney({ seed: 112 })
  let forge = journeyReducer({ ...source, scene: 'map', step: 6 }, { type: 'travel', branch: 0 })
  const [slot, waste] = forge.battle.reels[0].slots
  waste.partId = 'rot'
  const reject = { type: 'sell', uid: waste.uid } as const
  assert.equal(journeyReducer(forge, reject), forge)
  const normalPrice = salePrice(slot)
  slot.enchant = 'taichu_ink'
  assert.equal(salePrice(slot), normalPrice + 8)
  const initial = forge.gold
  forge = journeyReducer(forge, { type: 'sell', uid: slot.uid })
  assert.equal(forge.gold, initial + salePrice(slot))
  assert.equal(forge.battle.severed, 1)
  assert.equal(journeyReducer(forge, { type: 'sell', uid: slot.uid }), forge)
  const another = { type: 'sell', uid: forge.battle.reels[0].slots.at(-1)!.uid } as const
  assert.equal(journeyReducer(forge, another), forge)
  forge = journeyReducer(forge, { type: 'reroll' })
  assert.equal(journeyReducer(forge, another), forge)
  for (let i = 0; i < 2; i++) {
    forge = journeyReducer({ ...forge, step: 6, scene: 'map' }, { type: 'travel', branch: 0 })
    forge = journeyReducer(forge, { type: 'sell', uid: forge.battle.reels[0].slots.at(-1)!.uid })
  }
  forge = journeyReducer({ ...forge, step: 6, scene: 'map' }, { type: 'travel', branch: 0 })
  assert.equal(forge.battle.reels[0].slots.length, rules.minSlots)
  assert.equal(journeyReducer(forge, { type: 'sell', uid: forge.battle.reels[0].slots.at(-1)!.uid }), forge)
})

test('三重天劫一阶奖励，六类附魔均能上架，高劫更易附高阶词条', () => {
  const affixes = new Set<string>()
  let promoted = 0
  for (const trial of [0, 3, 6, 9, 12]) {
    if (trial) {
      const prev = fortune(trial - 1),
        now = fortune(trial)
      assert.ok(now.rare > prev.rare && now.inlay > prev.inlay && now.high > prev.high)
    }
    for (let seed = 0; seed < 32; seed++) {
      const j = createJourney({ seed, trial, autoBless: true })
      const f = journeyReducer({ ...j, step: 6, scene: 'map' }, { type: 'travel', branch: 0 })
      assert.equal(new Set(f.stock!.enchants).size, 4)
      f.stock!.enchants!.forEach((id) => affixes.add(id))
      j.battle.phase = 'won'
      const after = afterBattle(j)
      const mark = after.loot!.inlay
      if (!mark) continue
      const id = after.loot!.parts[0]
      const uid = after.battle.reels
        .find((r) => r.axis === parts[id].axis)!
        .slots.find((s) => s.partId !== id)!.uid
      const taken = journeyReducer(after, { type: 'reward', id, uid })
      assert.equal(taken.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === uid)?.enchant, mark)
      promoted++
    }
  }
  assert.ok(promoted > 0)
  assert.deepEqual(affixes, new Set(Object.keys(enchants)))
})

test('重复休整同卷减半、换卷恢复，非劫印精英需战功方能额外领取法宝', () => {
  const start = createJourney({ seed: 9 })
  start.battle.hp = 1
  const first = journeyReducer({ ...start, scene: 'altar' }, { type: 'rest' })
  const second = journeyReducer({ ...first, scene: 'altar' }, { type: 'rest' })
  assert.equal(first.battle.hp - 1, Math.ceil(first.battle.maxHp * 0.24))
  assert.equal(second.battle.hp - first.battle.hp, Math.ceil(second.battle.maxHp * 0.12))
  const west = journeyReducer({ ...second, scene: 'expand' }, { type: 'continue' })
  const restored = journeyReducer({ ...west, scene: 'altar' }, { type: 'rest' })
  assert.equal(restored.battle.hp - west.battle.hp, first.battle.hp - 1)
  const fight = journeyReducer({ ...start, step: 3, scene: 'map' }, { type: 'travel', branch: 2 })
  assert.equal(currentNode(fight).kind, 'elite')
  fight.battle.phase = 'won'
  assert.equal(afterBattle(fight).loot?.relic, undefined)
  assert.ok(afterBattle({ ...fight, metrics: { break: 1, damage: 230 } }).loot?.relic)
})
