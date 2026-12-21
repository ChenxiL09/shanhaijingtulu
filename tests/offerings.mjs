// Find reachable shop and tower choices with ordinary moves. Only the resulting
// checkpoint is restored. The actual purchase or selection is made in Chrome.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { relics, enchants, ascendedIds } from '../src/data/index.ts'
import { arcanaIds } from '../src/data/arcana.ts'
import { afterBattle, createJourney, journeyReducer } from '../src/engine/journey.ts'
import { combatReducer } from '../src/engine/combatReducer.ts'
import { gates, stars } from '../src/engine/tower.ts'
import { plan, fight } from './expedition.ts'
const choices = new Map()
function note(key, j, index = 0) {
  if (!choices.has(key)) choices.set(key, { key, j, index })
}
function step(j) {
  const [battle, events] = combatReducer(j.battle, fight(j.battle))
  return afterBattle({ ...j, battle }, events)
}
function forge(seed) {
  let j = createJourney({ seed })
  for (let i = 0; i < 300 && j.scene !== 'ending'; i++) {
    if (j.scene === 'forge') {
      j.stock.enchants.forEach((id, index) => {
        if (j.gold >= enchants[id].price) note('shop/' + id, j, index)
      })
      break
    }
    j = j.scene === 'battle' ? step(j) : journeyReducer(j, plan(j, 0, true, true))
  }
}
function tower(seed) {
  let j = createJourney({ seed, mode: 'tower' })
  for (let i = 0; i < 360 && j.scene !== 'ending' && j.floor <= 12; i++) {
    if (j.scene === 'battle') {
      j = step(j)
      continue
    }
    assert.equal(j.scene, 'tower')
    if (j.starOffer) {
      if (j.floor === 4) note('guard/' + j.battle.relics.at(-1), j)
      const index =
        ['echo', 'needle', 'draft', 'reserve', 'molt', 'pulse']
          .map((id) => j.starOffer.indexOf(id))
          .find((i) => i >= 0) ?? 0
      j = journeyReducer(j, { type: 'towerStar', index })
      continue
    }
    const options = gates(j)
    options.forEach((g, n) => {
      if (g.key === 'fog' && arcanaIds.includes(g.card)) note('card/' + g.card, j, n)
      if (g.key === 'river' && ascendedIds.includes(g.partId)) note('part/' + g.partId, j, n)
      if (g.key === 'moon' || g.key === 'fuse') note('road/' + g.key, j, n)
      if (g.key === 'sun') note('sun/' + g.enchant, j, n)
    })
    const index = ['ash', 'moon', 'sun', 'fuse', 'spring', 'river', 'fog', 'rain', 'snow']
      .map((key) => options.findIndex((o) => o.key === key))
      .find((i) => i >= 0)
    j = journeyReducer(j, { type: 'choose', index })
  }
}
const want =
  Object.keys(enchants).length * 2 + arcanaIds.length + ascendedIds.length + Object.keys(relics).length + 2
for (let seed = 0; seed < 150 && choices.size < Object.keys(enchants).length; seed++) forge(seed)
const towerSeeds = [
  0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 21, 32, 33, 36, 39, 45, 46, 59, 117, 124,
]
for (const seed of towerSeeds) {
  tower(seed)
  if (choices.size === want) break
}
assert.equal(choices.size, want)
const url = process.env.GAME_URL || pathToFileURL(resolve('builds/山海造化轮.html')).href
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: process.env.HEADED !== '1',
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 160))
  })
  p.setDefaultTimeout(6000)
  await p.goto(url)
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')))
  for (const { key, j, index } of choices.values()) {
    const [kind, id] = key.split('/')
    console.log(key, j.initialSeed, j.floor)
    await p.evaluate(({ legacy, ...run }) => {
      localStorage.clear()
      localStorage.setItem('shanhai.active', JSON.stringify(run.mode))
      localStorage.setItem('shanhai.v1.run', JSON.stringify(run))
      if (legacy) localStorage.setItem('shanhai.v4.legacy', JSON.stringify(legacy))
    }, j)
    await p.reload()
    await p.locator('.path-resume').click()
    if (kind === 'shop') {
      const tile = p.locator('.j-product').nth(index)
      assert.equal(await tile.locator('strong').innerText(), enchants[id].name)
      await tile.click()
      const slot = p.locator('.j-slot:enabled').first()
      const pos = await slot.evaluate((el) => Array.from(el.parentElement.children).indexOf(el))
      await slot.click()
      await p.locator('.j-product').first().waitFor()
      const saved = await read()
      assert.equal(saved.gold, j.gold - enchants[id].price)
      assert.equal(saved.battle.reels[0].slots[pos].enchant, id)
    } else if (kind === 'guard') {
      await p.locator('.tower-stars').waitFor()
      assert.equal(await p.locator('.tower-stars button').count(), 3)
      assert.ok((await p.locator('body').innerText()).includes(relics[id].name))
      await p.locator('.tower-stars button').nth(index).click()
      await p.locator('.tower-stars').waitFor({ state: 'detached' })
      const saved = await read()
      assert.equal(saved.starOffer, undefined)
      assert.equal(saved.battle.relics.at(-1), id)
      assert.ok(saved.notice.includes(stars.find((s) => s.id === j.starOffer[index]).name))
    } else {
      const o = gates(j)[index]
      const tile = p.locator('.j-gate').nth(index)
      assert.equal(await tile.locator('.j-details').textContent(), o.detail)
      await tile.click()
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).scene === 'battle')
      const { battle: b } = await read()
      const slots = b.reels.flatMap((r) => r.slots)
      const slot = slots.find((s) => s.uid === o.uid)
      assert.equal(b.enemyId, o.enemyId)
      if (kind === 'sun') assert.equal(slot.enchant, id)
      else if (kind === 'part') assert.equal(slot.partId, id)
      else if (kind === 'card') assert.equal(b.deck.at(-1), id)
      else if (id === 'moon') assert.equal(b.deck[o.deckIndex], o.card)
      else if (id === 'fuse') assert.ok(slot && !slots.some((s) => s.uid === o.consumeUid))
    }
    assert.deepEqual(errors, [])
  }
  console.log('实点复核通过', choices.size)
} finally {
  await browser.close()
}
