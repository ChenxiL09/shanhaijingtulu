import { chromium } from 'playwright-core'
import { createJourney } from '../src/engine/journey.ts'
import { combatReducer, createBattle } from '../src/engine/combatReducer.ts'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const j = createJourney({ seed: 7431, autoBless: true })
  j.battle = createBattle({ seed: 143, enemyId: 'xingxing' })
  j.battle.enemyHp = j.battle.enemyMaxHp = 100
  j.battle.intent.attack = 36
  for (const a of [{ type: 'spin' }, { type: 'lock', reel: 2 }, { type: 'spin' }])
    [j.battle] = combatReducer(j.battle, a)
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(6500)
  for (const [i, mode] of ['full', 'quick', 'full', 'simple'].entries()) {
    await p.addInitScript(() => {})
    const url = pathToFileURL(resolve('builds/山海造化轮.html')).href
    await p.goto(url)
    await p.evaluate(
      ({ j, i }) => {
        localStorage.setItem('shanhai.tutorial', 'true')
        localStorage.setItem(
          'shanhai.settings',
          JSON.stringify({
            veteran: true,
            speed: 1,
            music: false,
            mute: true,
            motion: i !== 3,
            fullFx: i === 2,
          }),
        )
        localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
        localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
        localStorage.setItem('shanhai.slot.campaign', JSON.stringify(j))
      },
      { j, i },
    )
    await p.reload()
    await p.locator('.path-resume').click()
    await p.locator('.hand .grip').nth(2).click()
    await p.locator('.nudge-col button').first().click()
    await p.locator('[data-synth=' + mode + '][data-rite=fuzhu]').waitFor()
    if (!i) {
      await p.waitForTimeout(420)
      await p.screenshot({ path: (process.env.SHOTS || '.test/peaks') + '/P3-夫诸飞合.jpg', quality: 92 })
      await p.locator('.rite-title').waitFor()
      await p.waitForTimeout(195)
      await p.screenshot({ path: (process.env.SHOTS || '.test/peaks') + '/P3-夫诸降世.jpg', quality: 92 })
    }
    await p.locator('.combat.animating').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.meter.hit strong').innerText(), '104')
    assert.equal(await p.locator('.meter.guard strong').innerText(), '148')
    console.log(mode, await p.evaluate(() => localStorage.getItem('shanhai.fx.seen.v1')))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
