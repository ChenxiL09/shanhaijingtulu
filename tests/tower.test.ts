import assert from 'node:assert/strict'
import test from 'node:test'
import { towerRules, stairways } from '../src/data/tower'
import { afterBattle, challengeGoal, createJourney, journeyReducer } from '../src/engine/journey'
import { gates, guardian, towerHP, towerTrial } from '../src/engine/tower'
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
          assert.equal(s?.enchant, 'crimson_gold')
          assert.equal(b.freeLocks, 0)
          break
        case 'river':
          assert.equal(s?.partId, o.partId)
          assert.equal(b.spinsLeft, 2)
          break
        case 'fog':
          assert.equal(b.deck.at(-1), 'wild')
          assert.equal(b.spinsLeft, 2)
          break
        case 'moon':
          assert.equal(b.deck.at(-1), 'pick')
          assert.equal(b.freeLocks, 0)
      }
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(stairways)))
})

test('天梯后期每四层迎战混沌，十二劫后继续成长，补给与顽石各不重复', () => {
  let j = createJourney({ mode: 'tower', seed: 5, machineId: 'fox' })
  for (let floor = 1; floor <= 52; floor++) {
    assert.equal(j.floor, floor)
    assert.equal(j.battle.trial, towerTrial(floor))
    assert.equal(j.battle.enemyMaxHp, towerHP(floor, j.battle.enemyId))
    if (j.battle.trial >= 4)
      for (const r of j.battle.reels) assert.equal(r.slots.filter((s) => s.partId === 'rock').length, 1)
    if (floor >= 16 && guardian(floor)) assert.equal(j.battle.enemyId, 'chaos')
    j.battle.phase = 'won'
    j.battle.hp = 34
    j = afterBattle(j)
    assert.equal(j.battle.hp, guardian(floor) ? 46 : 34)
    assert.equal(j.battle.reels.length, floor >= 8 ? 5 : floor >= 4 ? 4 : 3)
    assert.deepEqual(j.battle.relics, towerRules.guardRelics.slice(0, Math.floor(floor / 4)))
    const passage = gates(j)
    assert.equal(passage.length, 3)
    if (towerTrial(floor + 1) >= 11)
      assert.ok(passage.every((g) => !['sun', 'moon', 'fog', 'river'].includes(g.cost)))
    j = journeyReducer(j, { type: 'choose', index: 0 })
  }
  assert.equal(j.battle.trial, 12)
  assert.ok(towerHP(100, 'chaos') > towerHP(52, 'chaos'))
})

test('天梯实战以合法出牌和择路达第十六层，败北可同种重开', () => {
  const start = createJourney({ mode: 'tower', seed: 2 })
  let j = start
  for (let i = 0; i < 600 && j.scene !== 'ending'; i++) {
    if (j.scene === 'tower') {
      const keys = gates(j).map((g) => g.key)
      const order = ['ash', 'moon', 'fog', 'sun', 'spring', 'rain', 'snow', 'river'] as const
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
