import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { createJourney } from '../src/engine/journey.ts'
import { createBattle, combatReducer } from '../src/engine/combatReducer.ts'
import { cards } from '../src/data/index.ts'
import { casts } from '../src/fx/recipes/cards.ts'

assert.deepEqual(new Set(Object.values(cards).map((c) => c.scriptKey)), new Set(Object.keys(casts)))
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  for (const [id, args, badge] of [
    ['lock', { reel: 0 }, '.reel.locked'],
    ['triple', {}, '.phantom-head'],
    ['graft', {}, '.graft-line'],
    ['hibernate', {}, '.stored-orb'],
    ['wild+', { reel: 1 }, '.rainbow'],
    ['bind', {}, '.axis-charms b'],
    ['bellCast', { reel: 0 }, '.axis-charms b'],
    ['gather', { choice: 'shield' }, '.gather-halo.green'],
    ['nudge', { reel: 0, direction: -1 }],
    ['etch', { reel: 1 }, '.frosted'],
    ['eclipse', {}],
    ['ransomStone', { reel: 0 }],
  ]) {
    const j = createJourney({ seed: 7431, autoBless: true })
    const s = (j.battle = createBattle({ seed: 143, enemyId: 'xingxing' }))
    Object.assign(s, {
      phase: 'modify',
      hand: [id, 'gather', 'nudge', 'blood'],
      costs: [cards[id].cost, 1, 1, 0],
      energy: 5,
      discardPile: ['blood'],
      enemyShield: 18,
    })
    if (['bellCast', 'bind'].includes(id)) s.reels[0].locked = true
    const [expected] = combatReducer(s, { type: 'card', index: 0, ...args })
    assert.notEqual(expected, s, id)
    const p = await browser.newPage({
      viewport: { width: 1600, height: 900 },
      offline: !process.env.GAME_URL,
    })
    p.setDefaultTimeout(4000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript((j) => {
      localStorage.setItem('shanhai.tutorial', 'true')
      localStorage.setItem(
        'shanhai.settings',
        JSON.stringify({ quality: 'high', motion: true, veteran: true, speed: 1, mute: true, music: false }),
      )
      localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
    }, j)
    const shot = (name) =>
      p.screenshot({ path: (process.env.SHOTS || '.test/v2-cards') + '/P5-' + name + '.jpg', quality: 92 })
    await p.goto(url)
    await p.locator('.path-resume').click()
    const select = () => p.locator('.grip').first().click()
    await select()
    if (id === 'lock') {
      await p.locator('.axis-aim .axis-preview').first().waitFor()
      assert.equal(await p.locator('.modal.target').count(), 0)
      await shot('点轴预演')
      await p.keyboard.press('Escape')
      await p.locator('.axis-aim').waitFor({ state: 'hidden' })
      await select()
      await p.mouse.click(48, 147)
      await p.locator('.axis-aim').waitFor({ state: 'hidden' })
      await select()
    }
    if (id === 'nudge') await p.locator('.nudge-col button').first().click()
    else if (id === 'gather') await p.locator('.option-row button').nth(1).click()
    else if (args.reel != null) await p.locator('.axis-aim .reel').nth(args.reel).click()
    if (['lock', 'triple', 'graft', 'hibernate', 'wild+'].includes(id)) {
      await p.waitForTimeout(163)
      await shot(cards[id].name)
    }
    await p.locator('.combat.animating').waitFor({ state: 'hidden' })
    if (badge) await p.locator(badge).first().waitFor()
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).battle)
    for (const k of ['hp', 'energy', 'hand', 'spell', 'reels', 'seed', 'enemyShield', 'intent'])
      assert.deepEqual(saved[k], JSON.parse(JSON.stringify(expected[k])), id + ' ' + k)
    console.log(id, 'OK')
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
