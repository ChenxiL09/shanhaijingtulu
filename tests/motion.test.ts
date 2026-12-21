import test from 'node:test'
import assert from 'node:assert/strict'
import { combatReducer, createBattle, startReel, type VisualEvent } from '../src/engine/combatReducer'
import { stepFrequency } from '../src/ui/audio'
import { beatDuration } from '../src/ui/impactTiming'
import { animate, drumRuns, presentationOrder, suspenseTrack } from '../src/ui/motion'

test('听牌在翼与天象之后落位，跟随镇魂玉，重排不改原事件和倍速比例', () => {
  const events: VisualEvent[] = [
    { type: 'spin', reels: [0, 3, 4], suspense: 0 },
    { type: 'land', reel: 0, partId: 'deer' },
    { type: 'lock', reel: 0, locked: true },
    { type: 'land', reel: 3, partId: 'axe' },
    { type: 'land', reel: 4, partId: 'night' },
    { type: 'turn' },
  ]
  const copy = structuredClone(events)
  const ordered = presentationOrder(events)
  assert.deepEqual(events, copy)
  assert.deepEqual(ordered.slice(1), [events[3], events[4], events[1], events[2], events[5]])
  const normal = drumRuns(ordered, 0, 1)
  const fast = drumRuns(ordered, 0, 2)
  assert.ok(normal[0].stop > normal[4].stop && normal[4].stop > normal[3].stop)
  assert.ok(Math.abs(normal[0].stop - normal[0].start - 2 * (fast[0].stop - fast[0].start)) < 0.001)
  assert.ok(suspenseTrack.some(([, distance]) => distance > 1))
  assert.deepEqual(suspenseTrack.at(-1), [1, 1])
})

test('逐拍结算音调递升、拍距递减，天人感应、篆印与破招不重复播放', async () => {
  const reels = [
    startReel('head', ['deer']),
    startReel('body', ['horse']),
    startReel('tail', ['fish']),
    startReel('wing', ['axe']),
    startReel('aura', ['night']),
  ]
  const s = createBattle({ seed: 2, enemyId: 'xingxing', reels, relics: ['xuanyuan', 'scroll'] })
  s.phase = 'modify'
  s.enemyHp = s.enemyMaxHp = 30000
  const [after, events] = combatReducer(s, { type: 'attack' })
  const snapshot = structuredClone(events)
  const steps = events.find((e) => e.type === 'strike')!.result.steps
  const beats: string[] = [],
    notes: number[] = [],
    stamps: string[] = []
  await animate(
    s,
    after,
    events,
    (m) => {
      if (m.beat) beats.push(m.beat.kind)
      if (m.stamp) stamps.push(m.stamp)
      if (m.beat?.kind === 'sky') assert.ok(m.sun)
    },
    (name, _, n) => {
      if (name === 'beat') notes.push(stepFrequency(n!))
    },
    100,
  )
  assert.deepEqual(events, snapshot)
  assert.deepEqual(
    beats,
    steps.map((step) => step.kind),
  )
  assert.ok(beats.includes('sky') && beats.includes('repeat') && beats.includes('counter'))
  assert.deepEqual(stamps, ['夫诸'])
  assert.equal(notes.length, steps.length)
  assert.ok(notes.every((n, i) => !i || n > notes[i - 1]))
  assert.ok(beatDuration('part', 1, 8) < beatDuration('part', 0, 8))
  assert.ok(beatDuration('part', 1, 8) < beatDuration('part', 1, 5))
})
