import assert from 'node:assert/strict'
import test from 'node:test'
import { circulatingRelics } from '../src/data/equipment'
import { enchants, relics, cards, ascendedIds } from '../src/data'
import { arcanaIds } from '../src/data/arcana'
import { towerRules, stairways } from '../src/data/tower'
import { afterBattle, challengeGoal, createJourney, journeyReducer } from '../src/engine/journey'
import { gates, guardian, towerRelic, towerHP, towerTrial } from '../src/engine/tower'
import { combatReducer } from '../src/engine/combatReducer'
import { fight } from './expedition'

test('天梯战后选路稳定，按代价扣除资源，濒死不出献血选项', () => {
  const seen = new Set<string>()
  for (let seed = 0; seed < 60; seed++) {
    const start = createJourney({ mode: 'tower', seed, trial: 12 })
    assert.equal(start.battle.trial, 0)
    start.battle.hp = seed % 2 ? 6 : 60
    start.battle.phase = 'won'
    const j = afterBattle(start)
    assert.equal(j.scene, 'tower')
    assert.equal(journeyReducer(j, { type: 'choose', index: 3 }), j)
    const offers = gates(j)
    assert.equal(new Set(offers.map((o) => o.key)).size, 3)
    assert.deepEqual(gates(JSON.parse(JSON.stringify(j))), offers)
    assert.ok(offers.some((o) => o.key === 'rain'))
    if (seed % 2) assert.ok(!offers.some((o) => o.key === 'ash'))
    for (const [index, o] of offers.entries()) {
      const b = journeyReducer(j, { type: 'choose', index }).battle
      assert.equal(b.enemyId, o.enemyId)
      assert.equal(b.enemyHp, towerHP(2, o.enemyId))
      seen.add(o.key)
      const s = b.reels.flatMap((r) => r.slots).find((s) => s.uid === o.uid)
      switch (o.key) {
        case 'ash':
          assert.equal(b.hp, j.battle.hp - towerRules.gateWound)
          assert.ok(b.reels[0].slots.every((slot) => slot.permAttackBonus === towerRules.attack))
          break
        case 'spring':
          assert.ok(b.reels[1].slots.every((slot) => slot.permShieldBonus === towerRules.shell))
          assert.equal(b.enemyShield, towerRules.sealPrice)
          break
        case 'rain':
          assert.equal(b.energy, 2)
          assert.equal(b.hp, Math.min(j.battle.hp + towerRules.gateHealing, j.battle.maxHp))
          break
        case 'snow':
          assert.equal(b.energy, 4)
          assert.equal(b.enemyShield, towerRules.sealPrice)
          break
        case 'sun':
          assert.equal(s?.enchant, o.enchant)
          assert.ok(Object.hasOwn(enchants, s!.enchant))
          assert.equal(b.freeLocks, 0)
          break
        case 'river':
          assert.equal(s?.partId, o.partId)
          assert.equal(b.spinsLeft, 2)
          break
        case 'fog':
          assert.equal(b.deck.at(-1), o.card)
          assert.equal(b.deck.length, j.battle.deck.length + 1)
          assert.equal(b.spinsLeft, 2)
          break
        case 'moon':
          assert.equal(b.deck[o.deckIndex!], o.card)
          assert.ok(cards[o.card!].upgraded)
          assert.equal(b.freeLocks, 0)
          break
        case 'fuse':
          assert.equal(b.severed, 1)
          assert.ok(!b.reels.some((r) => r.slots.some((x) => x.uid === o.consumeUid)))
          assert.ok(s)
          assert.equal(b.enemyShield, towerRules.sealPrice)
      }
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(stairways)))
})

test('天梯后期每四层迎战混沌，十二劫后继续成长，补给与顽石各不重复', () => {
  let j = createJourney({ mode: 'tower', seed: 5, machineId: 'fox' })
  for (let floor = 1; floor <= 96; floor++) {
    assert.equal(j.floor, floor)
    assert.equal(j.battle.trial, towerTrial(floor))
    assert.equal(j.battle.enemyMaxHp, towerHP(floor, j.battle.enemyId))
    if (j.battle.trial >= 4)
      for (const r of j.battle.reels) assert.equal(r.slots.filter((s) => s.partId === 'rock').length, 1)
    if (floor >= 16 && guardian(floor)) assert.equal(j.battle.enemyId, 'chaos')
    const nextRelic = towerRelic(j)
    j.battle.phase = 'won'
    j.battle.hp = 34
    j = afterBattle(j)
    assert.equal(j.battle.hp, guardian(floor) ? 46 : 34)
    assert.equal(j.battle.reels.length, floor >= 8 ? 5 : floor >= 4 ? 4 : 3)
    assert.equal(j.battle.relics.length, Math.min(circulatingRelics.length, Math.floor(floor / 4)))
    if (guardian(floor)) {
      if (nextRelic) assert.equal(j.battle.relics.at(-1), nextRelic)
      assert.equal(new Set(j.starOffer).size, 3)
      assert.equal(journeyReducer(j, { type: 'choose', index: 0 }), j)
      assert.equal(journeyReducer(j, { type: 'towerStar', index: 3 }), j)
      const id = j.starOffer![0]
      j = journeyReducer(j, { type: 'towerStar', index: 0 })
      if (!['fang', 'shell', 'comet'].includes(id)) assert.ok(j.battle.arts?.includes(id))
      assert.equal(j.starOffer, undefined)
    }
    const passage = gates(j)
    assert.equal(passage.length, 3)
    if (towerTrial(floor + 1) >= 11)
      assert.ok(passage.every((g) => !['sun', 'moon', 'fog', 'river'].includes(g.cost)))
    j = journeyReducer(j, { type: 'choose', index: 0 })
  }
  assert.equal(j.battle.trial, 12)
  assert.deepEqual(new Set(j.battle.relics), new Set(circulatingRelics))
  assert.ok(towerHP(100, 'chaos') > towerHP(52, 'chaos'))
})

test('天梯实战以合法出牌和择路达第十六层，败北可同种重开', () => {
  const start = createJourney({ mode: 'tower', seed: 2 })
  let j = start
  for (let i = 0; i < 600 && j.scene !== 'ending'; i++) {
    if (j.scene === 'tower') {
      if (j.starOffer) {
        const index =
          ['echo', 'needle', 'draft', 'reserve', 'carry', 'spring', 'inherit', 'molt', 'kin', 'pulse']
            .map((id) => j.starOffer!.indexOf(id))
            .find((i) => i >= 0) ?? 0
        j = journeyReducer(j, { type: 'towerStar', index })
        continue
      }
      const keys = gates(j).map((g) => g.key)
      const order = ['ash', 'moon', 'sun', 'fuse', 'spring', 'river', 'fog', 'rain', 'snow'] as const
      const key = j.battle.hp < 45 ? 'rain' : order.find((k) => keys.includes(k))!
      j = journeyReducer(j, { type: 'choose', index: keys.indexOf(key) })
      assert.equal(j.scene, 'battle')
      assert.deepEqual(j.metrics, {})
    } else {
      assert.match(challengeGoal(j), /层/)
      const [battle, e] = combatReducer(j.battle, fight(j.battle))
      assert.ok(e.length)
      j = afterBattle({ ...j, battle }, e)
    }
  }
  assert.equal(j.scene, 'ending')
  assert.equal(j.battle.phase, 'lost')
  assert.ok(j.wins >= 15)
  assert.equal(j.wins + 1, j.floor)
  assert.deepEqual(journeyReducer(j, { type: 'retry' }), start)
})

test('天梯能够自然给出所有附魔、十四秘术与二十进阶部位，预览不消耗战斗种子', () => {
  const j = createJourney({ seed: 9, mode: 'tower' })
  j.floor = 4
  j.battle.phase = 'won'
  const wing = journeyReducer(afterBattle(j), { type: 'towerStar', index: 0 })
  wing.floor = 8
  wing.scene = 'battle'
  const advanced = journeyReducer(afterBattle(wing), { type: 'towerStar', index: 0 })
  advanced.floor = 12
  assert.equal(advanced.battle.reels.length, 5)
  const seed = advanced.battle.seed
  const seen = new Set<string>()
  for (let n = 0; n < 4000; n++) {
    const g = gates({ ...advanced, initialSeed: n })
    for (const offer of g) for (const id of [offer.enchant, offer.card, offer.partId]) if (id) seen.add(id)
  }
  for (const id of [...Object.keys(enchants), ...arcanaIds, ...ascendedIds])
    assert.ok(seen.has(id), '未出现 ' + id)
  assert.equal(advanced.battle.seed, seed)
})
