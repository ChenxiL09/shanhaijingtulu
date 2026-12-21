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
    [1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1],
  )
  assert.deepEqual(chapters[0].layers.slice(0, 3), [['blessing'], ['xingxing'], ['normal']])
  assert.deepEqual(chapters[0].layers.slice(-2), [['altar'], ['boss']])
  assert.deepEqual(chapters[3].layers, [['altar'], ['boss']])
  assert.deepEqual(gauntlet, ['xingxing', 'fox', 'xingtian'])
  for (const chapter of chapters) {
    assert.ok(chapter.bosses.length)
    assert.equal(chapter.layers.at(-1)?.[0], 'boss')
    assert.ok(chapter.layers.every((l) => l.length === 1 || l.length === 2))
  }
})

test('每次起卦与奇遇均有无损选项', () => {
  for (const options of [blessings, ...stories.map((s) => s.choices)]) {
    assert.ok(options.some((option) => ['coin', 'life', 'rest'].includes(option.id)))
  }
})

import { enemies, cards, parts, initialSlots, relics } from '../src/data'
import { prices, spoils, trailNames } from '../src/data/journey'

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
import { currentNode, options, type JourneyAction, type JourneyState } from '../src/engine/journey'
import { rules, enchants } from '../src/data'

test('教程保留 2026 原始牌序，地图分流后不允许换道，合流后仍有地脉效力', () => {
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
  for (const [branch, path] of ['fire', 'water'].entries()) {
    let j: JourneyState = { ...intro, scene: 'map', step: 3 }
    assert.equal(options(j).length, 2)
    for (const step of [4, 5, 6]) {
      j = journeyReducer(j, { type: 'travel', branch: step === 4 ? branch : 0 })
      assert.equal(currentNode(j).path, path)
      assert.equal(j.step, step)
      assert.equal(options(j).length, 1)
      if (step === 6) {
        assert.equal(j.battle.energy, 2)
        j.battle.hp = 50
        j.battle.phase = 'won'
        j = afterBattle(j)
        assert.equal(j.battle.hp, path === 'water' ? 51 : 50)
        assert.ok(j.loot?.parts.every((id) => parts[id].tier === 'rare'))
      }
      j.scene = 'map'
      assert.equal(journeyReducer(j, { type: 'travel', branch: 1 }), j)
    }
    j = journeyReducer(j, { type: 'travel', branch: 0 })
    assert.equal(j.scene, 'forge')
    assert.equal(j.battle.path, path)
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
  for (const ench of Object.values(enchants)) {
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

test('有无天赋均能以真实动作覆盖两条地脉与轮换首领，混沌二阶后通关', () => {
  for (const [talents, fire, water] of [
    [false, 7, 11],
    [true, 8, 7],
  ] as const) {
    const seen = new Set<string>()
    for (const [branch, seed] of [fire, water].entries()) {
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

test('第十二劫有可行的三阶段通关路径', () => {
  const { j, stages, actions } = expedition({ seed: 117, trial: 12 }, 1, true, true)
  assert.ok(actions.some((a) => a.type === 'learn'))
  assert.equal(j.battle.phase, 'won')
  assert.equal(j.battle.enemyId, 'chaos')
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
