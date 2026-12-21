import assert from 'node:assert/strict'
import test from 'node:test'
import { cards, parts } from '../src/data'
import { arcanaIds } from '../src/data/arcana'
import {
  combatReducer,
  createBattle,
  nextBattle,
  preview,
  resolveAttack,
  type BattleState,
} from '../src/engine/combatReducer'
import { makeSlot } from '../src/engine/setup'
import { arcanaHint } from '../src/ui/arcanaPreview'
import { arcanaArt } from '../src/ui/arcanaArt'

function fixture(...hand: string[]) {
  const b = createBattle({ seed: 14, enemyId: 'xiangliu', deck: Array(20).fill('lock') })
  b.phase = 'modify'
  b.spinsLeft = 2
  b.hand = hand
  b.costs = hand.map((id) => cards[id].cost)
  return b
}
function use(s: BattleState, reel?: number) {
  const snapshot = structuredClone(s)
  const [after, events] = combatReducer(s, { type: 'card', index: 0, reel })
  assert.deepEqual(s, snapshot)
  assert.ok(
    events.some((x) => x.type === 'card'),
    s.hand[0],
  )
  return after
}
function refuse(s: BattleState, reel?: number) {
  const [after, e] = combatReducer(s, { type: 'card', index: 0, reel })
  assert.equal(after, s)
  assert.deepEqual(e, [])
}
test('十四张新卡各有独立牌面与手牌提示，不借预览改动随机数', () => {
  assert.equal(arcanaIds.length, 14)
  assert.equal(new Set(arcanaIds.map(arcanaArt)).size, arcanaIds.length)
  for (const id of arcanaIds) {
    const b = fixture(id)
    const before = structuredClone(b)
    assert.ok(arcanaHint(b, 0)?.text, id)
    assert.deepEqual(before, b)
  }
})
test('歃血封脉献血锁轴，跨场只保留槽位攻盾强化', () => {
  const s = fixture('marrow')
  const b = use(s, 0)
  assert.equal(b.hp, s.hp - 5)
  assert.ok(b.reels[0].locked)
  assert.equal(b.freeLocks, s.freeLocks)
  assert.deepEqual(b.exhaustPile, ['marrow'])
  const later = nextBattle(b, 'lushu')
  assert.equal(later.reels[0].locked, false)
  assert.equal(later.reels[0].slots[0].permAttackBonus, 4)
  assert.equal(later.reels[0].slots[0].permShieldBonus, 2)
  s.reels[0].locked = true
  refuse(s, 0)
})
test('移祸东流、乾坤倒悬与敲山夺甲能联动，夺盾不重复计算', () => {
  const start = fixture('abdicate', 'eclipse', 'ransom')
  start.intent.attack = 80
  start.intent.shield = 20
  const first = use(start)
  assert.deepEqual([first.intent.attack, first.enemyShield], [40, 40])
  const second = use(first)
  assert.deepEqual([second.intent.attack, second.intent.shield], [20, 40])
  const third = use(second)
  assert.deepEqual(
    [third.intent.attack, third.intent.shield, third.enemyShield, third.spell.attack],
    [20, 20, 0, 30],
  )
  assert.ok(preview(third).hpDamage > preview(start).hpDamage)
  refuse(fixture('ransom'))
})
test('焚卷成契消耗最右侧另一张手牌，按原费结算。照影还形从弃牌堆取回零费牌', () => {
  const b = fixture('furnace', 'mirage', 'pick')
  b.costs[2] = 0
  const first = use(b)
  assert.deepEqual(first.exhaustPile, ['pick'])
  assert.equal(first.energy, 6)
  assert.deepEqual(first.discardPile, ['furnace'])
  const next = use(first)
  assert.deepEqual(next.hand, ['furnace'])
  assert.deepEqual(next.costs, [0])
  assert.equal(next.discardPile.length, 0)
  assert.deepEqual(next.exhaustPile, ['pick', 'mirage'])
  refuse(fixture('mirage'))
  refuse(fixture('furnace'))
})
test('春种秋收与寅支卯粮跨回合冲抵，下场清账', () => {
  const saved = use(fixture('escrow', 'pledge'))
  assert.equal(saved.spinsLeft, 0)
  assert.equal(resolveAttack(saved).next.energy, 2)
  const borrowed = use(saved)
  assert.equal(borrowed.energy, 5)
  assert.equal(borrowed.hand.length, 2)
  assert.equal(resolveAttack(borrowed).next.energy, 0)
  const [after] = combatReducer(borrowed, { type: 'attack' })
  assert.equal(after.turn, 2)
  assert.equal(after.energy, 3)
  assert.equal(after.hand.length, 6)
  assert.equal(after.spell.bank, undefined)
  const debt = use(fixture('pledge', 'pledge'))
  refuse(debt)
  assert.equal(combatReducer(debt, { type: 'attack' })[0].energy, 1)
  assert.equal(nextBattle(debt, 'xingxing').energy, 3)
})
test('九死狂轮连转三次、消耗气运并欠转，半途可阵亡', () => {
  const b = fixture('tempest')
  const [next, e] = combatReducer(b, { type: 'card', index: 0 })
  assert.equal(e.filter((x) => x.type === 'spin').length, 3)
  assert.equal(next.spell.mult, 3)
  assert.equal(next.spell.respins, 3)
  assert.equal(next.hp, b.hp - 15)
  assert.equal(resolveAttack(next).next.spins, -1)
  b.hp = 6
  const [lost, ev] = combatReducer(b, { type: 'card', index: 0 })
  assert.equal(lost.phase, 'lost')
  assert.equal(ev.filter((x) => x.type === 'spin').length, 2)
})
test('舍身取义以本回合断轴换取攻，下一回合恢复', () => {
  const b = fixture('spoil')
  const next = use(b, 1)
  assert.equal(next.reels[1].brokenTurns, 1)
  assert.equal(next.spell.attack, 2 * parts.sheep.baseShield)
  assert.equal(combatReducer(next, { type: 'attack' })[0].reels[1].brokenTurns, 0)
})
test('窥星定轨的预览与实际落点一致，不消耗转数与锁钉', () => {
  const b = fixture('almanac')
  const seen = use(b, 1)
  assert.deepEqual(seen, use(b, 1))
  assert.ok(seen.reels[1].locked)
  assert.equal(seen.reels[1].currentIndex, 0)
  assert.equal(seen.spinsLeft, b.spinsLeft)
  assert.equal(seen.freeLocks, b.freeLocks)
})
test('嚼石饲灵优先吃腐骨、再吃顽石，保留原槽与其他附魔，最后才消耗弃牌', () => {
  const b = fixture('ransomStone', 'ransomStone', 'ransomStone')
  b.reels[0].slots.push(makeSlot('a', 'rock'))
  b.reels[1].slots.unshift(makeSlot('b', 'rot'))
  b.reels[1].currentIndex = 1
  const uid = b.reels[1].slots[1].uid
  b.discardPile = ['wild']
  let j = use(b, 1)
  assert.equal(j.reels[1].slots[j.reels[1].currentIndex].uid, uid)
  assert.equal(j.reels[1].slots[0].permAttackBonus, 6)
  j = use(j, 1)
  assert.ok(!j.reels[0].slots.some((s) => s.partId === 'rock'))
  assert.equal(j.reels[1].slots[0].permShieldBonus, 12)
  j = use(j, 1)
  assert.equal(j.reels[1].slots[0].permAttackBonus, 14)
  assert.ok(j.exhaustPile.includes('wild'))
  refuse(fixture('ransomStone'), 2)
})
test('孤注一掷只在转尽后可用，成形与失手的代价互斥', () => {
  const s = fixture('gamble')
  refuse(s)
  s.spinsLeft = 0
  for (const r of s.reels) r.slots = r.slots.slice(0, 1)
  const won = use(s)
  assert.equal(won.spell.mult, 3)
  assert.equal(won.hp, s.hp)
  s.reels[1].slots[0].partId = 'serpent'
  const lost = use(s)
  assert.equal(lost.hp, s.hp - 12)
  assert.equal(lost.spell.mult, 0)
})
test('万锁归潮以锁轴换抽牌护盾，不能反复退钉刷牌', () => {
  const b = fixture('tide')
  refuse(b)
  const [locked] = combatReducer(b, { type: 'lock', reel: 1 })
  const after = use(locked)
  assert.equal(after.freeLocks, 0)
  assert.equal(after.reels[1].locked, false)
  assert.equal(after.hand.length, 1)
  assert.equal(after.spell.shield, 6)
})

test('东皇钟与星移斗转只给主动重转免单，法术连转不重复扣费', () => {
  const s = createBattle({
    seed: 42,
    enemyId: 'xuanwu',
    campaign: true,
    charm: 'bell',
    arts: ['pivot'],
    deck: Array(10).fill('tempest'),
  })
  const first = combatReducer(s, { type: 'spin' })[0]
  assert.ok(first.spell.freeSpin)
  assert.equal(first.spinsLeft, s.spinsLeft - 1)
  const storm = use(first)
  assert.ok(storm.spell.freeSpin)
  assert.equal(storm.spinsLeft, first.spinsLeft)
  const free = combatReducer(storm, { type: 'spin' })[0]
  assert.equal(free.spinsLeft, first.spinsLeft)
  assert.ok(!free.spell.freeSpin)
  const second = combatReducer(first, { type: 'attack' })[0]
  assert.equal(second.turn, 2)
  const landed = combatReducer(second, { type: 'spin' })[0]
  assert.ok(landed.spell.freeSpin)
})

test('留白、藏锋与春种秋收共存，预支灵气遇西山压制不出现负值', () => {
  const base = createBattle({
    seed: 33,
    enemyId: 'xuanwu',
    campaign: true,
    arts: ['reserve', 'carry'],
    deck: Array(16).fill('escrow'),
  })
  const first = combatReducer(base, { type: 'spin' })[0]
  assert.equal(first.spinsLeft, 1)
  first.hand[1] = 'triple'
  first.costs[1] = 2
  const normal = combatReducer(first, { type: 'attack' })[0]
  const held = combatReducer(use(first), { type: 'attack' })[0]
  assert.equal(held.hand[0], 'triple')
  assert.equal(held.costs[0], 1)
  assert.equal(held.hand.length, normal.hand.length - 1, '封存最后一转得一张牌，但不能重复结算留白的两张牌')
  assert.equal(held.energy, normal.energy + 1)
  first.hand[0] = 'pledge'
  const prepay = use(first)
  assert.equal(prepay.hand.length, first.hand.length + 1)
  const repaid = combatReducer(prepay, { type: 'attack' })[0]
  assert.equal(repaid.energy, 0)
  assert.equal(repaid.hand[0], 'triple')
})
