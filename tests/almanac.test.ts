import test from 'node:test'
import assert from 'node:assert/strict'
import { conditions, dailyFor, dailyStatus, dayKey, recordDay, ruleText } from '../src/engine/daily'
import { createJourney, journeyReducer, restoreJourney, type JourneyState } from '../src/engine/journey'
import { inviteVisitor, placeVisitor } from '../src/engine/reunion'
import { nextBattle } from '../src/engine/setup'
import { evaluateFormation } from '../src/engine/evaluator'
import { blankLegacy, memorials } from '../src/engine/legacy'
import { cards, parts } from '../src/data'
import { returningStories } from '../src/data/journey'

const book = memorials(
  {},
  {
    a: {
      name: '白泽故友',
      isPromoted: true,
      strikeCount: 5,
      bonusTalentId: 'blood',
      maxDamageDealt: 4831,
      signatureHash: 'tiger|turtle|fish',
      partIds: ['tiger', 'turtle', 'fish'],
    },
  },
)
test('残卷 · 本地日期、规则预告、重试和逐战继承一致，局外机匣装备不串入', () => {
  const seen = new Set()
  assert.equal(dayKey(new Date(2026, 11, 31, 23, 59)), 20261231)
  for (let day = 20261201; day <= 20261231; day++) {
    const d = dailyFor(day)
    if (seen.has(d.rule)) continue
    seen.add(d.rule)
    const legacy = { ...blankLegacy(), bosses: 10 }
    const j = createJourney({ seed: day, daily: true, legacy, trial: 12, machineId: 'fox' })
    const b = j.battle
    assert.equal(b.trial, 0)
    assert.equal(b.machineId, 'bronze')
    assert.equal(j.points, 0)
    assert.deepEqual(j.daily, d)
    assert.ok(ruleText(d).includes(conditions[d.rule][0]))
    assert.deepEqual(journeyReducer({ ...j, scene: 'ending' }, { type: 'retry' }), j)
    assert.deepEqual(restoreJourney(structuredClone(j)).daily, d)
    const s = nextBattle(b, 'lushu')
    if (d.rule === 'carve')
      assert.deepEqual(
        s.reels.map((r) => new Set(r.slots.map((t) => t.partId)).size),
        [4, 4, 4],
      )
    if (d.rule === 'hoard') assert.equal(s.relics.length, 1)
    if (d.rule === 'cycle') {
      s.reels.forEach((r, i) => (r.currentIndex = [2, 2, 5][i]))
      assert.equal(evaluateFormation(s).baseMult, 5)
      assert.equal(evaluateFormation({ ...s, doubleCycle: false }).baseMult, 2.5)
    }
    if (d.rule === 'ink') assert.ok(s.reels.every((r) => r.slots.every((t) => t.enchant !== 'none')))
    if (d.rule === 'scroll') assert.equal(s.deck.filter((id) => cards[id].upgraded).length, 5)
  }
  assert.equal(seen.size, Object.keys(conditions).length)
})
test('残卷面板给出盘内实时值，叠印、移除法宝和牌库改动立即更新', () => {
  const seen = new Set()
  for (let day = 20261201; day <= 20261231; day++) {
    const d = dailyFor(day)
    if (seen.has(d.rule)) continue
    seen.add(d.rule)
    const b = createJourney({ seed: day, daily: true }).battle
    const status = () => dailyStatus(d, b)
    if (d.rule === 'carve') assert.match(status(), /4 \/ 4 \/ 4/)
    if (d.rule === 'cycle') assert.equal(status(), '生效 ×5')
    if (d.rule === 'ink') {
      const s = b.reels[0].slots[0]
      s.extraEnchant = s.enchant === 'soul_jade' ? 'thunder_seal' : 'soul_jade'
      assert.equal(status(), '全盘现有 ' + (b.reels.flatMap((r) => r.slots).length + 1) + ' 道附魔')
    }
    if (d.rule === 'scroll') {
      b.deck.push('nudge+')
      assert.match(status(), /6 张淬炼牌/)
    }
    if (d.rule === 'hoard') {
      assert.equal(status(), '仍在身侧')
      b.relics = []
      assert.equal(status(), '已离身')
    }
  }
  assert.equal(seen.size, 5)
})
test('每日最速仅收胜局，战败仍保留最高单击，跨日互不覆盖', () => {
  let a = recordDay({}, 20261221, 423)
  assert.equal(a[20261221].turns, undefined)
  a = recordDay(a, 20261221, 225, 37)
  a = recordDay(a, 20261221, 278, 30)
  a = recordDay(a, 20261221, 871, 41)
  a = recordDay(a, 20261222, 32)
  assert.deepEqual(a[20261221], { best: 871, turns: 30 })
  assert.deepEqual(a[20261222], { best: 32 })
})
function getEncounter() {
  for (let seed = 0; seed < 120; seed++) {
    const visitor = inviteVisitor(seed, book)
    if (visitor?.act !== 1) continue
    const j = createJourney({ seed, visitor })
    const step = j.map.findIndex((row) => row.some((n) => n.reunion))
    if (step < 0) continue
    const branch = j.map[step].findIndex((n) => n.reunion)
    const node = j.map[step][branch]
    assert.equal(returningStories[node.story!], undefined)
    const encounter: JourneyState = {
      ...j,
      step: step + 1,
      scene: 'event',
      trail: Array(step).fill(0).concat(branch),
    }
    return encounter
  }
  throw Error('首卷应有遇见旧灵的路径')
}
test('旧灵 · 只邀旧卷晋升者，种子可重现，受赠需同轴，重逢不反写名录', () => {
  assert.equal(inviteVisitor(40, {}), undefined)
  const j = getEncounter(),
    clone = structuredClone(book)
  const v = j.visitor!
  assert.deepEqual(v.memory, Object.values(book)[0])
  const gift = parts[v.gift]
  assert.ok(['rare', 'evolved'].includes(gift.tier))
  const axis = j.battle.reels.find((r) => r.axis === gift.axis)!
  const bad = j.battle.reels.find((r) => r.axis !== gift.axis)!
  assert.equal(journeyReducer(j, { type: 'choose', index: 0, uid: bad.slots[0].uid }), j)
  const uid = axis.slots[0].uid
  const taken = journeyReducer(j, { type: 'choose', index: 0, uid })
  assert.equal(taken.battle.reels.flatMap((r) => r.slots).find((s) => s.uid === uid)?.partId, gift.id)
  assert.ok(taken.legacy?.found.includes(gift.id))
  assert.notEqual(taken.scene, 'event')
  const bow = journeyReducer(j, { type: 'choose', index: 1 })
  assert.equal(bow.battle.reels[0].slots[0].permAttackBonus, 8)
  assert.deepEqual(book, clone)
  assert.deepEqual(getEncounter(), j)
})
test('旧灵 · 不顶替前卷约定的因果，不致普通游历与每日残卷串档', () => {
  const j = getEncounter()
  j.map = [[{ kind: 'event', path: null, story: 14 }]]
  j.echoes = [14]
  placeVisitor(j)
  assert.equal(j.map[0][0].reunion, undefined)
  assert.equal(createJourney({ seed: j.initialSeed, daily: true, visitor: j.visitor }).visitor, undefined)
  assert.equal(createJourney({ seed: j.initialSeed }).visitor, undefined)
})
