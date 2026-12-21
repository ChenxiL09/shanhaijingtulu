// Vite-only audio render probe. Uses Chrome's real Web Audio implementation
// at wall-clock-independent sample times. No recordings are shipped.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
  })
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5198/')
  await p.locator('.home').waitFor()
  const rows = await p.evaluate(async () => {
    const { Instruments } = await import('/src/ui/audio.ts')
    const { voices, suites } = await import('/src/ui/audioScore.ts')
    const results = []
    for (const id of [
      ...Object.keys(voices),
      ...Object.keys(suites),
      ...['baize', 'taotie', 'qiongqi', 'fenghuang', 'xuanwu', 'yinglong', 'fox', 'qilin'].map(
        (x) => 'print:' + x,
      ),
      'breath',
      'left',
      'right',
    ]) {
      const suite = suites[id]
      const seconds = suite ? (32 * 60) / suite.bpm : 1
      const ctx = new OfflineAudioContext(2, Math.ceil(48000 * seconds), 48000)
      const inst = new Instruments(ctx)
      if (id.startsWith('print:')) inst.play('listen', id.slice(6))
      else if (id === 'breath') {
        inst.play('suspense', undefined, 0.8)
        inst.play('reveal')
      } else if (id in voices) inst.play('cast', id, 1, { from: -0.5, to: 0.6, seconds: 0.5 })
      else if (id in suites) {
        inst.setMusic('boss', id)
        inst.ambience()
      } else inst.play('land', 'tiger', 1, { from: id === 'left' ? -0.6 : 0.6 })
      // Wake just ahead of each next eighth note. The production scheduler
      // still uses AudioContext.currentTime and schedules the actual sources.
      const ticks = suite
        ? Array.from({ length: 63 }, (_, i) =>
            ctx.suspend(((i + 1) * seconds) / 64 - 0.075).then(() => {
              inst.ambience()
              return ctx.resume()
            }),
          )
        : []
      const buf = await ctx.startRendering()
      await Promise.all(ticks)
      const l = buf.getChannelData(0),
        r = buf.getChannelData(1)
      const energy = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length)
      let peak = 0
      for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
      const minBar = suite
        ? Math.min(
            ...suite.bars.map((_, i) => energy(l.subarray((i * l.length) / 8, ((i + 1) * l.length) / 8))),
          )
        : undefined
      results.push({ id, l: energy(l), r: energy(r), peak, minBar })
    }
    return results
  })
  for (const row of rows) {
    if (row.minBar != null) assert.ok(row.minBar > 1e-4, row.id)
    assert.ok(row.peak < 1 && row.l > 1e-4 && row.r > 1e-4, JSON.stringify(row))
  }
  assert.ok(rows.at(-2).l > rows.at(-2).r * 2)
  assert.ok(rows.at(-1).r > rows.at(-1).l * 2)
  assert.equal(new Set(rows.slice(0, 10).map((x) => x.l.toFixed(5))).size, 10)
  assert.equal(new Set(rows.slice(15, 23).map((x) => x.l.toFixed(6))).size, 8)
  assert.deepEqual(errors, [])
  console.table(rows)
} finally {
  await browser.close()
}
