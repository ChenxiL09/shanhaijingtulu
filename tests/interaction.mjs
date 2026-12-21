// Real timers, two isolated Chrome contexts. The only storage writes below
// recreate a v0.3 save to exercise migration before exporting it to mobile.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const errors = []
async function open(options) {
  const p = await browser.newPage(options)
  p.setDefaultTimeout(12000)
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => errors.push(r.url().slice(0, 180)))
  await p.goto(url)
  if (!options.isMobile) {
    await p.locator('.footnotes').getByText('设置', { exact: true }).click()
    await p.locator('.veteran').click()
    await p.keyboard.press('Escape')
  }
  return p
}
const read = (p, key = 'shanhai.v1.run') => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
const legacy = 'shanhai.v4.legacy'
const slot = 'shanhai.slot.campaign'
try {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  const at = (css, i = 0) => p.locator(css).nth(i)
  const click = (css, i) => at(css, i).click()
  const step = (i) => at('.step-' + i + ' .lesson-note').waitFor()
  await click('.invite button')
  await step(0)
  await click('.wheel-bed')
  await step(1)
  await click('.lesson-note button')
  await step(2)
  await click('.reel', 2)
  await step(3)
  await click('.spin-btn')
  await step(4)
  await click('.hand .grip', 2)
  await click('.nudge-col button')
  await step(5)
  assert.equal(await at('.meter.hit strong').innerText(), '104')
  await click('.attack-btn')
  await step(6)
  await click('.lesson-note button')
  assert.equal(await read(p), null)
  await click('.path-campaign')
  await click('.gear-open')
  assert.match(await at('.recipe-scan').innerText(), /饕餮/)
  await p.getByLabel('方案名').fill('青铜破甲')
  await p.getByText('存入', { exact: true }).click()
  await click('.schemes button', 1)
  await click('.schemes button', 0)
  assert.equal(await p.getByLabel('方案名').inputValue(), '青铜破甲')
  await p.keyboard.press('Escape')
  await at('.begin .confirm').waitFor()
  assert.equal(await at('.workshop').count(), 0)
  await click('.begin summary')
  await p.getByLabel('山海之种').fill('2')
  await click('.begin .confirm')
  await click('.j-tablet', 2)
  await click('.j-foot .j-confirm')
  await at('.wheel-bed').waitFor()
  await click('.logo')
  await click('.path-campaign')
  await click('.begin .confirm')
  await at('.confirm-replace').waitFor()
  await p.keyboard.press('Escape')
  await click('.resume-here')
  await click('.five')
  await p.keyboard.press('Escape')
  assert.equal(await at('.diagram').isVisible(), false)
  assert.equal(await at('.veil').count(), 0)
  await p.mouse.move(15, 15)
  await p.keyboard.press('Escape')
  await at('.preferences').waitFor()
  await p.getByText('重置本机进度', { exact: true }).click()
  await p.keyboard.press('Escape')
  await at('.preferences').waitFor()
  assert.equal(await at('.confirm-replace').count(), 0)
  await p.keyboard.press('Escape')
  assert.equal(await at('.veil').count(), 0)
  await p.setViewportSize({ width: 806, height: 852 })
  const bounds = await at('.game').boundingBox()
  assert.ok(Math.abs(bounds.y - 199.3125) < 1 && bounds.width > 805 && bounds.height < 454)
  await click('.logo')
  // An old campaign stored its progress inline in both copies of the run.
  await p.evaluate(
    ({ slot, legacy }) => {
      const j = JSON.parse(localStorage.getItem(slot))
      const l = JSON.parse(localStorage.getItem(legacy))
      j.legacy = { ...l, wins: 17, bosses: 3 }
      delete j.marks
      delete j.seenEventIds
      localStorage.setItem(slot, JSON.stringify(j))
      localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      localStorage.removeItem(legacy)
    },
    { slot, legacy },
  )
  await p.reload()
  await at('.path-resume').waitFor()
  assert.equal((await read(p, legacy)).wins, 17)
  assert.equal((await read(p, slot)).legacy, undefined)
  const original = await read(p)
  await p.getByText('设置', { exact: true }).click()
  const [download] = await Promise.all([p.waitForEvent('download'), p.getByText('导出存档 JSON').click()])
  const bytes = await readFile(await download.path())
  const mobile = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const point = (css) => mobile.locator(css).first()
  await point('.rotate-tip').tap()
  await mobile.getByText('设置', { exact: true }).tap()
  const load = (buffer) =>
    point('#import-save').setInputFiles({ name: '山海.json', mimeType: 'application/json', buffer })
  const bad = JSON.parse(bytes)
  bad.data[slot].battle.reels[0].currentIndex = 120
  await load(Buffer.from(JSON.stringify(bad)))
  await mobile.getByText(/存档格式有误/).waitFor()
  assert.equal(await read(mobile), null)
  mobile.once('dialog', (d) => d.accept())
  await load(bytes)
  await point('.path-resume').tap()
  assert.equal((await read(mobile, 'shanhai.v6.schemes')).bronze[0].name, '青铜破甲')
  await point('.reel').waitFor()
  assert.deepEqual(await read(mobile), original)
  assert.equal((await read(mobile, legacy)).wins, 17)
  await point('.quick-look').tap()
  for (const css of ['.reel', '.grip', '.villain']) {
    await point(css).tap()
    await point('.inspection').waitFor()
    await mobile.keyboard.press('Escape')
    assert.equal(await point('.veil').count(), 0)
    assert.deepEqual(await read(mobile), original)
  }
  await point('.quick-look').tap()
  const cdp = await mobile.context().newCDPSession(mobile)
  async function pull(css, hold = false) {
    const { x, y, width, height } = await point(css).boundingBox()
    const start = { x: x + width / 2, y: y + height / 2 }
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await send('touchStart', [start])
    if (hold) await mobile.waitForTimeout(600)
    else for (let i = 1; i <= 8; i++) await send('touchMove', [{ ...start, x: start.x - 10 * i }])
    await send('touchEnd', [])
    if (hold) {
      await point('.inspection button').tap()
      assert.deepEqual(await read(mobile), original)
    }
  }
  await pull('.reel', true)
  await pull('.grip', true)
  await pull('.villain', true)
  await pull('.reel')
  await point('.animating').waitFor()
  await point('.animating').waitFor({ state: 'hidden' })
  const after = await read(mobile)
  assert.equal(after.battle.spinsLeft, original.battle.spinsLeft - 1)
  assert.equal(after.battle.phase, 'modify')
  await point('.check-hp small').tap()
  await point('.ledger-cost').waitFor()
  assert.deepEqual(await read(mobile), after)
  await p.evaluate(() => localStorage.setItem('unrelated.game', '123'))
  await p.getByText('重置本机进度', { exact: true }).click()
  await p.getByText('确认清空', { exact: true }).click()
  await at('.invite').waitFor()
  assert.equal(await read(p), null)
  assert.equal(await read(p, 'shanhai.v6.schemes'), null)
  assert.equal(await read(p, 'unrelated.game'), 123)
  assert.deepEqual(errors, [])
  console.log('五步教学、整备返回、确认覆盖、分屏、旧档迁移、JSON 跨设备恢复、长按、触屏拖动与气运明细均通过')
} finally {
  await browser.close()
}
