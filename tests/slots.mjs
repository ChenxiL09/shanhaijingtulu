import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

// Use fresh browser storage. Exercise the physical drag and real timers.
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
p.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) errors.push(m.text())
})
p.on('pageerror', (e) => errors.push(e.message))
p.on('requestfailed', (r) => errors.push(r.url().slice(0, 180)))
p.setDefaultTimeout(15000)
const click = (sel, i = 0) => p.locator(sel).nth(i).click()
const read = (key) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
const slot = (id) => read('shanhai.slot.' + id)
const settled = () => p.locator('.animating').waitFor({ state: 'hidden' })
try {
  await p.goto(url)
  await p.locator('.footnotes').getByText('设置', { exact: true }).click()
  await p.locator('.veteran').click()
  await p.keyboard.press('Escape')
  await click('.path-sandbox')
  await p.getByLabel('山海之种').fill('2026')
  await click('.begin .confirm')
  const wheel = p.locator('.spin-btn')
  await wheel.waitFor()
  const { x, y, width: w, height: h } = await wheel.boundingBox()
  const { mouse } = p
  await mouse.move(x + w / 2, y + h / 3)
  await mouse.down()
  await mouse.move(x + w / 2, y + h + 15, { steps: 7 })
  assert.equal(await wheel.evaluate((el) => el.style.getPropertyValue('--pressure')), '1')
  await mouse.up()
  await p.locator('.animating').waitFor()
  await settled()
  const rolled = await slot('sandbox')
  assert.equal(rolled.battle.spinsLeft, 2)
  assert.equal(rolled.battle.phase, 'modify')
  await p.getByRole('button', { name: '图鉴', exact: true }).click()
  const scan = p.locator('.cx-book .recipe-scan')
  assert.match(await scan.innerText(), /本盘可直出.*饕餮/)
  assert.match(await scan.innerText(), /差一件/)
  await click('.cx-nav button', 5)
  assert.equal(await p.locator('.cx-scrolls article').count(), 2)
  await p.keyboard.press('Escape')
  assert.deepEqual(await slot('sandbox'), rolled)
  for (const [index, target] of [
    [1, 1],
    [2, 0],
  ]) {
    await click('.hand button', index)
    await click('.option-row button, .axis-aim .reels .reel', target)
    await settled()
  }
  assert.equal(await p.locator('.combat button:focus').count(), 0)
  await p.keyboard.press('Enter')
  await p.locator('.j-prize').first().waitFor()
  const first = await slot('sandbox')
  assert.equal(first.lastStrike.formation, '饕餮')
  assert.equal(first.lastStrike.damage, 173)
  assert.equal(first.battle.spirits.taotie.uses, 0)
  await click('.logo')
  await p.getByText('战绩', { exact: true }).click()
  await click('.keepers button', 1)
  await p.locator('.mountain-soul.taotie').waitFor()
  const slots = { sandbox: first }
  for (const id of ['campaign', 'tower', 'daily', 'challenge']) {
    await click('.path-' + id)
    if (id === 'challenge') await click('.trial-path .confirm')
    else {
      if (id === 'campaign') await click('.begin summary')
      if (id === 'daily') assert.equal(await p.getByLabel('山海之种').isDisabled(), true)
      else await p.getByLabel('山海之种').fill('320')
      await click('.begin .confirm')
    }
    await p.locator('.logo').waitFor()
    await click('.logo')
    slots[id] = await slot(id)
    assert.equal(slots[id].mode, id === 'daily' ? 'campaign' : id)
  }
  await p.reload()
  await p.locator('.mountain-soul.taotie').waitFor()
  await click('.path-resume')
  await p.locator('.combat').waitFor()
  await click('.logo')
  for (const [id, expected] of Object.entries(slots)) {
    await click('.path-' + id)
    await click(id === 'challenge' ? '.return-trial' : '.resume-here')
    await p.locator('.logo').waitFor()
    await p.waitForFunction((id) => JSON.parse(localStorage.getItem('shanhai.active')) === id, id)
    assert.deepEqual(await read('shanhai.v1.run'), expected)
    await click('.logo')
  }
  assert.deepEqual(errors, [])
  console.log('拖动只转一次，真灵晋升、守卷切换、刷新后五模式独立续局正常')
} finally {
  await browser.close()
}
