import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  basicGear,
  blankLegacy,
  storePlan,
  scanRecipes,
  gearError,
  catalog,
  needs,
} from '../src/engine/legacy'
import { machines, cards, parts, recipes } from '../src/data'
import { benefit } from '../src/engine/roots'
import { createJourney, journeyReducer } from '../src/engine/journey'
test('每台机匣三个独立方案，快照不可变，拒绝预装淬炼、专属牌和越界方案', () => {
  const l = blankLegacy()
  let book: Parameters<typeof storePlan>[0] = {}
  for (const id of Object.keys(machines))
    for (let i = 0; i < 3; i++) {
      const g = basicGear(id)
      book = storePlan(book, id, i, id + i, g, l)
      g.deck[0] = 'nudge+'
      assert.ok(gearError(g, id, l))
      assert.equal(storePlan(book, id, i, '', g, l), book)
      assert.equal(storePlan(book, id, 3, '', basicGear(id), l), book)
      assert.notEqual(book[id][i]!.gear.deck[0], 'nudge+')
    }
  assert.equal(Object.values(book).flat().length, 15)
  assert.equal(catalog().filter((id) => cards[id]).length, 25)
  assert.ok(Object.values(needs).every(([k, n]) => (k === 'wins' ? n <= 20 : k !== 'bosses' || n <= 4)))
})
test('配方扫描识别进化祖系，少一件即给出对应名字', () => {
  const t = recipes.taotie.requiredPartIds
  const g = { head: [t.head[0]], body: [t.body[0]], tail: [t.tail[0]] }
  assert.ok(scanRecipes(g).complete.includes('饕餮'))
  g.head[0] = Object.values(parts).find((p) => p.parentId === g.head[0])!.id
  assert.ok(scanRecipes(g).complete.includes('饕餮'))
  g.tail = []
  assert.ok(scanRecipes(g).close.some((s) => s.includes('饕餮') && s.includes(parts[t.tail[0]].name)))
})
test('洗点仅限战间一次，按实付成本返还，刻骨预演计算上限', () => {
  let j = createJourney({ seed: 62 })
  j.points = 6
  j.battle.severed = 2
  assert.match(benefit('incise', j.battle), /1.56/)
  for (const i of [0, 1, 3]) j = journeyReducer(j, { type: 'learn', index: i })
  assert.equal(j.points, 0)
  for (const blocked of [{ ...j, gold: 39 }, { ...j, scene: 'battle' } as typeof j])
    assert.equal(journeyReducer(blocked, { type: 'retrain' }), blocked)
  const restored = journeyReducer(j, { type: 'retrain' })
  assert.equal(restored.points, 6)
  assert.equal(restored.gold, j.gold - 40)
  assert.deepEqual(restored.battle.arts, [])
  const two = journeyReducer({ ...restored, gold: 80 }, { type: 'learn', index: 0 })
  assert.equal(journeyReducer(two, { type: 'retrain' }), two)
})
