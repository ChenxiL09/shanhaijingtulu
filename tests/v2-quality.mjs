import { chromium } from 'playwright-core'
import { afterBattle, createJourney } from '../src/engine/journey.ts'
import { combatReducer, createBattle } from '../src/engine/combatReducer.ts'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const b = await chromium.launch({ channel: 'chrome' })
const fixture = createJourney({ seed: 7431, autoBless: true })
fixture.battle = createBattle({ seed: 143, enemyId: 'xingxing' })
fixture.battle.enemyHp = fixture.battle.enemyMaxHp = 100
fixture.battle.intent.attack = 36
for (const a of [{ type: 'spin' }, { type: 'lock', reel: 2 }, { type: 'spin' }])
  [fixture.battle] = combatReducer(fixture.battle, a)
const action = { type: 'card', index: 2, reel: 0, direction: -1 }
const [after, cardEvents] = combatReducer(fixture.battle, action)
const ready = afterBattle({ ...fixture, battle: after }, cardEvents)
const [battle, events] = combatReducer(ready.battle, { type: 'attack' })
// Loot is rolled after the strike. Compare the persisted journey at that same boundary.
const reward = afterBattle({ ...ready, battle }, events)
assert.equal(reward.scene, 'reward')
const failures = []
try {
  for (const [quality, speed, reduced, motion] of [
    ['auto', 1, false, true],
    ['high', 1.5, false, true],
    ['medium', 2, false, true],
    ['low', 4, false, true],
    ['auto', 1, true, true],
    ['auto', 2, false, false],
  ]) {
    const p = await b.newPage({
      viewport: { width: 1600, height: 900 },
      offline: true,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(10500)
    p.on('pageerror', (e) => failures.push(e.message))
    await p.addInitScript(
      ({ j, options }) => {
        localStorage.setItem('shanhai.tutorial', 'true')
        localStorage.setItem('shanhai.settings', JSON.stringify(options))
        localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
        localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      },
      {
        j: fixture,
        options: { veteran: true, quality, speed, motion, shake: 0, fullFx: true, music: false, mute: true },
      },
    )
    await p.goto(pathToFileURL(resolve('builds/山海造化轮.html')).href)
    await p.locator('.path-resume').click()
    await p.locator('.fx-stage').waitFor({ state: 'attached' })
    await p.waitForTimeout(480)
    const state = () => p.locator('.fx-stage').evaluate((n) => ({ ...n.dataset }))
    const before = await state()
    const simple = reduced || !motion
    if (simple || quality === 'low') {
      assert.equal(before.quality, '低')
      assert.equal(before.renderer, 'canvas')
    }
    const stress = quality === 'auto' && !simple
    await p.locator('.grip').nth(2).click()
    if (stress)
      await p.evaluate(() => {
        // Model an overloaded main thread for a continuous spell.
        const end = performance.now() + 2540
        function busy() {
          const stop = performance.now() + 31
          while (performance.now() < stop) {}
          if (performance.now() < end) requestAnimationFrame(busy)
        }
        requestAnimationFrame(busy)
      })
    await p.locator('.nudge-col button').first().click()
    await p.locator('[data-synth="' + (simple ? 'simple' : 'full') + '"]').waitFor()
    await p.locator('.combat.animating').waitFor({ state: 'hidden' })
    const second = await state()
    if (stress) assert.notEqual(second.quality, before.quality)
    else assert.equal(second.quality, before.quality)
    assert.equal(await p.locator('.meter.hit strong').innerText(), '104')
    await p.locator('.attack-btn').click()
    await p.locator('.combat.animating').waitFor({ state: 'hidden' })
    const run = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')))
    assert.equal(run.scene, reward.scene)
    const saved = run.battle
    for (const key of ['seed', 'hp', 'enemyHp', 'turn']) assert.equal(saved[key], reward.battle[key], key)
    if (await p.locator('.fx-stage').count()) {
      await p.locator('.fx-stage[data-running=false]').waitFor({ state: 'attached' })
    }
    console.log(
      quality,
      speed,
      simple ? 'simple' : 'full',
      before.renderer,
      before.quality,
      '→',
      second.quality,
      'enemyHp',
      saved.enemyHp,
    )
    await p.close()
  }
  assert.deepEqual(failures, [])
} finally {
  await b.close()
}
