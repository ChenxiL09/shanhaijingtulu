// Restore a busy endgame hand reached via legal actions from a fresh save.
// This isolates pointer geometry. Full UI journeys live in browser.mjs.
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fight, plan } from './expedition.ts'
import { createJourney, afterBattle, journeyReducer } from '../src/engine/journey.ts'
import { combatReducer } from '../src/engine/combatReducer.ts'
import { cards } from '../src/data/index.ts'
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
function sample() {
  let max
  for (const seed of [11, 0, 7, 6, 8, 1, 3, 4, 12, 9]) {
    let j = createJourney({ seed, machineId: 'abyss' })
    for (let step = 0; step < 500 && j.scene !== 'ending'; step++) {
      if (j.scene === 'battle') {
        const b = j.battle
        if (b.phase === 'modify' && !b.pendingSpecies && !b.reels[0].blinded) {
          if (b.hand.length >= 11) return j
          if (!max || b.hand.length > max.battle.hand.length) max = j
        }
        const [battle, e] = combatReducer(b, fight(b))
        j = afterBattle({ ...j, battle }, e)
      } else j = journeyReducer(j, plan(j, 2, true, true))
    }
  }
  return max
}
const sampleRun = sample()
assert.ok(sampleRun.battle.hand.length >= 9)
const b = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: process.env.HEADED !== '1',
})
try {
  const errors = []
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 150))
  })
  await p.addInitScript(({ legacy, ...j }) => {
    localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
    localStorage.setItem('shanhai.v4.legacy', JSON.stringify(legacy))
    localStorage.setItem('shanhai.active', JSON.stringify('campaign'))
  }, sampleRun)
  p.setDefaultTimeout(5500)
  await p.goto(url)
  await p.locator('.path-resume').tap()
  await p.locator('.hand .grip').first().waitFor()
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(730)
  mkdirSync('.test', { recursive: true })
  await p.screenshot({ path: '.test/hand.jpg', quality: 88 })
  const titles = await p.locator('.hand .card-title').evaluateAll((nodes) =>
    nodes.map((node, i) => {
      const r = node.getBoundingClientRect()
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2
      const hit = document.elementFromPoint(x, y)?.closest('.grip')
      return {
        i,
        x,
        y,
        correct: node.closest('.grip') === hit,
        clipped: node.scrollHeight > node.clientHeight + 2,
      }
    }),
  )
  await p.locator('.quick-look').tap()
  for (const t of titles) {
    assert.ok(t.correct && !t.clipped, JSON.stringify(t))
    await p.touchscreen.tap(t.x, t.y)
    const popup = p.locator('.inspection')
    await popup.waitFor()
    assert.ok((await popup.innerText()).includes(cards[sampleRun.battle.hand[t.i]].name))
    await p.keyboard.press('Escape')
  }
  assert.deepEqual(errors, [])
  console.log('实战存档', sampleRun.initialSeed, '·', titles.length, '张手牌，逐个点按牌名核对弹卡通过')
} finally {
  await b.close()
}
