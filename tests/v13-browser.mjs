// Chrome with fresh, isolated profiles. Seeded saves jump to rare moments.
// All decisions, hover states and file downloads go through the actual UI.
import { decodeGene, encodeGene, geneFor } from '../src/engine/shareCode.ts'
import { stories } from '../src/data/journey.ts'
import { populate } from '../src/engine/ecology.ts'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { createJourney, rareGift } from '../src/engine/journey.ts'
import { combatReducer, createBattle, startReel, preview } from '../src/engine/combatReducer.ts'
import { gates } from '../src/engine/tower.ts'
import { cards, parts, enchants } from '../src/data/index.ts'
import { evolutionGoal } from '../src/engine/progression.ts'
import { dailyFor } from '../src/engine/daily.ts'
const offline = process.argv.includes('portable')
const url = offline
  ? pathToFileURL(resolve('builds/山海造化轮.html')).href
  : process.env.GAME_URL || 'http://127.0.0.1:5198/'
const out = process.env.SHOTS || '.test/v13'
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
async function fresh(j, width = 1440, height = 900, archive = {}, touch = false, veteran = true) {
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
    ({ j, record, veteran }) => {
      if (!j && !veteran) {
        localStorage.clear()
        return
      }
      localStorage.setItem('shanhai.tutorial', 'true')
      localStorage.setItem(
        'shanhai.settings',
        JSON.stringify({ veteran, mute: false, music: true, speed: 1, motion: true }),
      )
      localStorage.setItem('shanhai.v2.journal', JSON.stringify(record))
      if (j) {
        localStorage.setItem('shanhai.active', JSON.stringify(j.daily ? 'daily' : j.mode))
        localStorage.setItem('shanhai.v1.run', JSON.stringify(j))
      }
    },
    { j, veteran, record: { ...journal, ...archive } },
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
async function downloadReport(name) {
  const [file] = await Promise.all([p.waitForEvent('download'), click('.report-png')])
  const path = out + '/' + name + '.png'
  await file.saveAs(path)
  const { width, height } = await sharp(path).metadata()
  assert.deepEqual([width, height], [1080, 1620])
  if (!offline) {
    await p.context().grantPermissions(['clipboard-write', 'clipboard-read'])
    await click('.copy-gene')
    await p.getByText('基因签已复制').waitFor()
    const gene = await p.evaluate(() => navigator.clipboard.readText())
    assert.ok(decodeGene(gene))
    return gene
  }
}
try {
  await fresh(null, 1440, 900, {}, false, false)
  assert.equal(await p.locator('.title-menu button').count(), 2)
  assert.equal(await p.locator('.gene-open').count(), 0)
  await shot('new', 450)
  await click('.path-campaign')
  await L('.novice-start').waitFor()
  assert.equal(await p.locator('.gear-open,.begin input,.begin select').count(), 0)
  await shot('bronze', 350)
  await p.keyboard.press('Escape')
  await p.locator('.footnotes').getByText('设置', { exact: true }).click()
  await click('.veteran')
  await shot('settings', 380)
  await p.keyboard.press('Escape')
  await L('.gene-open').waitFor()
  assert.equal(await p.locator('.title-menu button').count(), 5)
  await shot('veteran', 500)
  await click('.path-campaign')
  await L('.gear-open').waitFor()
  await click('.begin summary')
  assert.equal(await p.locator('.begin option:disabled').count(), 0)
  let j = createJourney({ seed: 12 })
  j.scene = 'event'
  j.map[0] = [{ kind: 'event', story: stories.findIndex((x) => x.trade === 'melt'), path: null }]
  j.battle.relics = ['taiji', 'xuanyuan', 'die', 'scroll', 'remnant']
  await fresh(j)
  assert.match(await L('.deal-list').innerText(), /1\.49/)
  assert.doesNotMatch(await L('.deal-list').innerText(), /轩辕|残魂|山海图/)
  await shot('trade', 400)
  await click('.j-foot .j-confirm')
  await delay(160)
  assert.deepEqual((await save()).battle.relics, ['xuanyuan', 'scroll', 'remnant', 'reliquary'])
  j = board('xingxing', 5)
  const b = j.battle
  b.hp = 21
  b.enemyMaxHp = b.enemyHp = 16000
  b.relics = ['gears', 'hub', 'mill', 'cauldron']
  b.hand = ['hibernate', 'pebble', 'alchemy', 'nudge', 'gather']
  b.costs = b.hand.map((id) => cards[id].cost)
  b.reels[0].slots[0].partId = 'carrion'
  b.reels[1].slots[0].partId = 'rock'
  b.reels[2].slots[0].partId = 'scorpion'
  b.crossTurn.elementChain = ['wood', 'fire']
  await fresh(j, 1280, 800)
  await shot('foundry', 500)
  await click('.hand .grip', 1)
  await settled()
  assert.equal((await save()).battle.reels[1].slots.length, 4)
  await click('.hand .grip', 0)
  await settled()
  await p.mouse.move(0, 0)
  await shot('hibernate', 180)
  await click('.attack-btn')
  await settled()
  let n = (await save()).battle
  assert.ok(n.crossTurn.storedMult > 0)
  assert.equal(n.reels[0].slots[0].permAttackBonus, 8)
  assert.equal(n.reels[1].slots.length, 3)
  assert.equal(n.crossTurn.elementChain.length, 3)
  j = board('xingxing', 5)
  const s = j.battle
  s.relics = ['gears', 'mill']
  s.rerollsThisTurn = s.spell.respins = 2
  s.spinsLeft = 4
  s.crossTurn.elementChain = ['fire', 'earth', 'metal', 'water']
  while (!combatReducer(s, { type: 'spin' })[1].some((x) => x.type === 'land' && x.slip)) s.seed++
  await fresh(j)
  await click('.spin-btn')
  await settled()
  assert.equal((await save()).battle.overloadMult, 0.8)
  assert.deepEqual((await save()).battle.reels, combatReducer(s, { type: 'spin' })[0].reels)
  await shot('overload', 280)
  s.reels[0].slots[0].permAttackBonus = 500
  s.crossTurn.elementChain = ['water', 'wood', 'fire', 'earth']
  s.enemyHp = s.enemyMaxHp = 16000
  assert.equal(preview(s).flow.storm, 4000)
  await fresh(j)
  await click('.attack-btn')
  await L('.storm-ring').waitFor({ timeout: 5000 })
  await shot('storm', 145)
  await settled()
  assert.deepEqual((await save()).battle.crossTurn.elementChain, [])
  j = board('chaos')
  j.act = 4
  j.battle.stage = 2
  j.battle.enemyHp = 1
  j.battle.spell.attack = 1000
  const pet = {
    name: '赤羽灵狐',
    partIds: ['fox', 'horse', 'phoenix'],
    marks: ['none', 'crimson_gold', 'thunder_seal'],
    signatureHash: 'fox|horse|phoenix',
    maxDamageDealt: 2110,
    strikeCount: 5,
    isPromoted: true,
    bonusTalentId: 'blood',
  }
  j.battle.customSpecies[pet.signatureHash] = pet
  await fresh(j)
  await click('.attack-btn')
  await L('.return-wild').waitFor()
  await shot('end', 400)
  const savedGene = await downloadReport('report')
  if (savedGene) assert.equal(decodeGene(savedGene).seed, j.initialSeed)
  await click('.return-wild > button')
  await click('.return-wild div button')
  await delay(240)
  const l = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v4.legacy')))
  assert.equal(l.releasedBeasts[0].name, pet.name)
  await click('header .logo')
  await p.locator('.footnotes').getByText('战绩', { exact: true }).click()
  await click('.library-tabs button', 2)
  await shot('heirlooms', 350)
  const gene =
    (await downloadReport('archive')) ?? encodeGene(geneFor(j, { ...pet, originSeed: j.initialSeed }))
  assert.equal(decodeGene(gene).beastName, pet.name)
  assert.equal(decodeGene(gene).seed, j.initialSeed)
  await p.keyboard.press('Escape')
  await click('.gene-open')
  await p.locator('textarea').fill(gene)
  await L('.challenge-gene').waitFor()
  await shot('gene', 300)
  const old = await save()
  await click('.challenge-gene')
  await L('.spin-btn').waitFor()
  await click('.spin-btn')
  await settled()
  await shot('duel', 200)
  assert.match(await L('.villain').innerText(), /1200/)
  await click('.attack-btn')
  await settled()
  assert.deepEqual(await save(), old)
  await click('header .logo')
  await click('.gene-open')
  await p.locator('textarea').fill(gene)
  await click('.same-seed')
  await delay(240)
  assert.equal((await save()).initialSeed, j.initialSeed)
  let visitor, invader
  for (let seed = 1; seed < 120 && (!visitor || !invader); seed++) {
    const start = createJourney({ seed, trial: 1, legacy: l })
    start.act = start.invasionAct ?? 2
    start.map = [
      [{ kind: 'blessing', path: null }],
      [
        { kind: 'elite', enemyId: 'dijiang', path: null },
        { kind: 'event', story: 5, path: null },
      ],
    ]
    start.scene = 'map'
    populate(start)
    if (start.map[1][0].invasion) invader = start
    if (start.map[1][1].friendly) visitor = start
  }
  for (const [game, branch, name] of [
    [visitor, 1, 'reunion'],
    [invader, 0, 'invader'],
  ]) {
    await fresh(game)
    await click('.j-foot .j-confirm', branch)
    await delay(450)
    assert.match(await p.locator('main').innerText(), /赤羽灵狐/)
    await shot(name)
  }
  j = board('baihu')
  j.battle.hazard = 'chain'
  j.battle.chain = { pair: [0, 1], until: 3 }
  j.battle.blot = [0, 2]
  await fresh(j)
  await click('.reel', 0)
  await settled()
  assert.ok((await save()).battle.reels[1].locked)
  assert.equal(await p.locator('.blotted').count(), 2)
  await p.mouse.move(0, 0)
  await shot('chain', 300)
  j = board('xingxing', 3)
  j.battle.hp = 20
  j.battle.reels[2].currentIndex = 1
  j.battle.reels[1].locked = j.battle.reels[2].locked = true
  await fresh(j, 1440, 900)
  await L('.animal [data-mood~="watch"][data-mood~="danger"]').waitFor()
  await shot('watch', 370)
  await click('.spin-btn')
  await settled()
  await p.emulateMedia({ reducedMotion: 'reduce' })
  const weather = async () => L('canvas.weather').evaluate((c) => c.toDataURL())
  const still = await weather()
  await delay(170)
  assert.ok(still === (await weather()))
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await delay(290)
  assert.ok(still !== (await weather()))
  j = board('dijiang', 4)
  for (const r of j.battle.reels) r.blinded = true
  await fresh(j, 800, 850)
  const box = await L('.game').boundingBox()
  assert.ok(box.width <= 801 && box.width > box.height)
  await L('.reel').hover()
  await L('.reel', 1).focus()
  await L('.blind-halo').waitFor()
  await shot('blind', 320)
  await click('.topbar [aria-label="设置"]')
  await shot('split', 370)
  await fresh(board(), 390, 844, {}, true)
  assert.ok((await L('.rotate-tip').isVisible()) && (await L('.quick-look').isVisible()))
  await shot('phone', 460)
  await L('.rotate-tip').tap()
  await L('.quick-look').tap()
  await L('.reel').tap()
  await L('.inspection').waitFor()
  await shot('touch', 320)
  j = board('xingtian', 3)
  j.battle.stage = 2
  j.battle.enemyHp = 1
  j.battle.spell.attack = 3000
  await fresh(j, 1280, 800, {}, false, false)
  await click('.attack-btn')
  await L('.root-button').waitFor()
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v2.journal')).firstActCleared),
    true,
  )
  j = board('xingxing', 3)
  j.battle.hp = 1
  j.battle.enemyHp = j.battle.enemyMaxHp = 9000
  j.battle.intent.attack = 1000
  await fresh(j, 1280, 800, {}, false, false)
  assert.equal(await p.locator('.root-button').count(), 0)
  await click('.attack-btn')
  await click('.attack-btn')
  await L('.unseal-list').waitFor()
  await shot('unseal', 1000)
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v2.journal')).runsCompleted),
    1,
  )
  await click('header .logo')
  await L('.gene-open').waitFor()
  assert.deepEqual(errors, [])
  console.log('Chrome OK')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
