import test from 'node:test'
import assert from 'node:assert/strict'
import { suites, stringSamples, hallSeconds, voices, reelPan, musicFor } from '../src/ui/audioScore'
import { recipes } from '../src/data'
import { createBattle, combatReducer, startReel } from '../src/engine/combatReducer'
import { animate } from '../src/ui/motion'

test('四卷与开镜各有八个四拍小节，变徵只进终卷', () => {
  assert.deepEqual(
    [1, 2, 3, 4].map((n) => musicFor(n)),
    ['south', 'west', 'north', 'wilds'],
  )
  assert.equal(musicFor(4, 'chaos'), 'mirror')
  assert.equal(musicFor(4, 'chaos', 1), 'wilds')
  assert.equal(musicFor(4, 'chaos', 2), 'mirror')
  assert.equal(musicFor(4, 'chaos', 3), 'mirror')
  assert.equal(new Set(Object.values(suites).map((s) => JSON.stringify(s.bars))).size, 5)
  assert.deepEqual(
    Object.values(suites).map((s) => s.bpm),
    [72, 78, 74, 96, 98],
  )
  for (const suite of Object.values(suites)) {
    assert.equal(suite.bars.length, 8)
    let tension = false
    for (const bar of suite.bars) {
      let last = -1
      for (const [i, n] of bar) {
        assert.ok(i > last && i < 8)
        last = i
        const degree = (n + 12) % 12
        if (degree === 6) tension = true
        else assert.ok([0, 2, 4, 7, 9].includes(degree))
      }
    }
    assert.equal(tension, suite.bpm >= 94)
  }
})
test('十灵声纹与古方一一对应，发声时值在 0.4 至 0.6 秒之间', () => {
  assert.deepEqual(Object.keys(voices).sort(), Object.keys(recipes).sort())
  assert.equal(new Set(Object.values(voices).map((v) => v[1])).size, 10)
  for (const [t] of Object.values(voices)) assert.ok(t >= 0.4 && t <= 0.6)
  assert.ok(hallSeconds >= 1.2 && hallSeconds <= 1.8)
})
test('古琴延迟线有周期相关性，衰减稳定且激励可复现', () => {
  const a = stringSamples(44100, 220)
  const energy = (offset: number) => a.slice(offset, offset + 512).reduce((s, v) => s + v * v, 0)
  assert.deepEqual(a, stringSamples(44100, 220))
  assert.ok(energy(0) > energy(24000) && energy(24000) > energy(64000))
  let periodic = 0,
    other = 0
  for (let i = 1100; i < 4100; i++) {
    periodic += a[i] * a[i + 200]
    other += a[i] * a[i + 100]
  }
  assert.ok(periodic > Math.abs(other) * 2)
  for (const n of [3, 4, 5]) {
    assert.equal(reelPan(0, n), -0.6)
    assert.equal(reelPan(n - 1, n), 0.6)
  }
})
test('逐拍保留真灵身份并左右交替敲击法宝，出击从左向右', async () => {
  const s = createBattle({
    seed: 4,
    enemyId: 'xingxing',
    reels: [startReel('head', ['snake']), startReel('body', ['serpent']), startReel('tail', ['phoenix'])],
    relics: ['xuanyuan', 'scroll'],
  })
  s.phase = 'modify'
  const [after, events] = combatReducer(s, { type: 'attack' })
  const pans: number[] = []
  let voice = ''
  await animate(
    s,
    after,
    events,
    () => {},
    (n, id, _, pos) => {
      if (n === 'beat' && id === 'relic') pans.push(pos!.from)
      if (n === 'cast') {
        voice = id!
        assert.deepEqual([pos!.from, pos!.to], [-0.5, 0.6])
      }
    },
    500,
  )
  assert.deepEqual(pans.slice(0, 2), [-0.35, 0.35])
  assert.equal(voice, 'fenghuang')
})
import { soundOf, voicePrints, stopNote, stopScale } from '../src/ui/voicePrint'
test('其音如八纹与五级停轴，连声从 C5 起、异属异色断开', () => {
  assert.equal(hallSeconds, 1.4)
  assert.deepEqual(
    new Set(['baize', 'taotie', 'qiongqi', 'fenghuang', 'xuanwu', 'yinglong', 'fox', 'qilin'].map(soundOf)),
    new Set(Object.keys(voicePrints)),
  )
  assert.deepEqual(
    Array.from({ length: 5 }, (_, i) => stopNote(Array(5).fill('tiger'), i)),
    stopScale,
  )
  assert.equal(stopNote(['tiger', 'phoenix'], 1), stopScale[0])
})
