import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, enemies, machines, parts } from '../src/data'
import { challenges } from '../src/data/challenges'
import { afterBattle, challengeGoal, createJourney, journeyReducer } from '../src/engine/journey'
import { combatReducer } from '../src/engine/combatReducer'
import { challengePaths } from './challengePaths'

test('三十关的敌人、部位、牌库、规则和机匣均有定义', () => {
  assert.equal(challenges.length, 30)
  assert.equal(challengePaths.length, 30)
  for (const [i, c] of challenges.entries()) {
    assert.equal(c.level, i + 1)
    assert.ok(enemies[c.enemyId] && machines[c.machineId])
    assert.ok(c.deck.every((id) => cards[id]))
    c.reels.forEach((pool, index) => {
      assert.ok(pool.length >= 3)
      for (const id of pool) assert.equal(parts[id].axis, ['head', 'body', 'tail', 'wing', 'aura'][index])
    })
    assert.equal(c.rating.length, 3)
    assert.ok(c.limit >= c.par)
  }
})

for (const c of challenges)
  test('三星实录 · ' + c.level + ' · ' + c.name, () => {
    let j = createJourney({ mode: 'challenge', level: c.level, seed: 0 })
    const start = j
    for (const a of challengePaths[c.level - 1]) {
      assert.equal(j.scene, 'battle')
      assert.ok(challengeGoal(j).length <= 30)
      const [battle, events] = combatReducer(j.battle, a)
      assert.ok(events.length, JSON.stringify(a))
      j = afterBattle({ ...j, battle }, events)
    }
    assert.equal(j.scene, 'ending')
    assert.equal(j.battle.phase, 'won', j.notice + ' ' + JSON.stringify(j.metrics))
    assert.equal(j.stars, 3, JSON.stringify(j.metrics))
    assert.equal(j.battle.enemyHp, 0)
    assert.deepEqual(journeyReducer(j, { type: 'retry' }), start)
    const next = journeyReducer(j, { type: 'nextChallenge' })
    assert.equal(next.level, Math.min(30, c.level + 1))
    if (c.level < 30) assert.equal(next.scene, 'battle')
  })

function noTactics(level: number) {
  let j = createJourney({ mode: 'challenge', level, seed: 888 })
  for (let i = 0; i < 50 && j.scene === 'battle'; i++) {
    const [battle, events] = combatReducer(
      j.battle,
      j.battle.pendingSpecies
        ? { type: 'promote', name: '', talent: 'armor' }
        : j.battle.phase === 'initial'
          ? { type: 'spin' }
          : { type: 'attack' },
    )
    assert.ok(events.length > 0)
    j = afterBattle({ ...j, battle }, events)
  }
  assert.equal(j.scene, 'ending')
  return j
}

test('过早击败无星，不可跳关；未完成目标和回合超时都能重试同局', () => {
  const early = noTactics(2)
  assert.equal(early.battle.enemyHp, 0)
  assert.equal(early.stars, 0)
  assert.match(early.notice, /未达成目标/)
  assert.equal(journeyReducer(early, { type: 'nextChallenge' }), early)
  assert.deepEqual(
    journeyReducer(early, { type: 'retry' }),
    createJourney({ mode: 'challenge', level: 2, seed: 0 }),
  )
  const timeout = noTactics(15)
  assert.equal(timeout.metrics.turns, challenges[14].limit)
  assert.equal(timeout.stars, 0)
  assert.match(timeout.notice, /限定回合/)
  assert.equal(noTactics(3).stars, 2)
})

test('离开入门章后，单纯转动一次再出击不足以过任一关', () => {
  for (const c of challenges.slice(5)) assert.equal(noTactics(c.level).stars, 0, c.name)
})

test('锁定再解锁不累计出击锁轴数，挑战固定种子、机匣和天劫', () => {
  const config = { mode: 'challenge' as const, level: 9, seed: 2026, machineId: 'sky', trial: 12 }
  let j = createJourney(config)
  assert.deepEqual(j, createJourney({ mode: 'challenge', level: 9, seed: 0 }))
  const [start, e] = combatReducer(j.battle, { type: 'spin' })
  j = afterBattle({ ...j, battle: start }, e)
  for (let i = 0; i < 4; i++) {
    const [battle, events] = combatReducer(j.battle, { type: 'lock', reel: 1 })
    assert.equal(events[0].type, 'lock')
    j = afterBattle({ ...j, battle }, events)
  }
  assert.equal(j.metrics.locks ?? 0, 0)
})
