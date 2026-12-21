import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cardCost,
  createBattle,
  nextBattle,
  combatReducer,
  preview,
  startReel,
} from '../src/engine/combatReducer'
import { journeyReducer, createJourney } from '../src/engine/journey'
import { offerings } from '../src/data/journey'
import { cardSurcharge } from '../src/engine/pressure'

test('延寿首卷免费，后两卷需要支付妖丹，余额不足不消费', () => {
  const j = createJourney({ seed: 32 })
  const early = journeyReducer(j, { type: 'choose', index: 1 })
  assert.equal(early.battle.maxHp, j.battle.maxHp + 10)
  assert.equal(early.gold, j.gold)
  j.act = 2
  j.gold = 89
  assert.equal(journeyReducer(j, { type: 'choose', index: 1 }), j)
  j.gold = 91
  assert.equal(journeyReducer(j, { type: 'choose', index: 1 }).gold, 1)
})

test('终卷灯只能在最终祭坛购买一次，开镜补一枚钉与一张零费牌', () => {
  const j = createJourney({ seed: 124 })
  j.gold = offerings.lampPrice
  j.scene = 'altar'
  const cmd = { type: 'lamp' } as const
  assert.equal(journeyReducer(j, cmd), j)
  j.act = 4
  j.gold--
  assert.equal(journeyReducer(j, cmd), j)
  j.gold++
  const lamp = journeyReducer(j, cmd)
  assert.equal(lamp.gold, 0)
  assert.equal(journeyReducer(lamp, cmd), lamp)
  const opening = nextBattle(lamp.battle, 'chaos')
  opening.phase = 'modify'
  opening.spell.attack = 40000
  opening.spell.shield = 200
  const normal = combatReducer({ ...opening, lamp: false }, { type: 'attack' })[0]
  const lit = combatReducer(opening, { type: 'attack' })[0]
  assert.equal(lit.stage, 2)
  assert.equal(lit.lamp, false)
  assert.deepEqual(lit.hand, [...normal.hand, 'pick'])
  assert.equal(lit.costs.at(-1), 0)
  assert.equal(lit.freeLocks, normal.freeLocks + 1)
})

test('锁同形可破镜，需承担同位反噬。翼与象不能充作锚点', () => {
  const b = createBattle({ seed: 103, enemyId: 'chaos', campaign: true })
  b.phase = 'modify'
  b.stage = 2
  b.shadow = structuredClone(b.reels)
  const early = preview(b)
  assert.equal(early.clash.recoil, 30)
  assert.equal(early.stunned, false)
  b.reels[0].locked = true
  const solved = preview(b)
  assert.equal(solved.stunned, true)
  assert.equal(solved.clash.recoil, 30)
  assert.equal(solved.clash.incoming, 0)
  assert.equal(solved.xMult, early.xMult * 5)
  b.reels[0].currentIndex = 2
  assert.equal(preview(b).stunned, false)
  assert.equal(preview(b).clash.recoil, 20)
})

test('连回用同一轴破镜会额外反震，换轴或双克可化解，锁象减半', () => {
  const s = createBattle({ seed: 302, enemyId: 'chaos', campaign: true })
  s.phase = 'modify'
  s.stage = 2
  s.shadow = structuredClone(s.reels)
  s.reels[0].locked = true
  s.previousLocks = [s.reels[0].slots[1].uid, '', '']
  const repeated = preview(s)
  assert.ok(repeated.stunned)
  assert.equal(repeated.clash.recoil, 48)
  s.reels.push(startReel('wing', ['plume']), startReel('aura', ['night']))
  s.reels[4].locked = true
  assert.equal(preview(s).clash.recoil, 24)
  s.reels[4].locked = false
  s.reels[0].locked = false
  s.reels[1].locked = true
  assert.equal(preview(s).clash.recoil, 30)
  s.reels[0].locked = true
  s.reels[1].currentIndex = 4
  s.reels[2].currentIndex = 3
  assert.ok(preview(s).clash.interrupted)
  assert.equal(preview(s).clash.recoil, 10)
})

test('精英和首领前三张不加费，第四张起每张多一气，包括零费牌，次回合重置', () => {
  for (const enemyId of ['gonggong', 'gudiaoElite', 'lushu'])
    for (const campaign of [false, true]) {
      const extra = Number(campaign && enemyId !== 'lushu')
      let s = createBattle({ seed: 1, enemyId, campaign })
      s.phase = 'modify'
      s.hand = ['gather', 'gather', 'gather', 'lock', 'bind']
      s.costs = [0, 0, 0, 0, 1]
      s.energy = 3
      s.spell.shield = 200
      s.reels[0].locked = true
      for (let i = 0; i < 3; i++) {
        assert.equal(cardCost(s, 0), 0)
        s = combatReducer(s, { type: 'card', index: 0, choice: 'shield' })[0]
      }
      assert.equal(s.energy, 3)
      assert.equal(preview(s).clash.recoil, 0)
      assert.equal(cardSurcharge(s), extra)
      assert.equal(cardCost(s, 0), extra)
      assert.equal(cardCost(s, 1), 1 + extra)
      const lock = { type: 'card', reel: 1, index: 0 } as const
      if (extra) {
        const poor = { ...s, energy: 0 }
        assert.equal(combatReducer(poor, lock)[0], poor)
      }
      s = combatReducer(s, lock)[0]
      assert.equal(s.energy, 3 - extra)
      assert.equal(s.costs[0], 1)
      s = combatReducer(s, { type: 'card', index: 0 })[0]
      assert.equal(s.energy, 2 - extra * 2)
      const p = preview(s)
      const next = combatReducer(s, { type: 'attack' })[0]
      assert.equal(next.hp, p.clash.hpAfter)
      assert.equal(next.hp, s.hp)
      assert.equal(next.turn, 2)
      assert.equal(cardSurcharge(next), 0)
    }
})

test('归脉每场只在首次带进化部位出击时回复', () => {
  const b = createBattle({ seed: 22, enemyId: 'gonggong', campaign: true, arts: ['pulse'] })
  b.phase = 'modify'
  b.reels[0].slots[0].partId = 'fuzhuHead'
  assert.equal(preview(b).healing, 2)
  const next = combatReducer(b, { type: 'attack' })[0]
  assert.equal(next.pulsed, true)
  assert.equal(preview({ ...b, pulsed: true }).healing, 0)
  assert.equal(nextBattle(next, 'luwu').pulsed, undefined)
})

test('阴阳镜交替留气和竭转，破镜后仍要对拍，失拍不重复减伤', () => {
  const s = createBattle({ seed: 730, enemyId: 'chaos', campaign: true })
  s.stage = 2
  s.phase = 'modify'
  s.shadow = structuredClone(s.reels)
  s.reels[0].locked = true
  s.turn = 3
  s.energy = 1
  const light = preview(s)
  s.energy = 0
  const late = preview(s)
  assert.ok(Math.abs(light.xMult - late.xMult * 5) < 1e-6)
  s.turn = 4
  s.spinsLeft = 0
  const dark = preview(s)
  s.spinsLeft = 1
  assert.ok(Math.abs(dark.xMult - preview(s).xMult * 5) < 1e-6)
  s.shadow[0].currentIndex = 4
  assert.ok(Math.abs(dark.xMult - preview(s).xMult * 5) < 1e-6)
})
