// Exercise the actual battle. All slots and saves live in temporary browser contexts.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { cards } from '../src/data/index.ts'
import { createBattle, combatReducer, startReel, cardCost } from '../src/engine/combatReducer.ts'
import { createJourney } from '../src/engine/journey.ts'

const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const dir = process.env.SHOTS || '.test/v14'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const errors = []
const widths = {
  desk: { width: 1600, height: 900 },
  wide: { width: 844, height: 390 },
  small: { width: 667, height: 375 },
  portrait: { width: 390, height: 844 },
}
function sample(seed = 143, five = false) {
  const j = createJourney({ seed: 7431, autoBless: true })
  j.battle = createBattle(
    five
      ? {
          seed,
          campaign: true,
          enemyId: 'zhuyin',
          path: 'water',
          relics: ['xuanyuan', 'taiji', 'scroll', 'die'],
          reels: [
            startReel('head', ['tiger', 'face', 'deer']),
            startReel('body', ['sheep', 'dragon', 'horse']),
            startReel('tail', ['fish', 'claw', 'phoenix']),
            startReel('wing', ['wings', 'axe', 'swift']),
            startReel('aura', ['night', 'meteor', 'thunder']),
          ],
        }
      : { seed, enemyId: 'xingxing' },
  )
  if (five) j.act = 3
  else {
    j.battle.enemyHp = j.battle.enemyMaxHp = 100
    j.battle.intent.attack = 36
  }
  return j
}
function apply(j, ...actions) {
  for (const action of actions) [j.battle] = combatReducer(j.battle, action)
  return j
}
const spin = { type: 'spin' },
  lock = { type: 'lock', reel: 2 }
async function open(j, screen) {
  const mobile = screen !== 'desk'
  const p = await browser.newPage({
    viewport: widths[screen],
    deviceScaleFactor: mobile ? 2 : 1,
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.addInitScript((j) => {
    localStorage.setItem('shanhai.tutorial', 'true')
    localStorage.setItem(
      'shanhai.settings',
      JSON.stringify({ veteran: true, speed: 1, music: false, mute: true, motion: true }),
    )
    localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
    localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
  }, j)
  await p.goto(url)
  await p.locator('.path-resume').click()
  await p.locator('.reel').first().waitFor()
  await p.mouse.move(0, 0)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(350)
  return p
}
async function shot(p, name) {
  await p.screenshot({ path: dir + '/' + name + '.png' })
}

try {
  const j = apply(sample(2026, true), spin, lock)
  const hand = Object.keys(cards).slice(0, 12)
  Object.assign(j.battle, {
    hand,
    costs: hand.map((id) => cards[id].cost),
    energy: 11,
    relics: ['xuanyuan', 'taiji', 'scroll', 'die', 'gears', 'mill', 'hub', 'cauldron'],
  })
  for (const screen of ['desk', 'wide', 'portrait']) {
    const p = await open(j, screen)
    assert.equal(await p.locator('header [data-relic]').count(), 5)
    assert.equal(await p.locator('[aria-label="其余法宝"]').textContent(), '+3')
    const issues = await p.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const issues = []
      const test = (a, b) => {
        const u = rect(a),
          v = rect(b)
        if (u.left < v.right && v.left < u.right && u.top < v.bottom && v.top < u.bottom)
          issues.push(a + ' ' + b)
      }
      test('.resources', '.reels')
      test('.mana strong', '.reel')
      test('.reels', '.spin-btn')
      test('.hand', '.attack-btn')
      test('.hud-middle', '.relics')
      test('.virtues', '.receipt')
      test('.virtues', '.villain')
      if (new Set(Array.from(document.querySelectorAll('.grip'), (e) => e.offsetTop)).size !== 1)
        issues.push('手牌换行')
      for (const b of document.querySelectorAll('button')) {
        if (b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44))
          issues.push([b.className, b.offsetWidth, b.offsetHeight])
      }
      return issues
    })
    assert.deepEqual(issues, [], screen)
    if (screen !== 'portrait') await shot(p, screen === 'desk' ? '五轴十二牌' : '横屏十二牌')
    if (screen === 'wide') {
      const cdp = await p.context().newCDPSession(p)
      for (const [index, id] of hand.entries()) {
        const b = await p.locator('.grip').nth(index).boundingBox()
        const touchPoints = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
        await p.locator('.inspect-card').waitFor({ timeout: 1300 })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        assert.ok((await p.locator('.inspect-card p').innerText()).includes(cards[id].description))
        assert.ok(await p.locator('.inspect-card img').evaluate((e) => e.complete && e.naturalWidth > 0))
        if (index === 0) await shot(p, '长按详情')
        await p.keyboard.press('Escape')
        await p.locator('.inspection').waitFor({ state: 'hidden' })
      }
    }
    await p.close()
    console.log(screen, '五轴、八法宝、十二张牌、按钮热区及侧栏通过')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
