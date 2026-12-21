import test from 'node:test'
import assert from 'node:assert/strict'
import { combatReducer, createBattle, startReel } from '../src/engine/combatReducer'
import { afterBattle, createJourney, journeyReducer, restoreJourney } from '../src/engine/journey'
import { traversed } from '../src/engine/scroll'
import { blankLegacy, catalog, reason } from '../src/engine/legacy'
import { expedition } from './expedition'
import { arcanaArt } from '../src/ui/arcanaArt'
import { arcanaIds } from '../src/data/arcana'

test('跨卷战绩只记录经过的站点，最强一击与累计出击数在保存及读档后保持一致', () => {
  const { j, actions, encounters } = expedition({ seed: 4 }, 0, true)
  const visits = traversed(j)
  assert.equal(j.scene, 'ending')
  assert.equal(visits.length, j.act)
  assert.deepEqual(
    visits.flatMap((v) => v.stops.flatMap((n) => (n.enemyId ? [n.enemyId] : []))),
    encounters,
  )
  assert.ok(visits.flatMap((v) => v.stops).every((s) => !('next' in s)))
  assert.equal(j.scroll?.turns, actions.filter((a) => a.type === 'attack').length)
  assert.ok(j.scroll!.best!.damage >= j.lastStrike!.damage)
  const restored = restoreJourney(JSON.parse(JSON.stringify(j)))
  assert.deepEqual(restored.scroll, JSON.parse(JSON.stringify(j.scroll)))
  const retry = journeyReducer(restored, { type: 'retry' })
  assert.equal(retry.initialSeed, j.initialSeed)
  assert.equal(retry.scroll, undefined)
  assert.equal(retry.lastStrike, undefined)
  assert.deepEqual(retry.legacy, j.legacy)
})

test('新物包括所有本局新增传承与法宝，未选战利品不收录，末战击杀与新物同帧入卷', () => {
  const before = blankLegacy()
  before.bosses = 3
  before.treasures = ['xuanyuan']
  const j = createJourney({ seed: 46, legacy: before, autoBless: true })
  j.act = 4
  j.step = 2
  j.battle = createBattle({ seed: 46, campaign: true, enemyId: 'chaos', relics: ['xuanyuan'] })
  j.battle.stage = 3
  j.battle.enemyHp = 1
  j.battle.phase = 'modify'
  j.battle.spell.attack = 500
  const snapshot = structuredClone(j)
  const [battle, events] = combatReducer(j.battle, { type: 'attack' })
  const end = afterBattle({ ...j, battle }, events)
  assert.deepEqual(j, snapshot)
  assert.equal(end.battle.phase, 'won')
  assert.equal(end.scene, 'ending')
  const ids = end.scroll!.unlocks
  assert.equal(ids.length, new Set(ids).size)
  assert.deepEqual(
    new Set(ids),
    new Set([...catalog().filter((id) => reason(id, before) && !reason(id, end.legacy!)), 'relic:scroll']),
  )
  assert.deepEqual(end.scroll?.best?.relics, ['xuanyuan'])
  assert.equal(end.scroll?.turns, 1)
  assert.ok(ids.includes('jaw') || ids.includes('eye'))
  assert.equal(afterBattle(end, events), end)
})

test('击杀前的阵容存入最强一击，战后蜕变与之后的弱击都不能覆盖它', () => {
  const j = createJourney({ seed: 200, autoBless: true })
  const b = j.battle
  b.reels = [startReel('head', ['face']), startReel('body', ['sheep']), startReel('tail', ['claw'])]
  b.reels[0].slots[0].evolutionProgress.sageMask = 3
  b.enemyHp = b.enemyMaxHp = 20000
  b.phase = 'modify'
  b.spell.attack = 500
  const [battle, events] = combatReducer(b, { type: 'attack' })
  const first = afterBattle({ ...j, battle }, events)
  assert.equal(first.battle.reels[0].slots[0].partId, 'sageMask')
  assert.deepEqual(first.scroll?.best?.ids, ['face', 'sheep', 'claw'])
  assert.equal(first.scroll?.best?.spirit, 'taotie')
  assert.ok(first.scroll?.unlocks.includes('spirit:taotie'))
  const archived = afterBattle({ ...j, battle }, events, ['taotie'])
  assert.ok(!archived.scroll?.unlocks.includes('spirit:taotie'))
  assert.ok(first.scroll?.unlocks.includes('sageMask'))
  const [again, other] = combatReducer({ ...first.battle, phase: 'modify' }, { type: 'attack' })
  const second = afterBattle({ ...first, battle: again }, other)
  assert.deepEqual(second.scroll?.best, first.scroll?.best)
  assert.equal(second.scroll?.turns, 2)
  assert.equal(first.scroll?.turns, 1)
  assert.ok(second.lastStrike!.damage < second.scroll!.best!.damage)
})

test('失利也保留跨回合的最强阵容，并兼容无卷轴旧档', () => {
  const j = createJourney({ seed: 31, autoBless: true })
  j.battle.hp = 1
  j.battle.phase = 'modify'
  j.battle.intent.attack = 150
  j.battle.enemyHp = 20000
  const [battle, events] = combatReducer(j.battle, { type: 'attack' })
  const end = afterBattle({ ...j, battle }, events)
  assert.equal(end.scene, 'ending')
  assert.equal(end.battle.phase, 'lost')
  assert.equal(end.scroll?.turns, 1)
  assert.equal(end.scroll?.best?.enemyId, battle.enemyId)
  delete end.scroll
  const restored = restoreJourney(end)
  assert.equal(restored.scene, 'ending')
  assert.equal(traversed(restored)[0].stops.length, 2)
})

test('焚卷成契以青铜鼎与燃契独立构图，全部手刻牌的纸纹去除彩色噪声', () => {
  for (const id of arcanaIds) {
    const svg = decodeURIComponent(arcanaArt(id)!)
    assert.match(svg, /feColorMatrix/)
    assert.match(svg, /id="gold"/)
    assert.equal(arcanaArt(id + '+'), arcanaArt(id))
  }
  assert.match(decodeURIComponent(arcanaArt('furnace')!), /fill="url\(#fire\)"/)
})
