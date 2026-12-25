import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5198/')
  await p.locator('.home').waitFor()
  const results = await p.evaluate(async () => {
    const { Instruments } = await import('/src/ui/audio.ts')
    const measures = []
    for (const key of [1, 2, 3, 4, 5, 'draw', 'card', 'won', 'inhale']) {
      const c = new OfflineAudioContext(2, 96000, 48000)
      const band = new Instruments(c)
      band.mix({ mute: false, music: false, speed: 1 })
      if (typeof key === 'number') band.play('formation', undefined, key)
      else band.play(key)
      const clip = (await c.startRendering()).getChannelData(0)
      let peak = 0,
        energy = 0,
        tail = 0
      for (let i = 0; i < clip.length; i++) {
        peak = Math.max(peak, Math.abs(clip[i]))
        energy += clip[i] * clip[i]
        if (i > 40000) tail += clip[i] * clip[i]
      }
      measures.push({ key, peak, energy, tail })
    }
    return measures
  })
  for (const r of results) assert.ok(r.peak > 0.001 && r.peak < 1 && Number.isFinite(r.energy), String(r.key))
  assert.ok(results[3].tail > results[2].tail)
  assert.equal(new Set(results.slice(0, 5).map((r) => r.energy)).size, 5)
  console.table(results)
} finally {
  await browser.close()
}
