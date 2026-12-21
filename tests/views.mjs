// Fresh real-time journeys. No replacement of storage, clock, styles or game settings.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const b = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: process.env.HEADED !== '1',
})
const folder = process.env.SHOTS || '.test/views'
mkdirSync(folder, { recursive: true })
try {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [800, 850],
    [806, 852],
    [390, 844],
  ]) {
    const touch = width === 390
    const p = await b.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 130))
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url().slice(0, 130))
    })
    p.setDefaultTimeout(8000)
    const one = (q) => p.locator(q).first()
    const click = async (q) => (touch ? one(q).tap() : one(q).click())
    const shot = async (name) => {
      await p.waitForTimeout(520)
      await p.screenshot({ path: folder + '/' + name + '-' + width + '.jpg', quality: 88 })
    }
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')))
    await p.goto(url)
    await p.evaluate(() => document.fonts.ready)
    await shot('title')
    if (touch) await click('.rotate-tip')
    await p.locator('.footnotes').getByText('设置', { exact: true }).click()
    await p.locator('.veteran').click()
    await p.keyboard.press('Escape')
    await click('.path-campaign')
    await click('.gear-open')
    await one('.recipe-scan').waitFor()
    assert.match(await one('.recipe-scan').innerText(), /饕餮/)
    await p.getByLabel('方案名').fill('四灵同源')
    await p.getByText('存入', { exact: true }).click()
    await shot('deck')
    await click('.workshop .confirm')
    await click('.begin summary')
    await p.getByLabel('山海之种').fill('11')
    await click('.begin .confirm')
    await click('.j-tablet')
    const first = await saved()
    const boss = '.j-route button[aria-label^="检视第11站"]'
    await click(boss)
    await one('.j-forecast').waitFor()
    assert.match(await one('.j-forecast').innerText(), /刑天|穷奇/)
    assert.deepEqual(await saved(), first)
    await shot('path')
    await click('.j-foot .j-confirm')
    await click('.spin-btn')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('shanhai.v1.run'))?.battle.phase === 'modify',
    )
    const state = await saved()
    assert.equal(state.step, 2)
    await shot('battle')
    if (touch) {
      await click('.quick-look')
      await click('.grip')
      await one('.inspection').waitFor()
      await shot('inspect')
      await p.keyboard.press('Escape')
      await click('.quick-look')
      assert.deepEqual(await saved(), state)
    }
    for (const q of [
      '.spin-btn',
      '.attack-btn',
      '.hand .grip',
      '.reels .reel',
      ...(touch ? ['.quick-look'] : []),
    ]) {
      const boxes = await p
        .locator(q)
        .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()))
      assert.ok(
        boxes.length > 0 &&
          boxes.every(
            (r) =>
              r.width > 0 && r.left >= -2 && r.top >= -2 && r.right <= width + 2 && r.bottom <= height + 2,
          ),
        q + JSON.stringify(boxes),
      )
    }
    if (touch) assert.equal(await one('.quick-look').getAttribute('aria-pressed'), 'false')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem('shanhai.v1.run'))?.battle.log.some((l) => l.includes('伤害')),
    )
    await click('.logo')
    await p.getByText('战绩', { exact: true }).click()
    await click('.almanac summary')
    await shot('journal')
    assert.ok(
      await one('.archive').evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <= el.closest('.panel-record').getBoundingClientRect().bottom,
      ),
    )
    assert.deepEqual(errors, [])
    console.log(width, height, '预设、未来节点、初战、回车、战绩通过，无控制台错误与告警')
    await p.close()
  }
} finally {
  await b.close()
}
