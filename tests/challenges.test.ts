import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, enemies, machines, parts } from '../src/data'
import { challengeChapter, challengeChapters, challenges } from '../src/data/challenges'
import { afterBattle, challengeGoal, createJourney, journeyReducer } from '../src/engine/journey'
import { offeredTalents } from '../src/engine/progression'
import { combatReducer, type BattleAction, type BattleState } from '../src/engine/combatReducer'
import { challengePaths } from './challengePaths'

test('三十六关的敌人、部位、牌库、规则和机匣均有定义', () => {
  assert.equal(challenges.length, 36)
  assert.equal(challengePaths.length, 36)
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
      if (a.type === 'promote') assert.ok(offeredTalents(j.battle).includes(a.talent))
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
    assert.equal(next.level, Math.min(challenges.length, c.level + 1))
    if (c.level < challenges.length) assert.equal(next.scene, 'battle')
  })

function noTactics(level: number) {
  let j = createJourney({ mode: 'challenge', level, seed: 888 })
  for (let i = 0; i < 50 && j.scene === 'battle'; i++) {
    const [battle, events] = combatReducer(
      j.battle,
      j.battle.pendingSpecies
        ? { type: 'promote', name: '', talent: offeredTalents(j.battle)[0] }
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

function* decisions(s: BattleState): Generator<BattleAction> {
  yield { type: 'spin' }
  for (let reel = 0; reel < s.reels.length; reel++) yield { type: 'lock', reel }
  for (const [index, id] of s.hand.entries()) {
    const card = cards[id]
    const action = { type: 'card', index } as const
    if (card.scriptKey === 'gather') {
      yield { ...action, choice: 'attack' }
      yield { ...action, choice: 'shield' }
    } else if (card.targetType === 'single_reel') {
      for (const [reel, r] of s.reels.entries()) {
        if (card.scriptKey === 'pick')
          for (let slot = 0; slot < r.slots.length; slot++) yield { ...action, reel, slot }
        else if (card.scriptKey === 'nudge') {
          yield { ...action, reel, direction: -1 }
          yield { ...action, reel, direction: 1 }
          if (card.upgraded) {
            yield { ...action, reel, direction: -2 }
            yield { ...action, reel, direction: 2 }
          }
        } else yield { ...action, reel }
      }
    } else yield action
  }
}

test('第柒章六关同页，前六章各五关，外篇不沿用其他真灵的记录', () => {
  assert.deepEqual(
    challengeChapters.map((_, i) => challenges.filter((c) => challengeChapter(c.level) === i).length),
    [5, 5, 5, 5, 5, 5, 6],
  )
  assert.deepEqual(
    challenges.slice(30).map((c) => c.objective),
    ['fenghuang', 'bifang', 'xuanwu', 'qiongqi', 'baize', 'qilin'],
  )
})

// Explore every manual action the UI can issue, including a lock immediately
// undone. No seed peeking, hardcoded hand order or damage shortcut. The only
// cutoffs are the two visible star requirements and the remaining number of
// possible appearances (one per attack). These trials allow at most two
// attacks, so no custom species can ever reach its third strike here.
for (const c of challenges.slice(30))
  test('外篇唯一三星解 · ' + c.name, () => {
    assert.equal(c.bonus, 'changes')
    const solutions: BattleAction[][] = []
    function visit(j: ReturnType<typeof createJourney>, path: BattleAction[]) {
      if (j.scene === 'ending') {
        if (j.stars === 3) solutions.push(path)
        return
      }
      const remaining = c.par - (j.metrics.turns ?? 0)
      if (remaining <= 0 || (j.metrics[c.objective] ?? 0) + remaining < c.target) return
      assert.ok(!j.battle.pendingSpecies)
      const apply = (a: BattleAction) => {
        const [battle, events] = combatReducer(j.battle, a)
        if (!events.length) return
        const next = afterBattle({ ...j, battle }, events)
        const charged = a.type !== 'attack' && j.battle.phase === 'modify'
        assert.equal(
          (next.metrics.changes ?? 0) - (j.metrics.changes ?? 0),
          Number(charged),
          JSON.stringify(a),
        )
        visit(next, [...path, a])
      }
      if (j.battle.phase === 'initial') return apply({ type: 'spin' })
      apply({ type: 'attack' })
      if ((j.metrics.changes ?? 0) < c.amount) for (const move of decisions(j.battle)) apply(move)
    }
    visit(createJourney({ mode: 'challenge', level: c.level, seed: 0 }), [])
    assert.deepEqual(solutions, [challengePaths[c.level - 1]])
  })

test('外篇非最优解仍可过关，手动锁定和解锁各计一次，狂轮三转只计一次出牌', () => {
  const [spin, ...rest] = challengePaths[30]
  const lock = { type: 'lock', reel: 0 } as const
  let j = createJourney({ mode: 'challenge', level: 31, seed: 0 })
  for (const action of [spin, lock, lock, ...rest]) {
    const [battle, events] = combatReducer(j.battle, action)
    assert.ok(events.length)
    j = afterBattle({ ...j, battle }, events)
  }
  assert.equal(j.battle.phase, 'won')
  assert.equal(j.metrics.changes, 4)
  assert.equal(j.metrics.spins, 4)
  assert.equal(j.stars, 2)
  assert.equal(journeyReducer(j, { type: 'nextChallenge' }).level, 32)
})
