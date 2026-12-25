// Capture real views from deterministic temporary saves, without touching the player's profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fight, plan } from './expedition.ts'
import { afterBattle, createJourney, journeyReducer, currentNode } from '../src/engine/journey.ts'
import { combatReducer } from '../src/engine/combatReducer.ts'
import { stories } from '../src/data/journey.ts'
import { bossVerses } from '../src/data/bossRules.ts'
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const out = process.env.SHOTS || '.test/pages-v2'
mkdirSync(out, { recursive: true })
const states = {}
let j = createJourney({ seed: 11 })
for (let n = 0; j.scene !== 'ending' && n < 500; n++) {
  const b = j.battle
  if (j.scene === 'battle') {
    if (bossVerses[b.enemyId] && b.turn === 1 && b.phase === 'initial') states.boss ??= j
    if (b.phase === 'modify') states['act' + j.act] ??= j
    const [battle, events] = combatReducer(b, fight(b))
    states.last = j
    j = afterBattle({ ...j, battle }, events)
  } else {
    const key = j.scene === 'reward' ? j.loot.stage : j.scene
    if (j.scene === 'event' && stories[currentNode(j).story]?.trade) states.market ??= j
    states[key] ??= j
    j = journeyReducer(j, plan(j, 0, true, false))
  }
}
if (!states.market) {
  states.market = structuredClone(states.event ?? states.map)
  states.market.scene = 'event'
  Object.assign(currentNode(states.market), { kind: 'event', story: stories.findIndex((s) => s.trade) })
}
console.log('样本', Object.keys(states))
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
async function open(j) {
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: !process.env.GAME_URL })
  p.setDefaultTimeout(4800)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => {
    if (!r.url().startsWith('data:')) errors.push(r.url())
  })
  await p.addInitScript((j) => {
    localStorage.setItem(
      'shanhai.settings',
      JSON.stringify({ veteran: true, music: false, mute: true, motion: true, speed: 1, quality: 'high' }),
    )
    if (j) {
      localStorage.setItem('shanhai.tutorial', 'true')
      localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      localStorage.setItem('shanhai.active', JSON.stringify(j.mode))
    }
  }, j)
  await p.goto(url)
  if (j) await p.locator('.path-resume').click()
  return p
}
async function shot(p, key, delay = 550) {
  await p.waitForTimeout(delay)
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: out + '/P7-' + key + '.jpg', quality: 91 })
  console.log(key)
}
try {
  const home = await open()
  await shot(home, '标题', 1100)
  await home.locator('.footnotes button').first().click()
  await shot(home, '教学')
  await home.locator('.skip-guide').click()
  await home.locator('.footnotes').getByText('设置', { exact: true }).click()
  await shot(home, '设置与存档')
  await home.getByText('重置本机进度', { exact: true }).click()
  await shot(home, '存档确认')
  await home.keyboard.press('Escape')
  await home.keyboard.press('Escape')
  await home.locator('.footnotes').getByText('战绩', { exact: true }).click()
  await shot(home, '战绩')
  await home.locator('.library-tabs button').nth(1).click()
  await shot(home, '收藏')
  await home.locator('.panel-record .close').click()
  await home.locator('.path-challenge').click()
  await shot(home, '问道')
  await home.close()
  const p = await open(states.act1)
  await shot(p, '南山')
  for (const [selector, key] of [
    ['.root-button', '命星'],
    ['[aria-label=图鉴]', '图鉴'],
    ['.machine', '机匣'],
    ['.guide', '指引'],
    ['.villain', '交战记录'],
    ['[aria-label=牌库]', '牌库'],
  ]) {
    await p.locator(selector).first().click()
    await p.locator('.modal').first().waitFor()
    await shot(p, key, 310)
    if (key === '牌库') {
      const stack = p.locator('.stack .card')
      const total = await stack.count()
      const cost = p.locator('.stack-filters .tabs').first().locator('button').nth(1)
      await cost.click()
      const value = (await cost.innerText()).split(' ')[0]
      assert.ok(await stack.count())
      assert.ok((await stack.locator('.cost').allTextContents()).every((x) => x === value))
      await p.locator('.stack-filters .tabs').first().locator('button').first().click()
      assert.equal(await stack.count(), total)
    }
    await p.keyboard.press('Escape')
  }
  await p.close()
  for (const [id, name] of Object.entries({
    map: '舆图',
    part: '部位奖励',
    card: '符牌奖励',
    market: '鬼市',
    forge: '铸炉',
    altar: '造物坛',
    event: '奇遇',
    blessing: '祝福',
    expand: '扩轴',
    secret: '秘境',
    boss: '首领对峙',
    act2: '西山',
    act3: '北山',
    act4: '大荒',
    last: '终战',
  })) {
    assert.ok(states[id], id)
    const page = await open(states[id])
    if (await page.locator('.opening-leaf').count()) await page.locator('.opening-leaf').click()
    await shot(page, name, id === 'boss' ? 410 : 650)
    if (id === 'last') {
      const collisions = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect()
        return [
          ['.predictions', '.decree'],
          ['.intent', '.shadow'],
          ['.hud-middle', '.relics'],
        ].filter(([a, b]) => {
          const l = rect(a),
            r = rect(b)
          return l.right > r.left && r.right > l.left && l.bottom > r.top && r.bottom > l.top
        })
      })
      assert.deepEqual(collisions, [])
    }
    if (id === 'part') {
      await page.locator('.j-prize').first().click()
      await page.locator('.equip-forecast').first().waitFor()
      await shot(page, '部位置换')
    }
    if (id === 'last') {
      await page.locator('.attack-btn').click()
      await page.locator('.report-png').first().waitFor({ timeout: 15000 })
      await shot(page, '结局')
      const [dl] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('.report-png').first().click(),
      ])
      await dl.saveAs(out + '/P7-战报.png')
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
