import { chromium } from 'playwright-core'
import { challengePaths } from './challengePaths.ts'
import { expedition } from './expedition.ts'
import { afterBattle, createJourney, journeyReducer } from '../src/engine/journey.ts'
import { combatReducer } from '../src/engine/combatReducer.ts'
import { cards, baseCardId } from '../src/data/index.ts'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
// Only the presentation is accelerated. All progression happens through clicks.
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const seed = Number(process.argv[3] || (Number(process.argv[2] || 0) ? 7 : 11))
const trials = process.argv[2] === 'trials'
const branch = trials ? 0 : Number(process.argv[2] || 0)
const talents = !trials && process.argv[4] === 'talents'
const start = trials ? { seed: 0, mode: 'challenge', level: 1 } : { seed }
const actions = trials
  ? challengePaths.flatMap((level, i) => (i === 0 ? level : [{ type: 'nextChallenge' }, ...level]))
  : expedition(start, branch, true, talents).actions
let j = createJourney(start)
const b = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: true,
})
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
const errors = []
p.on('pageerror', (err) => errors.push(String(err)))
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 300))
})
p.on('requestfailed', (req) => errors.push(req.url().slice(0, 200)))
await p.addInitScript(() =>
  localStorage.setItem(
    'shanhai.settings',
    JSON.stringify({ speed: 120, mute: true, music: false, motion: false }),
  ),
)
await p.goto(url)
await p.addStyleTag({
  content:
    '*,*:before,*:after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}',
})
p.setDefaultTimeout(15000)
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
        await click('.j-foot .j-confirm')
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
        else if (cards[id].targetType === 'single_reel') await click('.option-row button', a.reel)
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
  }
  assert.deepEqual(errors, [])
  assert.equal(j.battle.phase, 'won')
  if (trials) {
    const stars = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v2.journal')).stars)
    assert.equal(
      Object.values(stars).reduce((a, b) => a + b, 0),
      90,
    )
    console.log('30 关满星，星数 90')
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
