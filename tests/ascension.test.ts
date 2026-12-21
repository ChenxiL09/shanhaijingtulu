import test from 'node:test'
import assert from 'node:assert/strict'
import { activePair, enchants, relicText, resonances, slotEnchants } from '../src/data'
import { canEnterChallenge } from '../src/data/challenges'
import { bossVerses, prologues } from '../src/data/bossRules'
import {
  combatReducer,
  confirmAttack,
  createBattle,
  preview,
  startReel,
  nextBattle,
  type BattleAction,
} from '../src/engine/combatReducer'
import { hasElement } from '../src/engine/evaluator'
import { afterBattle, createJourney, journeyReducer, rareGift, restoreJourney } from '../src/engine/journey'
import { reportModel } from '../src/engine/report'
import { inscribeNew } from '../src/engine/scroll'
import { animate } from '../src/ui/motion'

function bench(enemyId = 'xingxing') {
  const s = createBattle({
    seed: 131,
    enemyId,
    campaign: true,
    reels: [startReel('head', ['tiger']), startReel('body', ['sheep']), startReel('tail', ['fish'])],
  })
  s.phase = 'modify'
  s.enemyHp = s.enemyMaxHp = 9000
  s.energy = 9
  return s
}
const offer = (initialSeed: number) => rareGift({ mode: 'campaign', initialSeed })
const seeds = Array.from({ length: 10000 }, (_, i) => i + 1)
test('神槽和拓印共用独立种子，每种约百分之九，首局至万局可复现', () => {
  for (const id of ['imprint', 'double']) {
    const count = seeds.filter((seed) => offer(seed) === id).length
    assert.ok(count > 800 && count < 1000)
  }
  assert.equal(rareGift({ initialSeed: seeds.find((n) => offer(n))!, mode: 'tower' }), undefined)
})
test('炉中神槽保留赤金漆，异印叠加；读档不重置，禁止重复和第三印', () => {
  const j = createJourney({ seed: seeds.find((n) => offer(n) === 'double')! })
  j.battle = bench()
  j.scene = 'forge'
  j.gold = 600
  j.stock = { cards: [], parts: [] }
  const slot = j.battle.reels[0].slots[0],
    uid = slot.uid
  slot.enchant = 'crimson_gold'
  const stamp = { type: 'enchant', uid, id: 'taichu_ink' } as const
  assert.equal(journeyReducer(j, { ...stamp, id: 'crimson_gold' }), j)
  const minted = journeyReducer(j, stamp)
  const read = restoreJourney(JSON.parse(JSON.stringify(minted)))
  assert.equal(read.gold, 600 - enchants.taichu_ink.price)
  assert.equal(read.battle.seed, j.battle.seed)
  assert.equal(rareGift(read), undefined)
  assert.deepEqual(
    slotEnchants(read.battle.reels[0].slots[0]).map((e) => e.id),
    ['crimson_gold', 'taichu_ink'],
  )
  assert.equal(journeyReducer(read, stamp), read)
  assert.equal(journeyReducer(read, { ...stamp, id: 'soul_jade' }), read)
  assert.ok(preview(read.battle).steps.some((step) => step.kind === 'repeat' && step.reel === 0))
  const [after] = combatReducer(read.battle, { type: 'attack' })
  assert.equal(after.reels[0].slots[0].permAttackBonus, 2)
  assert.equal(after.reels[0].slots[0].permShieldBonus, 1)
})
test('副印能百搭、重演、穿盾、自动锁定、落槽抽牌，核算互不覆盖', () => {
  const b = bench()
  const [h, d, t] = b.reels.map((r) => r.slots[0])
  h.enchant = 'soul_jade'
  h.extraEnchant = 'azure_plume'
  d.enchant = 'crimson_gold'
  d.extraEnchant = 'thunder_seal'
  t.enchant = 'taichu_ink'
  t.extraEnchant = 'omni_pattern'
  assert.ok(hasElement(b.reels[2], 'fire') && hasElement(b.reels[2], 'water'))
  const [s] = combatReducer(b, { type: 'spin' })
  assert.equal(s.hand.length, b.hand.length + 1)
  assert.ok(s.reels[0].locked)
  const p = preview(s)
  assert.equal(p.steps.filter((x) => x.reel === 1).length, 2)
  delete s.reels[1].slots[0].extraEnchant
  assert.equal(p.trueDamage - preview(s).trueDamage, 20)
})
test('女娲坛只拓印已淬炼副本，消耗当次祭祀，不动当前抽牌顺序', () => {
  const j = createJourney({ seed: seeds.find((n) => offer(n) === 'imprint')! })
  j.scene = 'altar'
  j.battle.deck = ['gather', 'nudge+']
  assert.equal(journeyReducer(j, { type: 'imprint', index: 0 }), j)
  const made = journeyReducer(j, { type: 'imprint', index: 1 })
  assert.deepEqual(made.battle.deck, ['gather', 'nudge+', 'nudge+'])
  assert.deepEqual(made.battle.drawPile, j.battle.drawPile)
  assert.equal(made.scene, 'map')
  made.scene = 'altar'
  assert.equal(journeyReducer(made, { type: 'imprint', index: 2 }), made)
})
test('四组法宝共鸣两端同名，定图独立乘区，镇海与焚羽按条件生效', () => {
  const b = bench()
  for (const link of resonances) {
    assert.equal(activePair(link.pair.slice(0, 1), link.pair[0]), undefined)
    for (const id of link.pair) assert.ok(relicText([...link.pair], id).includes(link.name))
  }
  const base = preview(b)
  b.relics = ['xuanyuan', 'scroll']
  const p = preview(b)
  assert.ok(Math.abs(p.xMult - base.xMult * 1.25) < 1e-8)
  assert.deepEqual(
    p.steps.flatMap((s) => (s.relic ? [s.relic] : [])),
    b.relics,
  )
  b.relics = ['shellDrum']
  b.reels[1].locked = true
  const shield = preview(b).baseShield
  b.relics.push('shackle')
  assert.equal(preview(b).baseShield, shield + 18)
  b.spell.discards = 1
  b.relics = ['featherKnife']
  const damage = preview(b).trueDamage
  b.relics.push('ash')
  assert.equal(preview(b).trueDamage, damage + 30)
})
test('阴阳转运只给每战首次重转一次灵气，首转和下回合不重复', () => {
  const b = bench()
  b.relics = ['taiji', 'die']
  b.phase = 'initial'
  b.spinsLeft = 5
  const [one] = combatReducer(b, { type: 'spin' })
  assert.equal(one.energy, b.energy)
  const [two, roll] = combatReducer(one, { type: 'spin' })
  assert.ok(roll.findIndex((e) => e.type === 'seal') > roll.map((e) => e.type).lastIndexOf('land'))
  assert.equal(two.energy, b.energy + 1)
  const [three] = combatReducer(two, { type: 'spin' })
  assert.equal(three.energy, two.energy)
  assert.equal(nextBattle(three, 'luwu').fortuneUsed, undefined)
})
test('单步回溯还原手牌、锁、敌律与问道改命计数，存档后仍限一次', () => {
  for (const [id, a] of [
    ['gather', { choice: 'shield' }],
    ['nudge', { reel: 0, direction: 1 }],
    ['lock', { reel: 1 }],
    ['bind', {}],
    ['pick', { reel: 2, slot: 0 }],
  ] as const) {
    const j = createJourney({ seed: 1, mode: 'challenge', level: 31 })
    j.battle = bench('luwu')
    j.battle.hand = [id, 'bind']
    j.battle.costs = [1, 1]
    j.battle.spell.casts = 2
    const [battle, events] = combatReducer(j.battle, { type: 'card', index: 0, ...a })
    const changed = restoreJourney(JSON.parse(JSON.stringify(afterBattle({ ...j, battle }, events))))
    assert.equal(changed.metrics.changes, 1)
    const [back, undo] = combatReducer(changed.battle, { type: 'undo' })
    const restored = afterBattle({ ...changed, battle: back }, undo)
    assert.deepEqual(restored.metrics, j.metrics)
    assert.deepEqual(restored.battle, { ...j.battle, undoUsed: true })
    assert.equal(combatReducer(back, { type: 'card', index: 1 })[0].undo, undefined)
    assert.equal(nextBattle(back, 'luwu').undoUsed, undefined)
  }
})
test('抽牌即使不洗牌也封回溯，转动、弃牌重转、出击和手动锁同样失效，无效动作保留机会', () => {
  const b = bench()
  b.hand = ['bind', 'lock+', 'remake', 'gather']
  b.costs = [0, 0, 0, 0]
  const [s] = combatReducer(b, { type: 'card', index: 0 })
  assert.ok(s.undo)
  assert.equal(combatReducer(s, { type: 'card', index: 8 })[0], s)
  for (const a of [
    { type: 'card', index: 0, reel: 0 },
    { type: 'card', index: 1 },
    { type: 'spin' },
    { type: 'attack' },
    { type: 'lock', reel: 1 },
  ] as BattleAction[]) {
    const [next] = combatReducer(s, a)
    assert.notEqual(s, next)
    assert.equal(next.undo, undefined)
    assert.equal(combatReducer(next, { type: 'undo' })[0], next)
  }
  const [next] = combatReducer(s, { type: 'card', index: 2, choice: 'shield' })
  const { undo, ...expected } = s
  assert.deepEqual(next.undo, expected)
})
test('致命警示只放行同一盘面有效期内的第二次出击', () => {
  const b = bench()
  assert.equal(confirmAttack(b, null, 0), null)
  b.hp = 1
  b.intent.attack = 9999
  const pending = confirmAttack(b, null, 1000)
  assert.ok(pending)
  assert.equal(confirmAttack(b, pending, 2050), null)
  assert.ok(confirmAttack(b, pending, 3000))
  assert.ok(confirmAttack({ ...b }, pending, 1100))
})
test('初识造化全部过关即直接开放六关外篇，主线仍按序开放', () => {
  const stars = { 1: 1, 2: 3, 3: 1, 4: 2, 5: 1 }
  for (let level = 31; level <= 36; level++) {
    assert.equal(canEnterChallenge({ ...stars, 4: 0 }, level), false)
    assert.equal(canEnterChallenge(stars, level), true)
  }
  assert.equal(canEnterChallenge(stars, 6), true)
  assert.equal(canEnterChallenge(stars, 7), false)
  assert.equal(canEnterChallenge(stars, 37), false)
})
test('四卷七首领文言齐备，混沌开镜逐帧引用打击当下的兽形', async () => {
  assert.equal(prologues.length, 4)
  assert.equal(new Set(Object.values(bossVerses).flatMap((lines) => Object.values(lines))).size, 21)
  const b = bench('chaos')
  b.spell.attack = 99999
  const [after, events] = combatReducer(b, { type: 'attack' })
  let ids: string[] = []
  await animate(
    b,
    after,
    events,
    (m) => {
      if (m.mirror) ids = m.mirror.ids
    },
    () => {},
    200,
  )
  assert.equal(after.stage, 2)
  assert.deepEqual(ids, ['tiger', 'sheep', 'fish'])
})
test('导出数据保留终局冠名、历史最高、本局最高、双印、机匣及种子，不把最高一击误当终局', () => {
  const j = createJourney({ seed: 4812, mode: 'sandbox' })
  j.battle = bench()
  j.battle.relics = ['xuanyuan', 'scroll']
  j.battle.reels[0].slots[0].enchant = 'soul_jade'
  j.battle.reels[0].slots[0].extraEnchant = 'azure_plume'
  const [battle, events] = combatReducer(j.battle, { type: 'attack' })
  const end = afterBattle({ ...j, battle }, events)
  const best = end.scroll!.best!
  end.scroll!.best = { ...best, ids: ['deer', 'horse', 'fish'], damage: 12010 }
  const custom = battle.customSpecies['tiger|sheep|fish']
  custom.isPromoted = true
  custom.name = '云渚'
  inscribeNew(end, ['spirit:fox', 'spirit:fox'])
  const report = reportModel(end, 90001)
  assert.deepEqual(
    [report.width, report.height, report.seed, report.record, report.runBest, report.name],
    [1080, 1620, '4812', 90001, 12010, '云渚'],
  )
  assert.deepEqual(report.ids, ['tiger', 'sheep', 'fish'])
  assert.deepEqual(report.pairs, ['轩辕定图'])
  assert.deepEqual(report.enchants, ['镇魂玉', '青冥羽'])
  const other = structuredClone(end)
  other.battle.enemyId = 'xingtian'
  other.battle.reels[0].slots[0].partId = 'deer'
  assert.equal(reportModel(other).ids[0], 'deer')
  assert.equal(end.scroll!.unlocks.filter((x) => x === 'spirit:fox').length, 1)
})
