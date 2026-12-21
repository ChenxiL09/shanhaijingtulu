import assert from 'node:assert/strict'
import test from 'node:test'
import { parts, recipes, relics } from '../src/data'
import { stories, prices } from '../src/data/journey'
import { priceOf, createJourney, journeyReducer, afterBattle, type JourneyState } from '../src/engine/journey'
import { combatReducer, createBattle, preview, startReel } from '../src/engine/combatReducer'
import { memorials } from '../src/engine/legacy'
import { spinHighlights, grade } from '../src/engine/highlights'
import { treasureIcon } from '../src/ui/treasureIcon'

const invoke = (id: string, enemyId = 'lushu') => {
  const req = recipes[id].requiredPartIds
  const reels = (['head', 'body', 'tail'] as const).map((axis) =>
    startReel(axis, [req[axis][0], 'rock', 'rock']),
  )
  const s = createBattle({ seed: 38, enemyId, reels, campaign: true })
  s.phase = 'modify'
  s.enemyHp = s.enemyMaxHp = 30000
  return s
}
test('十灵可按配方独立唤出，数值、预演与实际出击一致', () => {
  for (const id of Object.keys(recipes)) {
    const s = invoke(id)
    const p = preview(s)
    assert.equal(p.formation.recipeId, id)
    assert.equal(grade(s, p), 4)
    assert.ok(spinHighlights(s, p, [0, 1, 2]).some((x) => x.text?.includes(recipes[id].name)))
    const [after, events] = combatReducer(s, { type: 'attack' })
    assert.equal(after.hp, p.clash.hpAfter)
    assert.deepEqual(events.find((e) => e.type === 'strike')?.result, p)
    if (id === 'fenghuang') assert.ok(p.trueDamage >= 69 && p.healing >= 4)
    if (id === 'bifang') assert.ok(p.trueDamage && p.shield === 0 && p.baseShield === 0)
    if (id === 'xuanwu') assert.equal(p.trueDamage, Math.round(p.shield * 0.6))
    if (id === 'qilin')
      assert.ok(
        after.reels.every((r) => r.slots[0].permAttackBonus === 3 && r.slots[0].permShieldBonus === 2),
      )
  }
  const q = invoke('qiongqi', 'xuanwu')
  q.enemyShield = 1e5
  assert.equal(preview(q).hpDamage, preview(q).damage)
  const white = invoke('baize', 'fox')
  white.spell.casts = 3
  const [next, e] = combatReducer(white, { type: 'attack' })
  assert.ok(!e.some((v) => v.type === 'charm'))
  assert.ok(next.energy >= 5 && next.hand.length >= 7)
  assert.equal(next.hp, white.hp)
})
test('跨卷奇遇不重，双路均有战、工、坛；同卷不连战同种，五十种子可复现', () => {
  const paths = new Set<string>()
  for (let seed = 0; seed < 50; seed++) {
    let j = createJourney({ seed })
    assert.deepEqual(j.map, createJourney({ seed }).map)
    paths.add(JSON.stringify(j.map))
    for (let act = 1; act <= 3; act++) {
      for (const lane of [0, 1, 2]) {
        const nodes = j.map.flat().filter((n) => n.lane == null || n.lane === lane)
        assert.ok(
          nodes.some((n) => n.kind === 'forge') &&
            nodes.some((n) => n.kind === 'altar') &&
            nodes.some((n) => n.sigil && n.kind === 'elite'),
        )
        const foes = nodes.filter((n) => n.enemyId)
        assert.ok(foes.every((n, i) => !i || n.kind !== 'normal' || n.enemyId !== foes[i - 1].enemyId))
      }
      const ids = j.map.flat().flatMap((n) => (n.story == null ? [] : [n.story]))
      assert.ok(ids.every((id) => stories[id] && !j.seenEventIds?.includes(id)))
      assert.equal(new Set(ids).size, ids.length)
      j.seenEventIds!.push(...ids)
      j = journeyReducer({ ...j, scene: 'expand' }, { type: 'continue' })
    }
  }
  assert.equal(paths.size, 50)
})
test('每个奇遇都有可结算的选择，交易只扣一次且不污染原状态', () => {
  for (const [story, entry] of stories.entries()) {
    const j = createJourney({ seed: 1 })
    j.battle.path = 'fire'
    j.map[1] = [{ kind: 'event', story, path: 'fire' }]
    const event = journeyReducer({ ...j, scene: 'map', gold: 199 }, { type: 'travel', branch: 0 })
    assert.deepEqual(event.seenEventIds, [story])
    for (const index of [0, 1]) {
      if ('trade' in entry && index === 0) {
        assert.equal(journeyReducer(event, { type: 'choose', index }), event, '交易必须明确选槽并签约')
        continue
      }
      const a = { type: 'choose', index } as const
      const done = journeyReducer(event, a)
      assert.equal(done.scene, 'map', entry.name)
      assert.equal(journeyReducer(done, a), done)
      assert.deepEqual(journeyReducer(event, a), done)
      assert.ok(done.gold >= 0 && done.battle.hp > 0)
      for (const r of done.battle.reels)
        assert.ok(r.slots.every((s) => parts[s.partId].tier === 'junk' || parts[s.partId].axis === r.axis))
    }
  }
})
test('工印可献祭或购买；战印只从带印精英取得；同种印不重复领取', () => {
  let j = createJourney({ seed: 11 })
  j.scene = 'map'
  j.step = 5
  j = journeyReducer(j, { type: 'travel', branch: 0 })
  assert.ok(j.battle.sigil)
  j.battle.phase = 'won'
  j = afterBattle(j)
  assert.deepEqual(j.marks, ['war'])
  let f = journeyReducer({ ...j, scene: 'map', gold: 200 }, { type: 'travel', branch: 0 })
  const free = journeyReducer(f, { type: 'craft', sacrifice: f.battle.relics[0] })
  assert.equal(free.gold, 200)
  assert.equal(free.seals, 2)
  assert.equal(free.battle.relics.length, 0)
  f = journeyReducer(f, { type: 'craft' })
  assert.equal(f.gold, 200 - prices.craft)
  assert.equal(journeyReducer(f, { type: 'craft' }), f)
  const first = f.stock!.relic!
  const next = journeyReducer(f, { type: 'buy', item: 'relic', id: first })
  assert.ok(next.stock?.relic && !next.battle.relics.includes(next.stock.relic))
  const full = journeyReducer({ ...next, scene: 'altar' }, { type: 'seal' })
  assert.equal(full.seals, 3)
  const altar: JourneyState = { ...full, scene: 'altar' }
  assert.equal(journeyReducer(altar, { type: 'seal' }), altar)
})
test('法宝图形与自创异种快照保留跨局峰值', () => {
  for (const id of Object.keys(relics)) assert.ok(treasureIcon(id)?.startsWith('data:image/svg+xml,'))
  const s = createBattle({ seed: 1, enemyId: 'lushu' })
  const entry = {
    name: '烟霞',
    signatureHash: 'tiger|sheep|fish',
    partIds: ['tiger', 'sheep', 'fish'] as [string, string, string],
    isPromoted: true,
    bonusTalentId: 'armor',
    strikeCount: 3,
    maxDamageDealt: 491,
    bosses: ['taotie'],
  }
  s.customSpecies[entry.signatureHash] = entry
  const book = memorials({}, s.customSpecies)
  entry.maxDamageDealt = 200
  entry.bosses = ['luwu']
  const next = Object.values(memorials(book, s.customSpecies))[0]
  assert.equal(next.maxDamageDealt, 491)
  assert.deepEqual(next.bosses, ['taotie', 'luwu'])
  assert.match(next.lore, /烟霞/)
})

function court(enemyId: string) {
  const s = createBattle({
    seed: 32,
    enemyId,
    campaign: true,
    reels: [
      startReel('head', ['fox', 'tiger', 'deer']),
      startReel('body', ['horse', 'sheep', 'beast']),
      startReel('tail', ['fish', 'claw', 'brush']),
    ],
  })
  s.phase = 'modify'
  s.relics = []
  s.spinsLeft = 1
  return s
}
test('饕餮和相柳的起手盾可被穿透，锁轴、画皮与余转不再触发半血保护', () => {
  const s = court('taotie')
  assert.ok(s.enemyShield > 0)
  s.reels[0].locked = true
  assert.equal(preview(s).clash.ward, 0)
  s.reels[0].locked = false
  s.reels[0].currentIndex = 1
  s.reels[0].tempWildThisTurn = true
  assert.ok(preview(s).clash.interrupted)
  assert.equal(preview(s).clash.ward, 0)
  const waves = court('xiangliu')
  assert.ok(waves.enemyShield > 0)
  waves.spinsLeft = 0
  assert.equal(preview(waves).clash.ward, 0)
  for (const encounter of [s, waves]) {
    encounter.reels.push(startReel('wing', ['wings']))
    const result = preview(encounter)
    assert.equal(result.hpDamage, result.damage)
  }
})
test('昆仑锁与鼍皮鼓分属不同流派，鼓要留转，法宝价格随持有件数增长', () => {
  const j = createJourney({ seed: 2 })
  j.battle.relics = ['shackle', 'shellDrum']
  assert.equal(priceOf('relic', 'ash', j), prices.relic)
  j.battle.relics.push('jadeRing')
  assert.equal(priceOf('relic', 'ash', j), prices.relic + 15)
  const s = court('luwu')
  s.reels[1].locked = true
  const base = preview(s)
  s.relics = ['shackle']
  assert.equal(preview(s).baseAttack, base.baseAttack)
  s.relics.push('shellDrum')
  assert.equal(preview(s).baseAttack, base.baseAttack + Math.floor(0.45 * base.baseShield))
  s.spinsLeft = 0
  assert.equal(preview(s).baseAttack, base.baseAttack)
  s.reels[1].locked = false
  s.reels[0].locked = true
  assert.ok(preview(s).baseAttack > base.baseAttack)
})
test('劫印只在首回合转尽收取，双克免劫印，第三张牌不再反噬', () => {
  const s = court('xiangliu')
  s.sigil = true
  s.spinsLeft = 0
  s.spell.casts = 3
  assert.equal(preview(s).clash.recoil, 0)
  s.reels[0].currentIndex = 1
  assert.equal(preview(s).clash.recoil, 8)
  s.turn = 2
  assert.equal(preview(s).clash.recoil, 0)
})
