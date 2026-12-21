import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blankLegacy } from '../src/engine/legacy'
import { createJourney, afterBattle, journeyReducer, priceOf } from '../src/engine/journey'
import { spread, populate, release, releasable } from '../src/engine/ecology'
import { combatReducer, createBattle, preview } from '../src/engine/combatReducer'
import { duel, rivalIntent } from '../src/engine/duels'
import { disrupt } from '../src/engine/hazards'
import { encodeGene, decodeGene, geneFor, type Gene } from '../src/engine/shareCode'
import { relics } from '../src/data'
import type { SpeciesRecord } from '../src/engine/battleTypes'

const pet: SpeciesRecord = {
  name: '青玄凤',
  partIds: ['tiger', 'horse', 'phoenix'],
  marks: ['none', 'soul_jade', 'thunder_seal'],
  signatureHash: 'tiger|horse|phoenix',
  maxDamageDealt: 2110,
  strikeCount: 5,
  isPromoted: true,
  bonusTalentId: 'blood',
}
function cleared() {
  const j = createJourney({ seed: 1234 })
  j.scene = 'ending'
  j.battle.phase = 'won'
  j.battle.customSpecies[pet.signatureHash] = structuredClone(pet)
  return j
}
test('基因签跨端保留中文与附魔，拒绝截断、错卦、错版、错轴和畸形载荷', () => {
  const g = geneFor(cleared(), pet)
  const code = encodeGene(g)
  assert.match(code, /^SHJ1-.{8}-[\w-]+[\dA-F]{4}$/u)
  assert.deepEqual(decodeGene(code.slice(0, 60) + '\n' + code.slice(60)), g)
  for (const invalid of [
    code.slice(1),
    code.slice(0, -1),
    code.replace('SHJ1', 'SHJ2'),
    code.slice(0, 6) + '甲' + code.slice(7),
    code.slice(0, -5) + '!0000',
    'a'.repeat(5000),
  ])
    assert.equal(decodeGene(invalid), null)
  for (const override of [
    { partIds: ['fish', 'horse', 'tiger'] },
    { seed: -1 },
    { enchants: [] },
    { talentId: 'constructor' },
    { casingId: '__proto__' },
  ])
    assert.throws(() => encodeGene({ ...g, ...override } as Gene))
})
test('演武场独立1200血、三相技能与血脉成长，胜负不计游历', () => {
  const l = blankLegacy(),
    g = geneFor(cleared(), pet),
    j = duel(g, 'kunlun', undefined, l)
  const b = j.battle,
    r = b.rival!
  assert.equal(b.enemyHp, 1200)
  assert.equal(b.machineId, 'kunlun')
  assert.equal(r.name, pet.name)
  assert.equal(rivalIntent(r, 4).attack, rivalIntent(r, 1).attack + 15)
  assert.ok(rivalIntent({ ...r, talentId: 'armor' }, 2).shield > rivalIntent(r, 2).shield)
  b.phase = 'won'
  const end = afterBattle(j)
  assert.equal(end.scene, 'ending')
  assert.equal(end.wins, 0)
  assert.deepEqual(l, blankLegacy())
})
test('放归限十二尊，封存后新局不抽，天梯第八层起可放归', () => {
  const j = cleared(),
    r = releasable(j)[0]
  let l = blankLegacy()
  for (let i = 0; i < 15; i++) {
    r.name = '玄' + i
    l = release(l, j, r, i)
  }
  assert.equal(l.releasedBeasts!.length, 12)
  assert.equal(l.releasedBeasts!.at(-1)!.name, '玄3')
  assert.equal(release(l, j, r, 20), l)
  const one = createJourney({ seed: 33, legacy: l })
  assert.deepEqual(one.wanderer, createJourney({ seed: 33, legacy: l }).wanderer)
  l.releasedBeasts!.forEach((x) => (x.enabled = false))
  assert.ok(one.wanderer?.enabled)
  assert.equal(createJourney({ seed: 33, legacy: l }).wanderer, undefined)
  j.mode = 'tower'
  j.wins = 7
  assert.equal(releasable(j).length, 0)
  j.wins++
  assert.equal(releasable(j).length, 1)
})
test('宿业入侵按种子降临，旧我残魂仅同部位×1.35，反哺不写原档', () => {
  const old = cleared(),
    legacy = release(blankLegacy(), old, releasable(old)[0], 1)
  let invaded = 0,
    friendly = 0
  for (let seed = 0; seed < 200; seed++) {
    const j = createJourney({ seed, trial: 1, legacy })
    j.act = j.invasionAct ?? 2
    j.map = [
      [{ kind: 'blessing', path: null }],
      [{ kind: 'elite', enemyId: 'dijiang', path: null }],
      [{ kind: 'event', story: 5, path: null }],
    ]
    populate(j)
    if (j.map[2][0].friendly) friendly++
    if (!j.map[1][0].invasion) continue
    invaded++
    j.scene = 'map'
    const v = journeyReducer(j, { type: 'travel', branch: 0 })
    assert.equal(v.battle.rival?.name, pet.name)
    assert.ok(v.battle.enemyHp > 1000)
    v.battle.phase = 'won'
    const w = afterBattle(v)
    assert.equal(w.legacy!.releasedBeasts![0].defeatedCount, 1)
    assert.ok(w.battle.relics.includes('remnant'))
    assert.equal(w.loot?.relic, 'remnant')
    assert.equal(preview(w.battle).xMult, preview({ ...w.battle, sharedParts: [] }).xMult * 1.35)
  }
  assert.ok(invaded > 23 && invaded < 59)
  assert.ok(friendly > 29 && friendly < 73)
  assert.equal(legacy.releasedBeasts![0].defeatedCount, 0)
  assert.equal(relics.remnant.rarity, 'event')
})
test('连续决胜改写至多两未探索节点，断色不生效，水火金木依次起效', () => {
  const j = createJourney({ seed: 5 })
  j.map = [
    [{ path: null, kind: 'normal' }],
    ...[1, 2, 3].map(() => [{ path: null, kind: 'normal' as const }]),
    [{ path: null, kind: 'forge' }],
    [{ path: null, kind: 'event', story: 4 }],
  ]
  spread(j, 'fire')
  assert.ok(!j.ecoPulse)
  spread(j, 'fire')
  assert.deepEqual(
    j.map.flat().map((n) => n.climate),
    [undefined, 'fire', 'fire', undefined, undefined, undefined],
  )
  spread(j, 'water')
  assert.equal(j.map[1][0].climate, 'fire')
  spread(j, 'water')
  assert.equal(j.map[1][0].climate, 'water')
  spread(j, 'metal')
  spread(j, 'metal')
  assert.equal(j.map[4][0].climate, 'metal')
  spread(j, 'wood')
  spread(j, 'wood')
  assert.equal(j.map[5][0].climate, 'wood')
  j.scene = 'forge'
  j.step = 5
  assert.equal(priceOf('card', 'lock', j), Math.floor(priceOf('card', 'lock') * 0.8))
  assert.deepEqual(j.recentDominantElements, ['wood', 'wood'])
})
test('泼墨随出牌移位，铁索传锁、退钉与整组重转，借运只转一次', () => {
  let b = createBattle({ seed: 90, enemyId: 'xingxing', deck: Array(20).fill('gather') })
  b.phase = 'modify'
  b.turn = 2
  b.hazard = 'blot'
  disrupt(b, 0, [])
  assert.equal(new Set(b.blot).size, 2)
  b = combatReducer(b, { type: 'card', index: b.blot![0], choice: 'shield' })[0]
  assert.equal(b.blot!.length, 1)
  b.hazard = 'chain'
  disrupt(b, 0, [])
  assert.equal(b.blot, undefined)
  const [x, y] = b.chain!.pair
  assert.equal(y, x + 1)
  const pins = b.freeLocks
  b = combatReducer(b, { type: 'lock', reel: x })[0]
  assert.ok(b.reels[y].locked)
  assert.equal(b.freeLocks, pins - 1)
  const held = combatReducer(b, { type: 'spin' })[1]
  assert.ok(!held.some((e) => e.type === 'land' && [x, y].includes(e.reel)))
  b = combatReducer(b, { type: 'lock', reel: y })[0]
  assert.equal(b.freeLocks, pins)
  assert.ok(!b.reels[x].locked)
  assert.equal(
    combatReducer(b, { type: 'spin' })[1].filter((e) => e.type === 'land' && [x, y].includes(e.reel)).length,
    2,
  )
  b.turn++
  disrupt(b, 0, [])
  assert.ok(b.chain)
  b.turn++
  disrupt(b, 0, [])
  assert.equal(b.chain, undefined)
  b.hazard = 'theft'
  const before = b.intent.attack,
    guard = b.enemyShield
  disrupt(b, 2, [])
  assert.ok(b.intent.attack - before === 24 || b.enemyShield - guard === 40)
})
test('同种赴约复用种子与机匣，失效和无效附魔均不可污染对方档', () => {
  const g = decodeGene(encodeGene(geneFor(cleared(), pet)))!
  const make = () => createJourney({ seed: g.seed, machineId: g.casingId })
  const game = make()
  assert.deepEqual(game.map, make().map)
  assert.equal(game.initialSeed, g.seed)
  assert.equal(game.battle.machineId, g.casingId)
})
test('焦土按部位加攻减盾，大泽全挡回复，旱魃献祭与迎战互斥', () => {
  const b = createBattle({ seed: 3, enemyId: 'xingxing' })
  b.reels[0].slots[0].partId = 'bixie'
  b.reels[1].slots[0].partId = 'turtle'
  b.reels[2].slots[0].partId = 'phoenix'
  const plain = preview(b)
  b.climate = 'fire'
  assert.ok(preview(b).baseAttack > plain.baseAttack)
  assert.ok(preview(b).baseShield < plain.baseShield)
  b.climate = 'water'
  b.hp = 45
  b.intent.attack = 3
  assert.equal(preview(b).waterHealing, 3)
  const j = createJourney({ seed: 1 })
  j.scene = 'event'
  j.map[0] = [{ kind: 'event', path: null, story: 6, hidden: 'fire' }]
  j.battle.reels[0].slots[0].partId = 'bixie'
  const make = journeyReducer(j, { type: 'choose', index: 0, uid: j.battle.reels[0].slots[0].uid })
  assert.equal(make.battle.relics.length, 1)
  assert.equal(make.battle.reels[0].slots.length, 5)
  const fight = journeyReducer(j, { type: 'choose', index: 1 })
  assert.equal(fight.battle.rival?.name, '旱魃')
  assert.equal(fight.battle.reels[0].slots.length, 6)
})

import { advancedMenus, memorials } from '../src/engine/legacy'
import { shareReport } from '../src/engine/shareReport'

test('新档仅试炼与游历，首局结束、首卷获胜、老档及老手开关可分别开卷', () => {
  const l = blankLegacy()
  assert.equal(advancedMenus({}, l), false)
  assert.equal(advancedMenus({ runsCompleted: 0, firstActCleared: false }, l, true), true)
  for (const stats of [
    { runsCompleted: 1 },
    { firstActCleared: true },
    { slain: ['xingtian'] },
    { stars: { 5: 2 } },
    { tower: 1 },
  ]) {
    assert.equal(advancedMenus(stats, l), true)
  }
  assert.equal(advancedMenus({}, { ...l, bosses: 1 }), true)
  assert.deepEqual(l, blankLegacy())
})
test('志怪战报使用本局终局构筑及本局最高一击，另记历史，不动随机源', () => {
  const j = cleared()
  j.battle.relics = ['gears', 'cauldron', 'oil']
  j.lastStrike = {
    formation: '幽邃',
    damage: 979,
    devoured: 0,
    interrupted: false,
    pierce: 0,
    enemyId: j.battle.enemyId,
  }
  const old = structuredClone(j)
  const a = shareReport(j, undefined, 2100)
  assert.deepEqual([a.width, a.height, a.runBest], [1080, 1620, 979])
  assert.match(a.detail, /2100/)
  assert.match(a.lore, /其名曰幽邃。/)
  assert.equal(decodeGene(a.gene)?.maxHit, 979)
  assert.deepEqual(a.relicIds, j.battle.relics)
  assert.deepEqual(j, old)
})
test('自创异兽名录战报保留最高一击时的种子与法宝，老档不串入另局数据', () => {
  const first = {
    ...pet,
    originSeed: 325,
    originTrial: 3,
    originRelics: ['gears', 'oil'],
    casingId: 'fox',
    bosses: ['xingtian'],
  }
  const book = memorials({}, { a: first })
  const other = {
    ...pet,
    originSeed: 730,
    originTrial: 0,
    originRelics: ['hub'],
    casingId: 'bronze',
    maxDamageDealt: 111,
  }
  const r = Object.values(memorials(book, { b: other }))[0]
  const a = shareReport(cleared(), r)
  assert.equal(decodeGene(a.gene)?.seed, 325)
  assert.equal(decodeGene(a.gene)?.casingId, 'fox')
  assert.deepEqual(a.relicIds, first.originRelics)
  assert.match(a.trial, /3 重/)
  assert.match(a.outcome, /刑天/)
  assert.equal(a.runBest, pet.maxDamageDealt)
  const old = shareReport(cleared(), pet)
  assert.deepEqual([old.seed, old.relics, old.trial], ['0', [], '天劫未载'])
})
