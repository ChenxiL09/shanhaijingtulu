import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cards,
  baseCardId,
  machineCard,
  isUpgradeable,
  upgradeId,
  machines,
  parts,
  relics,
  initialDeck,
} from '../src/data'
import {
  combatReducer,
  createBattle,
  cardCost,
  preview,
  nextBattle,
  startReel,
  type BattleAction,
  type BattleState,
} from '../src/engine/combatReducer'
import { freeFirstLock } from '../src/engine/controls'
import { lawGuard } from '../src/engine/pressure'
import { draw } from '../src/engine/setup'
import { arcanaHint } from '../src/ui/arcanaPreview'
import { arcanaArt } from '../src/ui/arcanaArt'

function fixture(id: string, machineId = 'bronze') {
  const s = createBattle({
    seed: 14,
    enemyId: 'lushu',
    machineId,
    deck: Array(20).fill('gather'),
    campaign: true,
    machineArts: true,
  })
  s.phase = 'modify'
  s.hand = [id, 'triple', 'lock']
  s.costs = s.hand.map((c) => cards[c].cost)
  s.drawPile = Array(12).fill('lock')
  s.discardPile = ['gather']
  s.energy = 10
  s.hp = s.maxHp
  s.spinsLeft = 3
  s.enemyHp = s.enemyMaxHp = 10000
  s.intent.attack = 28
  s.intent.shield = 12
  s.enemyShield = 140
  return s
}
function use(s: BattleState, opts: Partial<Extract<BattleAction, { type: 'card' }>> = {}) {
  const snap = structuredClone(s)
  const [next, events] = combatReducer(s, { type: 'card', index: 0, reel: 0, ...opts })
  assert.deepEqual(s, snap)
  assert.equal(events.find((x) => x.type === 'card')?.cardId, s.hand[0], s.hand[0])
  return next
}
test('三十四张淬炼牌各自沿用原画与结算脚本，实际施放并按强化实例进弃牌或耗尽区', () => {
  const upgrades = Object.values(cards).filter((c) => c.upgraded)
  assert.equal(upgrades.length, 34)
  assert.equal(isUpgradeable('repair'), false)
  for (const card of upgrades) {
    const id = card.id
    const original = cards[baseCardId(id)]
    assert.ok(isUpgradeable(original.id))
    assert.equal(upgradeId(original.id), id)
    assert.equal(isUpgradeable(id), false)
    assert.equal(upgradeId(id), id)
    assert.equal(card.name, original.name + '+')
    assert.equal(card.assetKey, original.assetKey)
    assert.equal(card.scriptKey, original.scriptKey)
    assert.notEqual(card.description, original.description)
    const s = fixture(id)
    if (card.scriptKey === 'unseal') s.crossTurn.storedMult = 2
    if (card.scriptKey === 'alchemy') s.reels[1].slots[0].partId = 'rock'
    if (['tide', 'bellCast'].includes(card.scriptKey)) s.reels[0].locked = true
    if (card.scriptKey === 'gamble') s.spinsLeft = 0
    const hint = arcanaHint(s, 0)
    assert.ok(!hint?.denied && !hint?.text.includes('NaN'), id)
    const b = use(s, { choice: 'attack', direction: -2, slot: 2 })
    const pile = card.exhaust || card.scriptKey === 'wild' ? b.exhaustPile : b.discardPile
    assert.equal(pile.at(-1), id)
    assert.ok(Number.isFinite(preview(b).damage), id)
    assert.equal(b.hand.length, b.costs.length)
  }
})

test('拨云见日+ 双向一至两格，能越过禁槽但不能落在禁槽，单格试题不越界', () => {
  const s = fixture('nudge+')
  for (const direction of [-2, -1, 1, 2] as const)
    assert.equal(use(s, { direction }).reels[0].currentIndex, (6 + direction) % 6)
  const old = fixture('nudge')
  const double = { type: 'card', index: 0, reel: 0, direction: 2 } as const
  assert.equal(combatReducer(old, double)[0], old)
  s.reels[0].slots[1].tempDisabledTurns = 99
  assert.equal(use(s, double).reels[0].currentIndex, 2)
  assert.equal(combatReducer(s, { ...double, direction: 1 })[0], s)
  s.reels[0] = startReel('head', ['tiger'])
  assert.equal(use(s, { direction: -2 }).reels[0].currentIndex, 0)
})

test('镇魂锁+ 补牌、聚灵诀+ 选攻盾、一费双转借运重转+ 与洗牌保留淬炼身份', () => {
  const lock = fixture('lock+')
  const locked = use(lock)
  assert.ok(locked.reels[0].locked)
  assert.equal(locked.freeLocks, lock.freeLocks)
  assert.equal(locked.hand.length, lock.hand.length)
  for (const choice of ['attack', 'shield'] as const)
    assert.equal(use(fixture('gather+'), { choice }).spell[choice], 20)
  const respin = fixture('respin+')
  respin.energy = 1
  const rolled = use(respin)
  assert.equal(rolled.spinsLeft, respin.spinsLeft + 2)
  assert.equal(rolled.energy, 0)
  assert.equal(rolled.hand.length, respin.hand.length)
  rolled.drawPile = []
  rolled.discardPile = ['respin+']
  draw(rolled, 1)
  assert.equal(rolled.hand.at(-1), 'respin+')
  assert.equal(rolled.costs.at(-1), 1)
})

test('淬炼改写献血、移祸比例、献祭、预支偿还与回合存转，悬停预报和真实扣减一致', () => {
  const marrow = fixture('marrow+')
  const a = use(marrow)
  assert.equal(a.hp, marrow.hp - 3)
  assert.equal(a.reels[0].slots[0].permAttackBonus, 6)
  assert.equal(a.reels[0].slots[0].permShieldBonus, 3)
  const shift = fixture('abdicate+')
  assert.match(arcanaHint(shift, 0)!.text, /降至 9.*\+19/)
  const redirected = use(shift)
  assert.deepEqual([redirected.intent.attack, redirected.enemyShield], [9, 159])
  const spoil = fixture('spoil+')
  assert.equal(use(spoil).spell.attack, parts.tiger.baseAttack * 3)
  const future = use(fixture('pledge+'))
  assert.equal(future.hand.length, 5)
  assert.equal(future.spell.bank!.energy, -1)
  future.phase = 'won'
  assert.equal(
    nextBattle(future, 'lushu').energy,
    nextBattle({ ...future, phase: 'modify' }, 'lushu').energy - 1,
  )
  assert.deepEqual(use(fixture('escrow+')).spell.bank, { energy: 3, draws: 3 })
  assert.equal(use(fixture('tempest+')).spell.bank!.spins, 0)
})

test('五机匣起始卷各仅一张，淬炼、出售后不会补发，固定教学与试炼无专属牌干扰', () => {
  const emblems = new Set<string>()
  for (const id of Object.keys(machines)) {
    const key = machineCard(id)
    const art = arcanaArt(key)!
    assert.match(art, /^data:image\/svg/)
    assert.equal(art, arcanaArt(upgradeId(key)))
    emblems.add(art)
    const fresh = createBattle({ seed: 2026, enemyId: 'lushu', machineId: id, campaign: true })
    assert.deepEqual(fresh.deck, [...initialDeck, key])
    fresh.deck[fresh.deck.length - 1] = upgradeId(key)
    const b = nextBattle(fresh, 'xingxing')
    assert.deepEqual([...b.hand, ...b.drawPile].sort(), fresh.deck.slice().sort())
    b.deck.pop()
    assert.deepEqual(nextBattle(b, 'lushu').deck, initialDeck)
    assert.deepEqual(createBattle({ seed: 2026, enemyId: 'lushu', machineId: id }).deck, initialDeck)
  }
  assert.equal(emblems.size, 5)
})

test('十二劫零钉时青铜首锁仍免费，解锁不返钉，铜钟仅可重演已锁有效轴一次', () => {
  const start = createBattle({ seed: 15, enemyId: 'luwu', campaign: true, trial: 12 })
  start.phase = 'modify'
  start.hand = ['bellCast+', 'bellCast']
  start.costs = [0, 1]
  assert.equal(start.freeLocks, 0)
  assert.ok(freeFirstLock(start))
  assert.equal(arcanaHint(start, 0)?.denied, true)
  const lock = { type: 'lock', reel: 0 } as const
  const [b] = combatReducer(start, lock)
  assert.ok(b.reels[0].locked)
  assert.equal(b.freeLocks, 0)
  assert.equal(freeFirstLock(b), false)
  const echo = use(b)
  assert.equal(arcanaHint(echo, 0)?.denied, true)
  assert.equal(preview(echo).steps.filter((st) => st.kind === 'repeat' && st.reel === 0).length, 1)
  const [release] = combatReducer(echo, lock)
  assert.equal(release.freeLocks, 0)
  assert.equal(combatReducer(release, lock)[0], release)
})

test('青丘免除多牌加费，仍受陆吾叠盾。灵引优先催化最近分支，触发蜕变并补两张牌', () => {
  const s = fixture('foxGuide+', 'fox')
  s.enemyId = 'luwu'
  s.spell.casts = 3
  s.energy = 0
  assert.equal(cardCost(s, 0), 0)
  assert.equal(cardCost({ ...s, machineId: 'bronze' }, 0), 1)
  assert.equal(lawGuard(s), 18)
  s.reels[0].slots[0].evolutionProgress.qiongqiHead = 1
  const [b, events] = combatReducer(s, { type: 'card', index: 0, reel: 0 })
  assert.equal(b.hand.length, 4)
  assert.equal(b.enemyShield, s.enemyShield + 18)
  assert.equal(b.reels[0].slots[0].partId, 'qiongqiHead')
  assert.equal(events.find((e) => e.type === 'evolve')?.partId, 'qiongqiHead')
})

test('昆仑四槽留影跨回合锁回同一槽，纯血或古方优先锻造锁槽且每战仅一次', () => {
  const s = fixture('etch', 'kunlun')
  assert.ok(s.reels.every((r) => r.slots.length === 4))
  const b = use(s, { reel: 1 })
  const [next] = combatReducer(b, { type: 'attack' })
  assert.ok(next.reels[1].locked)
  assert.equal(next.reels[1].currentIndex, 0)
  assert.equal(next.spell.etchedUid, undefined)
  assert.equal(combatReducer(next, { type: 'spin' })[0].reels[1].currentIndex, 0)
  for (const ids of [
    ['tiger', 'beast', 'claw'],
    ['face', 'sheep', 'claw'],
  ]) {
    const x = fixture('etch', 'kunlun')
    x.reels = ids.map((id) => startReel(parts[id].axis, [id]))
    x.reels[1].locked = true
    assert.ok(['pure', 'spirit'].includes(preview(x).formation.kind))
    const [first] = combatReducer(x, { type: 'attack' })
    assert.equal(first.forged, true)
    assert.equal(first.reels[0].slots[0].permAttackBonus, 0)
    assert.equal(first.reels[1].slots[0].permAttackBonus, 3)
    assert.equal(first.reels[1].slots[0].permShieldBonus, 2)
    const [second] = combatReducer({ ...first, phase: 'modify' }, { type: 'attack' })
    assert.equal(second.reels[0].slots[0].permAttackBonus, 0)
    assert.equal(second.reels[1].slots[0].permAttackBonus, 3)
    assert.equal(nextBattle(second, 'lushu').forged, undefined)
  }
})

test('归墟两击晋升，参战永久加成额外折入自创灵倍率，同生契与淬炼代价不同', () => {
  const start = fixture('kinVow', 'abyss')
  const kin = use(start)
  assert.equal(kin.hp, start.hp - 3)
  const x = use(fixture('kinVow+', 'abyss'))
  assert.equal(x.hp, x.maxHp)
  assert.ok(x.reels.every((r) => r.slots[0].permAttackBonus === 3))
  const [a] = combatReducer(x, { type: 'attack' })
  const [b] = combatReducer({ ...a, phase: 'modify' }, { type: 'attack' })
  assert.ok(b.pendingSpecies)
  const [c] = combatReducer(b, { type: 'promote', name: '山君', talent: 'soul' })
  const p = preview(c)
  assert.equal(p.formation.kind, 'custom')
  assert.ok(Math.abs(p.mult - preview({ ...c, machineId: 'bronze' }).mult - 0.36) < 1e-6)
})

test('无字天盘逆转一次结算顺序，加钉且不会永久改变共工场地', () => {
  const s = fixture('starMap+', 'sky')
  s.reversed = true
  const order = (state: BattleState) =>
    preview(state)
      .steps.filter((x) => x.kind === 'part')
      .map((x) => x.reel)
  assert.deepEqual(order(s), [2, 1, 0])
  const b = use(s)
  assert.deepEqual(order(b), [0, 1, 2])
  assert.equal(b.freeLocks, s.freeLocks + 2)
  const [after] = combatReducer(b, { type: 'attack' })
  assert.deepEqual(order(after), [2, 1, 0])
})

test('天梯天赋跨战保留，无游历地形扣减。全法宝与机匣逐一搭配，十二劫预览和实际出击一致', () => {
  const base = { seed: 2026, enemyId: 'luwu', tower: true, arts: ['needle', 'draft', 'incise'], severed: 2 }
  const tower = createBattle(base)
  const fresh = nextBattle(tower, 'luwu')
  assert.deepEqual(fresh.arts, base.arts)
  assert.equal(fresh.severed, 2)
  assert.equal(fresh.energy, 3)
  assert.equal(fresh.freeLocks, 2)
  assert.equal(fresh.hand.length, 5)
  for (const machineId of Object.keys(machines))
    for (const relic of Object.keys(relics)) {
      const s = createBattle({
        seed: 99,
        enemyId: 'luwu',
        machineId,
        trial: 12,
        campaign: true,
        relics: [relic],
      })
      assert.ok(s.energy >= 0)
      s.phase = 'modify'
      s.hand = [machineCard(machineId) + '+']
      s.costs = [cards[s.hand[0]].cost]
      if (machineId === 'bronze') s.reels[0].locked = true
      const b = use(s)
      const p = preview(b)
      assert.ok(Number.isFinite(p.damage))
      const [, events] = combatReducer(b, { type: 'attack' })
      assert.deepEqual(events.find((e) => e.type === 'strike')?.result, p, machineId + ' · ' + relic)
    }
})
