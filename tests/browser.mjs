import { chromium } from 'playwright-core'
import { challengePaths } from './challengePaths.ts'
import { expedition } from './expedition.ts'
import { afterBattle, createJourney, journeyReducer } from '../src/engine/journey.ts'
import { combatReducer } from '../src/engine/combatReducer.ts'
import { cards, baseCardId } from '../src/data/index.ts'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
// Only the presentation is accelerated. All progression happens through clicks.
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const trials = process.argv[2] === 'trials'
const seed = trials ? 0 : Number(process.argv[3] || (Number(process.argv[2] || 0) ? 7 : 11))
// Walk through the first battle and the entire outer chapter with the
// original animations. Unlock the intervening stages with fast UI clicks.
const showcase = trials && process.argv[3] === 'real'
const landscapes = Boolean(process.env.WEATHER)
const captured = new Set()
const checkpoint = (level) => showcase && (level === 1 || level > 30)
if (trials) mkdirSync('.test', { recursive: true })
const branch = trials ? 0 : Number(process.argv[2] || 0)
const talents = !trials && process.argv[4] === 'talents'
const start = trials ? { seed: 0, mode: 'challenge', level: 1 } : { seed }
const actions = trials
  ? challengePaths.flatMap((level, i) => (i === 0 ? level : [{ type: 'nextChallenge' }, ...level]))
  : expedition(start, branch, true, talents).actions
let j = createJourney(start)
const b = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: process.env.HEADED !== '1',
})
const p = await b.newPage({
  viewport: process.env.WIDTH
    ? { width: +process.env.WIDTH, height: +process.env.WIDTH === 1280 ? 800 : 900 }
    : showcase
      ? { width: 1440, height: 900 }
      : { width: 1600, height: 900 },
})
const errors = []
p.on('pageerror', (err) => errors.push(String(err)))
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 300))
})
p.on('requestfailed', (req) => errors.push(req.url().slice(0, 200)))
await p.addInitScript(
  ({ normal, trials, landscapes }) => {
    if (trials && !localStorage.getItem('shanhai.v2.journal'))
      localStorage.setItem(
        'shanhai.v2.journal',
        JSON.stringify({
          runsCompleted: 1,
          stars: {},
          tower: 0,
          best: 0,
          slain: [],
          seals: [],
          clears: 0,
          daily: 0,
        }),
      )
    if (!localStorage.getItem('shanhai.settings'))
      localStorage.setItem(
        'shanhai.settings',
        JSON.stringify({
          veteran: !trials,
          speed: normal ? 1 : 120,
          mute: !landscapes,
          music: landscapes,
          motion: normal || landscapes,
        }),
      )
  },
  { normal: showcase, trials, landscapes },
)
const skipCSS = () =>
  p.addStyleTag({
    content:
      '*,*:before,*:after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}',
  })
await p.goto(url)
if (!showcase) await skipCSS()
p.setDefaultTimeout(30000)
async function capture(label) {
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(540)
  await p.screenshot({ path: '.test/trial-' + label + '.jpg', quality: 84 })
}
async function changePace(normal) {
  await p.evaluate((normal) => {
    const settings = JSON.parse(localStorage.getItem('shanhai.settings'))
    localStorage.setItem(
      'shanhai.settings',
      JSON.stringify({ ...settings, speed: normal ? 1 : 120, motion: normal }),
    )
  }, normal)
  await p.reload()
  if (!normal) await skipCSS()
  await click('.path-challenge')
  assert.match(
    await p.locator('.task-nodes .here').innerText(),
    new RegExp('^' + String(j.level + 1).padStart(2, '0')),
  )
  if (normal) {
    assert.equal(await p.locator('.task-nodes button').count(), 6)
    await capture('outer')
  }
  await click('.trial-path .confirm')
}
const click = (sel, n = 0) => p.locator(sel).nth(n).click()
const saved = () => p.evaluate(() => localStorage.getItem('shanhai.v1.run'))
async function slot(uid) {
  const i = j.battle.reels.findIndex((r) => r.slots.some((s) => s.uid === uid))
  const idx = j.battle.reels[i].slots.findIndex((s) => s.uid === uid)
  await click('.j-tabs button', i)
  await click('.j-slot', idx)
}
let i = 0
try {
  if (trials) {
    await click('.path-challenge')
    assert.equal(await p.locator('.bookmarks button').count(), 7)
    await click('.bookmarks button', 6)
    assert.equal(await p.locator('.task-nodes button').count(), 6)
    assert.equal(await p.locator('.trial-path .confirm').isDisabled(), true)
    await click('.task-nodes button', 5)
    assert.match(await p.locator('.challenge-sheet h3').innerText(), /麒麟/)
    if (showcase) await capture('locked')
    await click('.bookmarks button', 0)
    await click('.trial-path .confirm')
    await p.locator('.combat').waitFor()
  } else {
    await click('.path-campaign')
    await click('.begin summary')
    await p.getByLabel('山海之种').fill(String(seed))
    await click('.begin .confirm')
    await p.locator('.j-tablet').first().waitFor()
  }
  let last = await saved()
  for (const a of actions) {
    const s = j.battle
    i++
    switch (a.type) {
      case 'learn':
        await click('.root-button')
        await click('.panel-roots [data-node="' + a.index + '"]')
        await click('.panel-roots .vow .confirm')
        await p.locator('.panel-roots [data-node="' + a.index + '"].learnt').waitFor()
        await click('.panel-roots .close')
        break
      case 'nextChallenge':
        assert.equal(j.stars, 3)
        if (showcase && [1, 30].includes(j.level)) await changePace(j.level === 30)
        else await click('.j-foot .j-confirm')
        break
      case 'lock':
        await click('.reels .reel', a.reel)
        break
      case 'attack':
        await click('.attack-btn')
        break
      case 'spin':
        await click('.spin-btn')
        break
      case 'promote':
        await click('.cx-' + a.talent)
        break
      case 'card': {
        const id = baseCardId(s.hand[a.index])
        await click('.hand button', a.index)
        if (id === 'pick') {
          await click('.target .tabs button', a.reel)
          await click('.option-row button', a.slot)
        } else if (id === 'nudge') {
          const directions = cards[s.hand[a.index]].upgraded ? [-1, 1, -2, 2] : [-1, 1]
          await click('.option-row button', a.reel * directions.length + directions.indexOf(a.direction))
        } else if (id === 'gather') await click('.option-row button', Number(a.choice === 'shield'))
        else if (cards[id].targetType === 'single_reel') await click('.axis-aim .reels .reel', a.reel)
        break
      }
      case 'mutate':
        await click('.j-mutation', a.index)
        break
      case 'temper':
        if (j.scene === 'forge') await click('.j-tabs button', 5)
        else await click('.j-tablet', 4)
        await click('.j-temper-card', a.index)
        await click('.j-temper-confirm')
        break
      case 'travel':
        await click('.j-foot .j-confirm', a.branch)
        break
      case 'reward':
        if (a.id) await click('.j-prize', j.loot.cards.indexOf(a.id))
        else await click('.j-foot .j-text')
        break
      case 'choose':
        await click('.j-tablet', a.index)
        break
      case 'craft':
        await click('.j-tabs button', 4)
        await click('.craft-mark .j-confirm')
        break
      case 'rest':
        await click('.j-tablet')
        break
      case 'lamp':
        await p.getByText('燃照影灯', { exact: true }).click()
        break
      case 'seal':
        await click('.j-tablet', 3)
        break
      case 'remove':
        await click('.j-tablet', 1)
        await slot(a.uid)
        break
      case 'buy':
        await click('.j-tabs button', 3)
        await click('.j-product')
        break
      case 'enchant':
        await click('.j-tabs button')
        await click('.j-product')
        await slot(a.uid)
        break
      case 'continue':
        if (j.scene === 'secret' || (j.scene === 'expand' && j.act === 3)) await click('.j-foot .j-text')
        else await click('.j-foot .j-confirm')
        break
      default:
        throw Error(JSON.stringify(a))
    }
    if (j.scene === 'battle') {
      const [battle, events] = combatReducer(s, a)
      j = afterBattle({ ...j, battle }, events)
    } else j = journeyReducer(j, a)
    await p.waitForFunction((old) => localStorage.getItem('shanhai.v1.run') !== old, last)
    last = await saved()
    // Compare all persisted fields, including talent points, reel mutations,
    // depleted cards and the remaining enemy guard, after every UI action.
    assert.deepEqual(JSON.parse(last), JSON.parse(JSON.stringify({ ...j, legacy: undefined })))
    if (landscapes && a.type === 'spin' && !captured.has(j.act)) {
      const canvas = p.locator('canvas.weather[data-act="' + j.act + '"]')
      const first = await canvas.evaluate((el) => el.toDataURL())
      await p.mouse.move(0, 0)
      await p.waitForTimeout(400)
      assert.ok((await canvas.evaluate((el) => el.toDataURL())) !== first)
      await p.screenshot({ path: '.test/v13/act' + j.act + '-' + process.env.WIDTH + '.jpg', quality: 88 })
      captured.add(j.act)
    }
    if (trials && checkpoint(j.level)) {
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.settings')).speed), 1)
      if (a.type === 'spin' && j.battle.turn === 1) await capture(j.level + '-spin')
      if (j.scene === 'ending') {
        console.log('正常速度', j.level, '关', j.stars, '星')
        await capture(j.level + '-end')
      }
    }
  }
  if (landscapes) assert.equal(captured.size, 4)
  assert.deepEqual(errors, [])
  assert.equal(j.battle.phase, 'won')
  if (trials) {
    const stars = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v2.journal')).stars)
    assert.equal(
      Object.values(stars).reduce((a, b) => a + b, 0),
      108,
    )
    assert.equal(Object.keys(stars).length, 36)
    assert.match(await p.locator('.j-kicker').innerText(), /外篇·十灵问道/)
    console.log('36 关满星，星数 108')
  } else {
    if (talents) assert.ok(j.battle.arts.length > 0)
    assert.equal(await p.evaluate(() => localStorage.getItem('shanhai.trial')), '1')
    const summary = await p.locator('.j-finish').innerText()
    assert.ok(summary.includes('伤害 ' + j.lastStrike.damage))
    assert.ok(summary.replace(/\s/g, '').includes('真灵' + Object.keys(j.battle.spirits).length))
    await click('.j-foot .j-text')
    await p.locator('.j-tablet').first().waitFor()
    const reset = JSON.parse(await saved())
    assert.equal(reset.initialSeed, seed)
    assert.equal(reset.wins, 0)
    assert.equal(reset.lastStrike, undefined)
    assert.equal(reset.legacy, undefined)
    const legacy = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v4.legacy')))
    assert.deepEqual({ ...legacy, treasures: undefined }, { ...j.legacy, treasures: undefined })
    assert.deepEqual(reset.battle.arts, [])
  }
  console.log({
    seed,
    branch,
    actions: i,
    victory: j.scene,
    wins: j.wins,
    hp: j.battle.hp,
    talents: j.battle.arts?.length,
  })
} catch (e) {
  console.log('ERROR', e)
  if (errors.length) console.log('Browser errors', errors.slice(-8))
  console.log('action failed', i, actions[i - 1], (await p.locator('#root').innerText()).slice(-1200))
  await p.screenshot({ path: '.test/failure-' + (trials ? 'trials' : branch + '-' + seed) + '.png' })
  process.exitCode = 1
} finally {
  await b.close()
}
