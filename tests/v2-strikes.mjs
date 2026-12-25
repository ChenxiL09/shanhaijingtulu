import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createJourney } from '../src/engine/journey.ts'
import { createBattle, combatReducer, startReel, preview } from '../src/engine/combatReducer.ts'
import { recipes } from '../src/data/index.ts'
import { impactTiming } from '../src/ui/impactTiming.ts'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  for (const [id, r] of Object.entries(recipes)) {
    const path = pathToFileURL(resolve('builds/山海造化轮.html')).href
    const j = createJourney({ seed: 7431, autoBless: true })
    j.battle = createBattle({
      seed: 143,
      enemyId: 'xingxing',
      reels: Object.entries(r.requiredPartIds).map(([axis, ids]) => startReel(axis, [ids[0]])),
    })
    const s = j.battle
    s.phase = 'modify'
    s.enemyHp = s.enemyMaxHp = 30000
    const [after] = combatReducer(s, { type: 'attack' })
    const result = preview(s)
    assert.equal(result.formation.recipeId, id)
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: true })
    p.setDefaultTimeout(7000)
    p.on('pageerror', (e) => errors.push(e.message))
    const capture = process.env.PEAK === '1' || id === 'fuzhu'
    await p.addInitScript(
      ({ j, capture }) => {
        localStorage.setItem('shanhai.tutorial', 'true')
        localStorage.setItem(
          'shanhai.settings',
          JSON.stringify({
            quality: 'high',
            motion: true,
            veteran: true,
            speed: capture ? 1 : 4,
            mute: true,
            music: false,
          }),
        )
        localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
        localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
      },
      { j, capture },
    )
    await p.goto(path)
    await p.locator('.path-resume').click()
    await p.locator('.attack-btn').waitFor()
    await p.waitForTimeout(340)
    await p.locator('.attack-btn').click()
    if (capture) {
      await p.locator('.combat.striking').waitFor()
      await p.waitForTimeout(impactTiming('striking', result, s).hit - 143)
      await p.screenshot({
        path: (process.env.SHOTS || '.test/peaks') + '/P4-' + r.name + '.jpg',
        quality: 91,
      })
    }
    await p.locator('.combat.animating').waitFor({ state: 'hidden' })
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).battle)
    for (const k of ['enemyHp', 'hp', 'turn', 'seed']) assert.equal(saved[k], after[k], id + ' ' + k)
    console.log(r.name, result.damage, saved.enemyHp)
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
