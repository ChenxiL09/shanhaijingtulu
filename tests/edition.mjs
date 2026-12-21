import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { statSync } from 'node:fs'
import assert from 'node:assert/strict'
import { relics, cards, baseCardId } from '../src/data/index.ts'
import { treasureIcon } from '../src/ui/treasureIcon.ts'
import { arcanaArt } from '../src/ui/arcanaArt.ts'
const b = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const file = resolve('builds/山海造化轮.html')
  const size = statSync(file).size
  console.log('portable bytes', size)
  assert.ok(size <= 10000000)
  for (const url of [pathToFileURL(file).href, process.env.GAME_URL || 'http://127.0.0.1:5203/']) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) errors.push(m.text())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.goto(url)
    await p.locator('.path-campaign').waitFor()
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(1750)
    if (url.startsWith('file:')) {
      const count = await p.evaluate(async () => {
        const arr = Object.values(window.shanhaiArt)
        for (const src of arr) {
          const i = new Image()
          i.src = src
          await i.decode()
        }
        return arr.length
      })
      console.log(count, 'images decoded')
      await p.locator('.path-sandbox').click()
      await p.locator('.begin .confirm').click()
      await p.locator('.spin-btn').click()
      await p.locator('.hand .card-image.engraved').first().waitFor()
    } else {
      const bytes = await p.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .concat(performance.getEntriesByType('navigation'))
          .reduce((t, e) => t + e.decodedBodySize, 0),
      )
      console.log('first paint resources (uncompressed)', bytes)
      assert.ok(bytes > 0 && bytes <= 3000000)
      const grid = await p.evaluateHandle(
        async (sources) => {
          const box = document.createElement('div')
          box.style.cssText =
            'position:fixed;inset:0 auto auto 0;z-index:100;background:#211d19;width:1056px;display:grid;grid-template-columns:repeat(11,96px)'
          document.body.append(box)
          for (const src of sources) {
            const i = new Image()
            i.src = src
            i.style.cssText =
              'width:96px;height:86px;object-fit:contain;background:' +
              (decodeURIComponent(src).includes('rice') ? '#e8dec6' : 'none')
            box.append(i)
            await i.decode()
          }
          return box
        },
        [
          ...Object.keys(relics).map(treasureIcon),
          ...Object.keys(cards)
            .filter((id) => baseCardId(id) === id)
            .map(arcanaArt),
        ],
      )
      await grid.screenshot({ path: '.test/v13/glyphs.png' })
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
