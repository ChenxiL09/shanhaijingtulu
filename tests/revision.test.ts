import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBattle, combatReducer, preview, projectCard, startReel } from '../src/engine/combatReducer'
import { pressure } from '../src/engine/pressure'
import { animate } from '../src/ui/motion'
import { forecast } from '../src/ui/Forecast'
import { enemies } from '../src/data'

function setup(enemyId = 'zheng') {
  const s = createBattle({ seed: 20, campaign: true, enemyId })
  s.reels = [
    startReel('head', ['rock', 'tiger', 'deer']),
    startReel('body', ['rock', 'sheep']),
    startReel('tail', ['rock', 'fish']),
    startReel('wing', ['swift']),
  ]
  s.enemyHp = s.enemyMaxHp = 3000
  s.phase = 'modify'
  return s
}

test('狰五尾为单独九点追击，锁翼截断且不入反伤', () => {
  const s = setup()
  assert.equal(preview(s).clash.volleys, 0)
  s.energy = 0
  const { clash } = preview(s)
  assert.equal(clash.recoil, 0)
  assert.equal(clash.volleys, 1)
  assert.equal(clash.incoming, s.intent.attack + 9)
  const [next, events] = combatReducer(s, { type: 'attack' })
  assert.equal(next.hp, clash.hpAfter)
  assert.equal(events.filter((e) => e.type === 'enemy' && e.name === '追击').length, 1)
  const [locked] = combatReducer(s, { type: 'lock', reel: 3 })
  assert.equal(preview(locked).clash.incoming, s.intent.attack)
  assert.equal(combatReducer(locked, { type: 'attack' })[0].hp, preview(locked).clash.hpAfter)
})
test('敌池追击标签仅指可拦截段数，锁翼每次抵一段', () => {
  const seen = new Set()
  for (const id in enemies)
    for (const turn of [1, 2, 3]) {
      const s = setup(id)
      s.turn = turn
      s.energy = 0
      const field = pressure(s)
      if (!field.hint.includes('追击')) continue
      seen.add(id)
      assert.ok(field.volleys > 0, id)
      assert.equal(field.recoil, 0)
      const first = preview(s)
      s.reels[3].locked = true
      assert.equal(preview(s).clash.volleys, Math.max(first.clash.volleys - 1, 0), id)
    }
  assert.deepEqual([...seen].sort(), ['baihu', 'cangfeng', 'qitu', 'xiangliu', 'zheng'])
})
test('刑天首转前只准缝首，修复不耗转也不提前解锁出击', () => {
  const s = createBattle({ seed: 1, enemyId: 'xingtian', campaign: true })
  s.hand = ['repair', 'bind']
  s.costs = [0, 0]
  assert.equal(combatReducer(s, { type: 'card', index: 1 })[0], s)
  const [m] = combatReducer(s, { type: 'card', index: 0 })
  assert.equal(m.phase, 'initial')
  assert.equal(m.reels[0].brokenTurns, 0)
  assert.deepEqual([m.seed, m.energy, m.spinsLeft], [s.seed, s.energy, s.spinsLeft])
  assert.ok(m.exhaustPile.includes('repair'))
  assert.equal(combatReducer(m, { type: 'attack' })[0], m)
  assert.equal(combatReducer(m, { type: 'spin' })[0].phase, 'modify')
})
test('偷天换日、拨云见日及聚灵诀的总伤害、护盾、气运与确认落牌和动画首帧一致', async () => {
  for (const enemy of ['luwu', 'fox', 'qiongqi']) {
    const s = setup(enemy)
    s.relics = ['taiji', 'inkPot']
    s.spell.casts = 2
    s.energy = 9
    s.spell.triple = true
    s.enemyShield = 35
    s.hand = ['pick', 'nudge', 'gather']
    s.costs = [2, 1, 1]
    s.reels[0].slots[1].enchant = 'crimson_gold'
    const orig = structuredClone(s)
    for (const opts of [
      { index: 0, reel: 0, slot: 1 },
      { index: 1, reel: 1, direction: 1 },
      { index: 2, choice: 'shield' },
    ] as const) {
      const action = { type: 'card' as const, ...opts }
      const { result, after } = projectCard(s, action)
      const [actual, events] = combatReducer(s, action)
      assert.notEqual(actual, s)
      assert.equal(after.spell.casts, 3)
      assert.deepEqual(result, preview(actual))
      const frames: (typeof result)[] = []
      await animate(
        s,
        actual,
        events,
        (_, frame) => frames.push(preview(frame)),
        () => {},
        1000,
      )
      assert.deepEqual(frames[0], result)
    }
    assert.doesNotMatch(forecast(s, 2)!.text, /盾\s+盾/)
    assert.deepEqual(s, orig)
  }
})

import { cards } from '../src/data'
import { arcanaArt } from '../src/ui/arcanaArt'
test('31 种符牌独立木刻，淬炼共版，无渐变光或外链', () => {
  const ids = Object.keys(cards).filter((k) => !k.endsWith('+'))
  assert.equal(ids.length, 31)
  assert.equal(new Set(ids.map(arcanaArt)).size, ids.length)
  for (const id of ids) {
    const svg = decodeURIComponent(arcanaArt(id)!)
    assert.match(svg, /id="subject"/)
    assert.doesNotMatch(svg, /Gradient|<image/)
    if (cards[id + '+']) assert.equal(arcanaArt(id), arcanaArt(id + '+'))
  }
})
