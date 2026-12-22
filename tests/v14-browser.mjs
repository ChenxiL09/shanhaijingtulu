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
async function verify(p, j) {
  const expected = j.battle.hand.map((id, i) => ({
    effect: cards[id].description,
    cost: String(cardCost(j.battle, i)),
    name: cards[id].name.replace('＋', '+'),
  }))
  const result = await p.evaluate(() => {
    const $ = (s) => document.querySelector(s)
    const rect = (n) => n.getBoundingClientRect()
    const wheel = rect($('.reels')),
      screen = rect($('.game')),
      stage = rect($('.arena')),
      port = document.documentElement.classList.contains('sideways')
    const within = (a, b) =>
      a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1
    const overlaps = (a, b) =>
      Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.5 &&
      Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.5
    const issues = []
    const line = (b) => (port ? b.top + b.bottom : b.left + b.right)
    if (Math.abs(line(wheel) - line(screen)) > 1 || overlaps(stage, wheel)) issues.push('轮窗偏离中线')
    if ($('.target') && overlaps(rect($('.target')), wheel)) issues.push('选目标时轮窗被挡')
    const hand = Array.from(document.querySelectorAll('.hand .card'))
    if (port && $('.rotate-tip')) {
      const tip = rect($('.rotate-tip'))
      if (overlaps(tip, wheel) || hand.some((c) => overlaps(tip, rect(c)))) issues.push('竖屏提示遮挡操作区')
    }
    const inspect = hand.map((n, i) => {
      const box = rect(n),
        name = n.querySelector('.card-title'),
        effect = n.querySelector('.card-info'),
        cost = n.querySelector('.cost')
      if (
        !within(box, screen) ||
        (port ? box.right > wheel.left : box.top < wheel.bottom) ||
        hand.slice(i + 1).some((v) => overlaps(box, rect(v)))
      )
        issues.push('手牌重叠 ' + i)
      if (
        n.scrollHeight > n.clientHeight + 2 ||
        name.scrollWidth > name.clientWidth + 1 ||
        !within(rect(effect), box) ||
        (overlaps(rect(name), rect(effect)) && port)
      )
        issues.push('说明溢出 ' + i + ' ' + effect.textContent)
      const range = document.createRange()
      for (const t of [name, effect, cost]) {
        range.selectNodeContents(t)
        if (!within(range.getBoundingClientRect(), box) || getComputedStyle(t).visibility !== 'visible')
          issues.push('文字越界 ' + t.textContent)
      }
      return { name: name.textContent, effect: effect.textContent, cost: cost.textContent }
    })
    return { issues, inspect }
  })
  assert.deepEqual(result.issues, [])
  assert.deepEqual(result.inspect, expected)
}
async function pull(p, cancel) {
  const b = await p.locator('.spin-btn').boundingBox(),
    x = b.x + b.width * 0.74,
    y = b.y + b.height * 0.21
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x, y + b.height * 0.6, { steps: 6 })
  if (cancel) await p.mouse.move(x, y, { steps: 4 })
  await p.mouse.up()
}
async function settled(p, j) {
  await p.locator('.animating').waitFor({ state: 'hidden' })
  await p.waitForTimeout(180)
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).battle)
  for (const k of ['spinsLeft', 'energy', 'hand', 'seed', 'reels'])
    assert.deepEqual(s[k], JSON.parse(JSON.stringify(j.battle[k])), k)
}
try {
  const j = sample()
  const p = await open(j, 'desk')
  await verify(p, j)
  await pull(p, true)
  await settled(p, j)
  await pull(p, false)
  await p.locator('.rolling .peep.turning').first().waitFor()
  await settled(p, apply(j, spin))
  await p.locator('.reel').nth(2).click()
  await settled(p, apply(j, lock))
  await p.locator('.spin-btn').click()
  await settled(p, apply(j, spin))
  await p.locator('.grip').nth(2).click()
  await p.locator('.target').waitFor()
  await p.mouse.move(0, 0)
  await p.waitForTimeout(250)
  await verify(p, j)
  await shot(p, '拨云预演')
  await p.locator('.nudge-col button').first().click()
  await settled(p, apply(j, { type: 'card', index: 2, reel: 0, direction: -1 }))
  assert.equal(await p.locator('.meter.hit strong').innerText(), '104')
  await verify(p, j)
  await p.close()
  console.log('取消拖动、拉杆单转、锁尾、重转、拨云与真实结算一致')
  for (const screen of ['desk', 'wide', 'portrait']) {
    const j = apply(sample(170509), spin, lock)
    const p = await open(j, screen)
    assert.equal(await p.locator('.neighbour').count(), 6)
    await verify(p, j)
    if (screen !== 'portrait') await shot(p, screen === 'desk' ? '造化轮' : '手机横屏')
    await p.close()
  }
  const big = apply(sample(2026, true), spin, lock)
  Object.assign(big.battle, {
    hand: ['gather', 'nudge+', 'lock', 'pick', 'bind'],
    costs: [1, 1, 0, 2, 1],
    energy: 6,
  })
  for (const screen of ['desk', 'wide', 'small']) {
    const p = await open(big, screen)
    assert.equal(await p.locator('.reel').count(), 5)
    await verify(p, big)
    if (screen === 'desk') await shot(p, '北山五轴')
    await p.locator('.grip').nth(1).click()
    await p.locator('.target').waitFor()
    assert.equal(await p.locator('.nudge-col button').count(), 20)
    await verify(p, big)
    await p.close()
  }
  console.log('三轴、五轴、20 个落点预览、横竖屏通过')
  if (!process.argv.includes('--smoke')) {
    const fourth = sample(2026, true)
    fourth.battle.reels.pop()
    fourth.act = 2
    apply(fourth, spin)
    const ids = Object.keys(cards)
    const longest = ids
      .toSorted((a, b) => cards[b].description.length - cards[a].description.length)
      .slice(0, 6)
    Object.assign(fourth.battle, { hand: longest, costs: longest.map((id) => cards[id].cost) })
    const p4 = await open(fourth, 'small')
    assert.equal(await p4.locator('.reel').count(), 4)
    await verify(p4, fourth)
    await p4.close()
    console.log('四轴与最长的六张牌通过')
    for (let i = 0; i < ids.length; i += 12) {
      const hand = ids.slice(i, i + 12)
      const j = apply(sample(143), spin)
      Object.assign(j.battle, { hand, costs: hand.map((id) => cards[id].cost) })
      const p = await open(j, 'small')
      await verify(p, j)
      await p.setViewportSize(widths.wide)
      await p.waitForTimeout(120)
      await verify(p, j)
      await p.close()
    }
    console.log('完整费用、牌名、效果和边界通过', ids.length)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
