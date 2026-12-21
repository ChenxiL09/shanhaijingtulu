// Chrome with fresh, isolated profiles. Seeded saves jump to rare moments.
// All decisions, hover states and file downloads go through the actual UI.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { createJourney, rareGift } from '../src/engine/journey.ts'
import { createBattle, startReel, preview } from '../src/engine/combatReducer.ts'
import { gates } from '../src/engine/tower.ts'
import { cards, parts, enchants } from '../src/data/index.ts'
import { evolutionGoal } from '../src/engine/progression.ts'
import { dailyFor } from '../src/engine/daily.ts'
const offline = process.argv.includes('portable')
const url = offline
  ? pathToFileURL(resolve('builds/山海造化轮.html')).href
  : process.env.GAME_URL || 'http://127.0.0.1:5198/'
const out = process.env.SHOTS || '.test/v12'
await mkdir(out, { recursive: true })
const errors = []
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const journal = { seals: [], stars: {}, slain: [], tower: 0, clears: 0, best: 27401, daily: 0 }
const board = (id = 'zhuyin', axes = 5) => {
  const j = createJourney({ seed: 7431, autoBless: true })
  j.act = axes - 2
  j.battle = createBattle({
    enemyId: id,
    seed: 2026,
    campaign: true,
    path: 'water',
    relics: ['xuanyuan', 'taiji', 'scroll', 'die'],
    reels: [
      startReel('head', ['tiger', 'face', 'deer']),
      startReel('body', ['sheep', 'dragon', 'horse']),
      startReel('tail', ['fish', 'claw', 'phoenix']),
      startReel('wing', ['wings', 'axe', 'swift']),
      startReel('aura', ['night', 'meteor', 'thunder']),
    ].slice(0, axes),
  })
  const s = j.battle
  s.phase = 'modify'
  s.hand = ['gather', 'nudge+', 'lock', 'pick', 'bind']
  s.costs = [1, 1, 0, 2, 1]
  s.energy = 6
  const [h, d] = s.reels
  h.slots[0].enchant = 'taichu_ink'
  h.slots[0].extraEnchant = 'crimson_gold'
  d.slots[0].permMultBonus = 0.5
  for (const r of s.reels) {
    const t = r.slots[0]
    const ev = parts[t.partId].evolutions?.[0]
    if (ev) t.evolutionProgress[ev.targetPartId] = evolutionGoal(s, ev) - 1
  }
  return j
}
let p
const L = (sel, i = 0) => p.locator(sel).nth(i)
const click = (sel, i = 0) => L(sel, i).click()
const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')))
const delay = (ms) => p.waitForTimeout(ms)
const settled = async () => {
  await p.locator('.animating').waitFor({ state: 'hidden' })
  await delay(80)
}
async function shot(name, ms = 0) {
  await delay(ms)
  await p.screenshot({ path: out + '/' + name + '.jpg', quality: 91 })
  console.log(name)
}
async function fresh(j, width = 1440, height = 900, archive = {}, touch = false) {
  if (p) await p.close()
  p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    acceptDownloads: true,
  })
  p.setDefaultTimeout(8500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text().slice(0, 320))
  })
  p.on('requestfailed', (r) => {
    if (!r.failure()?.errorText?.includes('ABORTED')) errors.push(r.url().slice(0, 180))
  })
  await p.addInitScript(
    ({ j, record }) => {
      localStorage.setItem('shanhai.tutorial', 'true')
      localStorage.setItem(
        'shanhai.settings',
        JSON.stringify({ veteran: true, mute: false, music: true, speed: 1, motion: true }),
      )
      localStorage.setItem('shanhai.v2.journal', JSON.stringify(record))
      if (j) {
        localStorage.setItem('shanhai.active', JSON.stringify(j.daily ? 'daily' : j.mode))
        localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      }
    },
    { j, record: { ...journal, ...archive } },
  )
  await p.goto(url)
  await L('.title-menu').waitFor()
  await p.evaluate(() => document.fonts.ready)
  if (j) {
    await click('.path-resume')
    await L('header .logo').waitFor()
    await p.mouse.move(0, 0)
  }
}
// Capture the renderer's current frame without Playwright's font/layout waits.
async function frame(name, selector, ms) {
  const cdp = await p.context().newCDPSession(p)
  // Use the actual CSS animation clock without pausing or seeking it. The
  // normal locator backoff can skip most of an 800 ms transition.
  const time = await p.waitForFunction(
    ([selector, ms]) => {
      const t = document.querySelector(selector)?.closest('.drama')?.getAnimations()[0]?.currentTime
      return t >= ms && t
    },
    [selector, ms],
  )
  console.log(name, Math.round(await time.jsonValue()), 'ms')
  const result = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 91 })
  await writeFile(out + '/' + name + '.jpg', Buffer.from(result.data, 'base64'))
  await cdp.detach()
}
async function ending() {
  const j = board('xingtian', 3)
  const b = j.battle
  delete j.legacy
  delete j.points
  j.mode = 'sandbox'
  j.map = createJourney({ mode: 'sandbox', seed: 7431 }).map
  j.step = 3
  j.wins = 2
  b.reels = [startReel('head', ['face']), startReel('body', ['sheep']), startReel('tail', ['claw'])]
  b.relics = ['xuanyuan', 'scroll']
  b.spell.attack = 150
  b.campaign = false
  b.path = null
  b.enemyHp = 310
  b.stage = 2
  j.scroll = { turns: 5, unlocks: ['nudge', 'relic:scroll', 'relic:xuanyuan', 'tiger', 'pick'], volumes: [] }
  assert.ok(preview(b).hpDamage >= b.enemyHp)
  await fresh(j)
  await click('.attack-btn')
  await L('.relic-chime').waitFor()
  await shot('逐拍共鸣')
  await L('.drama.fall').waitFor()
  await shot('干戚落地', 120)
  await L('.report-png').waitFor()
  await p.mouse.move(0, 0)
  await shot('三战告捷', 1570)
  assert.match(await L('.chronicle-ink').innerText(), /下一程可入「山海游历」/)
  assert.match(await L('.chronicle-finds').innerText(), /饕餮/)
  await click('.chronicle-find-index')
  await L('.chronicle-catalog')
    .getByText(/真灵 1/)
    .click()
  assert.equal(await p.locator('.chronicle-index-list .chronicle-find').count(), 1)
  await p.keyboard.press('Escape')
  const [download] = await Promise.all([p.waitForEvent('download'), click('.report-png')])
  const path = out + '/战报示例.png'
  await download.saveAs(path)
  const { width, height, format } = await sharp(path).metadata()
  assert.deepEqual([width, height, format], [1080, 1620, 'png'])
  console.log('下载', download.suggestedFilename(), width, height)
  b.reels = [startReel('head', ['tiger']), startReel('body', ['sheep']), startReel('tail', ['fish'])]
  b.spell.attack = 450
  b.customSpecies['tiger|sheep|fish'] = {
    name: '云渚',
    signatureHash: 'tiger|sheep|fish',
    partIds: ['tiger', 'sheep', 'fish'],
    bonusTalentId: 'armor',
    maxDamageDealt: 4260,
    strikeCount: 3,
    isPromoted: true,
  }
  assert.ok(preview(b).hpDamage >= b.enemyHp)
  await fresh(j)
  await click('.attack-btn')
  await L('.report-png').waitFor()
  assert.equal(await L('.chronicle-beast h2').innerText(), '云渚')
  const [custom] = await Promise.all([p.waitForEvent('download'), click('.report-png')])
  assert.match(custom.suggestedFilename(), /云渚-7431/)
  const dest = out + '/自创真灵.png'
  await custom.saveAs(dest)
  const meta = await sharp(dest).metadata()
  assert.deepEqual([meta.width, meta.height, meta.format], [1080, 1620, 'png'])
  console.log('下载', custom.suggestedFilename(), meta.width, meta.height)
}
async function desktop() {
  await fresh(null, 1440, 900, {
    guardian: 'taotie',
    seals: ['taotie'],
    stars: { 1: 3, 2: 1, 3: 1, 4: 1, 5: 2 },
  })
  await shot('标题与守卷饕餮', 1050)
  await click('.path-challenge')
  await click('.bookmarks button', 6)
  assert.equal(await L('.training-open').innerText(), '十灵特训·已开放')
  await click('.task-nodes button', 5)
  assert.ok(await L('.trial-path .confirm').isEnabled())
  await shot('十灵特训', 360)
  await click('.trial-path .confirm')
  await click('.spin-btn')
  await settled()
  assert.equal((await save()).level, 36)
  await click('.logo')
  await click('.path-campaign')
  await click('.begin .confirm')
  await L('.opening-leaf').waitFor()
  await shot('首卷定场', 390)
  await click('.opening-leaf')
  const j = board('luwu')
  j.battle.deck = Object.keys(cards)
  await fresh(j)
  await L('[data-relic=xuanyuan]').hover()
  await L('.relics .tip').waitFor()
  assert.match(await L('.relics .tip').innerText(), /轩辕定图/)
  assert.ok(await L('.resonance path').getAttribute('d'))
  await shot('法宝连线', 620)
  await p.mouse.move(0, 0)
  await click('.hand .grip')
  await click('.option-row button', 1)
  await settled()
  assert.ok((await save()).battle.spell.shield > 0)
  await shot('回溯前', 160)
  await click('.rewind')
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).battle.undoUsed)
  assert.deepEqual((await save()).battle.hand, j.battle.hand)
  await click('.grip', 3)
  await shot('偷天换日', 320)
  const numbers = (await L('.option-row button', 1).locator('p').innerText()).match(/\d+/g).map(Number)
  await click('.option-row button', 1)
  await settled()
  const result = preview((await save()).battle)
  assert.deepEqual(numbers, [result.damage, result.shield, result.clash.hpAfter])
  assert.equal(Number(await L('.meter.hit strong').innerText()), numbers[0])
  assert.equal(Number(await L('.meter.guard strong').innerText()), numbers[1])
  console.log('偷天换日预演与落牌', numbers)
  await p.getByText('牌库', { exact: true }).click()
  await L('.stack .card').waitFor()
  await delay(330)
  const n = Object.keys(cards).length
  assert.equal(await p.locator('.stack .card-image.engraved').count(), n)
  const variants = await p
    .locator('.stack .engraved')
    .evaluateAll((nodes) => nodes.map((node) => node.style.backgroundImage))
  assert.equal(new Set(variants).size, Object.values(cards).filter((card) => !card.upgraded).length)
  assert.ok(variants.every((x) => x.includes('data:image/svg+xml')))
  const overflows = await p
    .locator('.stack .card-title, .stack .card-info')
    .evaluateAll((nodes) =>
      nodes
        .filter((el) => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 1)
        .map((el) => [el.innerText, el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]),
    )
  assert.deepEqual(overflows, [])
  await shot('天命牌库')
  // Composite unmodified card crops to inspect all faces at their actual UI size.
  const ranks = []
  for (const [i, id] of Object.keys(cards).entries())
    if (!cards[id].upgraded) {
      const item = L('.stack .card', i)
      await item.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const { x, y, width, height } = await item.boundingBox()
      const input = await p.screenshot({
        clip: { x: x - 8, y: y - 9, width: width + 10, height: height + 11 },
      })
      ranks.push({ input, left: (ranks.length % 8) * 169 + 4, top: Math.floor(ranks.length / 8) * 218 + 5 })
    }
  await sharp({
    create: { width: 1352, height: 218 * Math.ceil(ranks.length / 8), channels: 3, background: '#161412' },
  })
    .composite(ranks)
    .jpeg({ quality: 93 })
    .toFile(out + '/木刻符牌.jpg')
  // The actual entry, before any roll.
  const x = board('xingtian', 3)
  x.battle.phase = 'initial'
  x.battle.hand[0] = 'repair'
  x.battle.costs[0] = 0
  await fresh(x)
  await frame('刑天断首', '.sever', 123)
  assert.equal(await L('.axe-cracks').evaluate((el) => getComputedStyle(el).outlineStyle), 'none')
  await delay(650)
  await click('.grip')
  await settled()
  assert.equal((await save()).battle.reels[0].brokenTurns, 0)
  assert.equal((await save()).battle.phase, 'initial')
  await click('.spin-btn')
  await settled()
  const z = board()
  await fresh(z)
  await click('.spin-btn')
  await frame('烛阴白昼', '.eyes.dawn', 243)
  await settled()
  await click('.spin-btn')
  await frame('烛阴永夜', '.eyes.dusk', 382)
  await settled()
  const c = board('chaos')
  c.battle.spell.attack = 560
  c.battle.enemyHp = 6200
  c.act = 4
  await fresh(c)
  await click('.attack-btn')
  await frame('混沌开镜', '.copper-mirror', 123)
  await frame('铜镜碎裂', '.copper-mirror', 382)
  await settled()
  assert.equal((await save()).battle.stage, 2)
  await L('.shadow').waitFor()
  await shot('暗影造化轮', 430)
  const loss = board('zheng', 3)
  const s = loss.battle
  s.hp = 1
  s.enemyHp = s.enemyMaxHp = 100000
  s.intent.attack = 9999
  s.reels = ['head', 'body', 'tail'].map((t) => startReel(t, ['rock']))
  assert.ok(preview(s).clash.lethal)
  await fresh(loss)
  await p.keyboard.press('Enter')
  await L('.toast').waitFor()
  assert.match(await L('.toast').innerText(), /此击将耗尽气运/)
  assert.equal((await save()).battle.hp, 1)
  await shot('致命确认', 250)
  await click('.attack-btn')
  await L('.chronicle').waitFor()
  assert.equal((await save()).battle.phase, 'lost')
}
async function laptop() {
  const j = board('zhujian')
  j.battle.phase = 'initial'
  await fresh(j, 1280, 800)
  await shot('五轴首转前', 570)
  await p.keyboard.press('Space')
  await settled()
  await shot('五轴实战', 410)
  for (const width of [1280, 1024, 1440]) {
    await p.setViewportSize({ width, height: width === 1440 ? 900 : 800 })
    await delay(160)
    const metrics = await p.evaluate(() => {
      const el = (s) => document.querySelector(s)
      const box = (s) => el(s).getBoundingClientRect()
      const lock = '.count5 .reel:last-child .lock-row'
      const range = document.createRange()
      range.selectNodeContents(el(lock))
      return {
        label: el(lock).textContent,
        clip: box('.game').right - range.getBoundingClientRect().right,
        end: box(lock).right - range.getBoundingClientRect().right,
        inside: box('.wheel-bed').right - box('.reels .reel:last-child').right,
        line: el(lock).scrollWidth - el(lock).clientWidth,
        space: box('.arena').top - box('.laws').bottom,
      }
    })
    console.log(width, metrics)
    assert.match(metrics.label, /锁定减反伤/)
    assert.ok(
      metrics.clip > 0 &&
        metrics.end >= -1 &&
        metrics.inside >= -1 &&
        metrics.line <= 1 &&
        metrics.space >= -1,
    )
  }
  j.battle.phase = 'modify'
  await fresh(j, 1280, 800)
  await shot('双印与角标', 500)
  await click('.reel', 0)
  await p.mouse.move(0, 0)
  await shot('锁魂铜钉', 475)
  await click('.laws')
  await shot('游历法则', 500)
}
async function narrow() {
  const j = board('taotie', 4)
  await fresh(j, 800, 850)
  const box = await L('.game').boundingBox()
  assert.ok(box.width > box.height && box.width <= 801)
  await click('.spin-btn')
  await settled()
  await click('.topbar [aria-label="设置"]')
  await L('.panel-settings').waitFor()
  await shot('窄屏设置', 440)
  await L('.panel-settings button[aria-pressed]').click()
  await p.keyboard.press('Escape')
  assert.equal(await L('.quick-look').getAttribute('aria-pressed'), 'true')
  await click('.reel')
  await L('.inspection').waitFor()
  await shot('窄屏鉴物', 240)
  await p.keyboard.press('Escape')
  await click('.logo')
  await click('.path-sandbox')
  await shot('窄屏试炼开局', 470)
  await fresh(board(), 390, 844, {}, true)
  assert.ok(await L('.rotate-tip').isVisible())
  assert.ok(await L('.quick-look').isVisible())
  await shot('手机竖屏', 600)
  await L('.rotate-tip').tap()
  await L('.quick-look').tap()
  await L('.reel').tap()
  await L('.inspection').waitFor()
  await shot('手机鉴物', 510)
  await L('.inspection button').tap()
  await L('.quick-look').tap()
  const cdp = await p.context().newCDPSession(p)
  const { x, y, width, height } = await L('.grip').boundingBox()
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
  })
  await delay(530)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await L('.inspection').waitFor()
  await L('.inspection button').tap()
  await L('.spin-btn').tap()
  await settled()
  assert.equal((await save()).battle.phase, 'modify')
}
async function blessings() {
  const findSeed = (kind) =>
    Array.from({ length: 1000 }, (_, i) => i + 1).find(
      (initialSeed) => rareGift({ mode: 'campaign', initialSeed }) === kind,
    )
  const j = createJourney({ seed: findSeed('double') })
  j.scene = 'forge'
  j.gold = 320
  j.stock = { parts: [], cards: [], enchants: ['crimson_gold', 'soul_jade', 'thunder_seal'] }
  j.battle.reels[1].slots[0].partId = 'bronzeHide'
  const slot = j.battle.reels[0].slots[0]
  slot.enchant = 'taichu_ink'
  await fresh(j)
  await click('.j-product')
  await L('.j-slot').waitFor()
  assert.match(await L('.j-slot').innerText(), /叠印/)
  await shot('双附魔神槽', 430)
  await click('.j-slots .j-tabs button', 1)
  const patina = await L('.j-slot .art-bronzeHide').evaluate((node) => getComputedStyle(node).filter)
  assert.match(patina, /bronze-patina/)
  await shot('狻猊躯', 410)
  await click('.j-slots .j-tabs button', 0)
  await click('.j-slot')
  await L('.j-product').waitFor()
  const extra = (await save()).battle.reels[0].slots[0]
  assert.deepEqual([extra.enchant, extra.extraEnchant], ['taichu_ink', 'crimson_gold'])
  const a = createJourney({ seed: findSeed('imprint') })
  a.scene = 'altar'
  a.battle.deck[0] = 'nudge+'
  await fresh(a)
  await p.getByText(/拓印秘牌/).click()
  await shot('拓印秘牌', 510)
  await click('.j-temper-confirm')
  await L('.j-route').waitFor()
  assert.equal((await save()).battle.deck.filter((id) => id === 'nudge+').length, 2)
  const day = Array.from({ length: 28 }, (_, i) => 20260401 + i).find((n) => dailyFor(n).rule === 'cycle')
  const d = createJourney({ seed: day, daily: true, autoBless: true })
  await fresh(d)
  await L('.chapter').hover()
  await L('.chapter .tip').waitFor()
  assert.match(await L('.chapter .tip').innerText(), /×5/)
  await click('.chapter')
  assert.match(await L('.daily-rule').innerText(), /生生不息.*生效 ×5/s)
  const rule = await L('.daily-rule').boundingBox(),
    chapter = await L('.advanced-rules h3').boundingBox()
  assert.ok(rule.y + rule.height <= chapter.y)
  await shot('每日残卷', 500)
  const sampled = new Set()
  for (let seed = 1; seed < 1000 && sampled.size < 6; seed++) {
    const t = createJourney({ mode: 'tower', seed })
    t.scene = 'tower'
    t.floor = t.wins = 4
    t.battle.relics = ['taiji']
    t.battle.phase = 'won'
    const index = gates(t).findIndex((o) => o.enchant)
    const key = gates(t)[index]?.enchant
    if (!key || sampled.has(key)) continue
    sampled.add(key)
    await fresh(t)
    const gate = L('.j-gate', index)
    assert.ok((await gate.getAttribute('data-inspect')).includes(enchants[key].description))
    assert.equal(await gate.locator('.gate-imprint').innerText(), enchants[key].description)
    if (key === 'crimson_gold') await shot('天梯择路', 460)
    await gate.click()
    await L('.combat').waitFor()
    assert.equal((await save()).floor, 5)
    await L('.relics button').hover()
    assert.match(await L('.relics .tip').innerText(), /重转/)
  }
  assert.equal(sampled.size, 6)
}
try {
  const tasks = { ending, desktop, laptop, narrow, blessings }
  for (const key of offline ? ['ending'] : Object.keys(tasks)) {
    if (!offline && process.argv[2] && key !== process.argv[2]) continue
    await tasks[key]()
  }
  assert.deepEqual(errors, [])
  console.log('Chrome', browser.version(), '0 Error / 0 Warning')
} catch (e) {
  console.log('Console', errors)
  if (p && !p.isClosed())
    await p.screenshot({ path: '.test/v12-failure-' + (process.argv[2] || 'all') + '.jpg' })
  throw e
} finally {
  await browser.close()
}
